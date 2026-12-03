import type { Server as HttpServer } from "node:http";
import { socketSendMessageSchema } from "@skillsphere/validation";
import { type Socket, Server as SocketIOServer } from "socket.io";
import { z } from "zod";
import { corsOptions } from "../config/cors.js";
import type { IAuthRepository } from "../modules/auth/auth.repository.js";
import type { ICommunityRepository } from "../modules/community/community.repository.js";
import type { ICourseRepository } from "../modules/courses/course.repository.js";
import type { ILearningRepository } from "../modules/learning/learning.repository.js";
import { verifyAccessToken } from "../utils/tokens.js";

export interface RealtimeEmitter {
  emitToUser(userId: string, event: string, payload: unknown): void;
  emitToConversation(conversationId: string, event: string, payload: unknown): void;
  emitToLiveSession(sessionId: string, event: string, payload: unknown): void;
  emitToCourse(courseId: string, event: string, payload: unknown): void;
}

export class MutableRealtimeGateway implements RealtimeEmitter {
  private io: SocketIOServer | null = null;
  private readonly eventTimestamps = new Map<string, number[]>();

  public emitToUser(userId: string, event: string, payload: unknown): void {
    this.io?.to(`user:${userId}`).emit(event, payload);
  }

  public emitToConversation(conversationId: string, event: string, payload: unknown): void {
    this.io?.to(`conversation:${conversationId}`).emit(event, payload);
  }

  public emitToLiveSession(sessionId: string, event: string, payload: unknown): void {
    this.io?.to(`live:${sessionId}`).emit(event, payload);
  }

  public emitToCourse(courseId: string, event: string, payload: unknown): void {
    this.io?.to(`course:${courseId}`).emit(event, payload);
  }

  private consumeRateLimitBudget(socketId: string): boolean {
    const now = Date.now();
    const recent = (this.eventTimestamps.get(socketId) ?? []).filter((ts) => now - ts < 10_000);
    if (recent.length >= 30) {
      this.eventTimestamps.set(socketId, recent);
      return false;
    }
    recent.push(now);
    this.eventTimestamps.set(socketId, recent);
    return true;
  }

  public attach(
    httpServer: HttpServer,
    deps: {
      authRepository: IAuthRepository;
      communityRepository: ICommunityRepository;
      courseRepository: ICourseRepository;
      learningRepository: ILearningRepository;
      onSendMessage: (userId: string, conversationId: string, body: string) => Promise<unknown>;
    },
  ): SocketIOServer {
    const io = new SocketIOServer(httpServer, {
      cors: corsOptions,
    });
    this.io = io;

    io.use(async (socket, next) => {
      try {
        const rawAuth = socket.handshake.auth as Record<string, unknown> | undefined;
        const headerAuth = socket.handshake.headers.authorization;
        const token =
          (typeof rawAuth?.token === "string" && rawAuth.token.trim()) ||
          (typeof headerAuth === "string" && headerAuth.startsWith("Bearer ")
            ? headerAuth.slice("Bearer ".length).trim()
            : "");

        if (!token) {
          next(new Error("UNAUTHORIZED"));
          return;
        }

        const claims = verifyAccessToken(token);
        const session = await deps.authRepository.findSessionById(claims.sid);
        if (
          !session ||
          session.userId !== claims.sub ||
          session.revokedAt !== null ||
          session.expiresAt <= new Date()
        ) {
          next(new Error("UNAUTHORIZED"));
          return;
        }

        const user = await deps.authRepository.findUserById(claims.sub);
        if (!user || user.status !== "active") {
          next(new Error("UNAUTHORIZED"));
          return;
        }

        socket.data.userId = user.id;
        socket.data.sessionId = session.id;
        next();
      } catch {
        next(new Error("UNAUTHORIZED"));
      }
    });

    const roomIdSchema = z.object({ id: z.string().trim().min(1).max(80) }).strict();

    io.on("connection", (socket: Socket) => {
      const userId = String(socket.data.userId ?? "");
      if (!userId) {
        socket.disconnect(true);
        return;
      }

      void socket.join(`user:${userId}`);

      socket.on("conversation:join", async (payload: unknown, ack?: (res: unknown) => void) => {
        if (!this.consumeRateLimitBudget(socket.id)) {
          ack?.({ ok: false, error: "RATE_LIMIT_EXCEEDED" });
          return;
        }
        const parsed = roomIdSchema.safeParse(
          typeof payload === "object" && payload !== null && "conversationId" in payload
            ? { id: (payload as { conversationId?: unknown }).conversationId }
            : payload,
        );
        if (!parsed.success) {
          ack?.({ ok: false, error: "INVALID_PAYLOAD" });
          return;
        }
        const conv = await deps.communityRepository.findConversationById(parsed.data.id);
        if (!conv || !conv.participantIds.includes(userId)) {
          ack?.({ ok: false, error: "FORBIDDEN" });
          return;
        }
        await socket.join(`conversation:${conv.id}`);
        ack?.({ ok: true });
      });

      socket.on("live:join", async (payload: unknown, ack?: (res: unknown) => void) => {
        if (!this.consumeRateLimitBudget(socket.id)) {
          ack?.({ ok: false, error: "RATE_LIMIT_EXCEEDED" });
          return;
        }
        const parsed = roomIdSchema.safeParse(
          typeof payload === "object" && payload !== null && "sessionId" in payload
            ? { id: (payload as { sessionId?: unknown }).sessionId }
            : payload,
        );
        if (!parsed.success) {
          ack?.({ ok: false, error: "INVALID_PAYLOAD" });
          return;
        }
        const session = await deps.communityRepository.findLiveSessionById(parsed.data.id);
        const isHost = session?.teacherId === userId;
        const isRegistered = Boolean(
          session?.attendees.some((a) => a.userId === userId && a.status !== "cancelled"),
        );
        if (!session || (!isHost && !isRegistered)) {
          ack?.({ ok: false, error: "FORBIDDEN" });
          return;
        }
        await socket.join(`live:${session.id}`);
        ack?.({ ok: true });
      });

      socket.on("course:join", async (payload: unknown, ack?: (res: unknown) => void) => {
        if (!this.consumeRateLimitBudget(socket.id)) {
          ack?.({ ok: false, error: "RATE_LIMIT_EXCEEDED" });
          return;
        }
        const parsed = roomIdSchema.safeParse(
          typeof payload === "object" && payload !== null && "courseId" in payload
            ? { id: (payload as { courseId?: unknown }).courseId }
            : payload,
        );
        if (!parsed.success) {
          ack?.({ ok: false, error: "INVALID_PAYLOAD" });
          return;
        }
        const course = await deps.courseRepository.findCourseById(parsed.data.id);
        const isTeacher = course?.teacherId === userId;
        const enrollment = course
          ? await deps.learningRepository.findEnrollment(userId, course.id)
          : null;
        if (!course || (!isTeacher && !enrollment)) {
          ack?.({ ok: false, error: "FORBIDDEN" });
          return;
        }
        await socket.join(`course:${course.id}`);
        ack?.({ ok: true });
      });

      socket.on("message:send", async (payload: unknown, ack?: (res: unknown) => void) => {
        if (!this.consumeRateLimitBudget(socket.id)) {
          ack?.({ ok: false, error: "RATE_LIMIT_EXCEEDED" });
          return;
        }
        const parsed = socketSendMessageSchema.safeParse(payload);
        if (!parsed.success) {
          ack?.({ ok: false, error: "INVALID_PAYLOAD" });
          return;
        }
        try {
          const message = await deps.onSendMessage(
            userId,
            parsed.data.conversationId,
            parsed.data.body,
          );
          ack?.({ ok: true, message });
        } catch (err) {
          ack?.({
            ok: false,
            error: err instanceof Error ? err.message : "MESSAGE_FAILED",
          });
        }
      });

      socket.on("disconnect", () => {
        this.eventTimestamps.delete(socket.id);
      });
    });

    return io;
  }

  public async close(): Promise<void> {
    if (this.io) {
      await this.io.close();
      this.io = null;
    }
  }
}
