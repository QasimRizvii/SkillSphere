import http from "node:http";
import type { AddressInfo } from "node:net";
import { io as createSocketClient } from "socket.io-client";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createAppWithRealtime } from "../app.js";
import { DeterministicAiServiceClient } from "../modules/ai/ai.client.js";
import { InMemoryAiRepository } from "../modules/ai/ai.repository.js";
import type {
  AuthNotificationSender,
  AuthTokenDispatchPayload,
} from "../modules/auth/auth.mailer.js";
import { InMemoryAuthRepository } from "../modules/auth/auth.repository.js";
import { InMemoryCommunityRepository } from "../modules/community/community.repository.js";
import { InMemoryCourseRepository } from "../modules/courses/course.repository.js";
import { InMemoryLearningRepository } from "../modules/learning/learning.repository.js";
import { InMemoryTeacherRepository } from "../modules/teachers/teacher.repository.js";
import { InMemoryDocumentStorage } from "../utils/documentStorage.js";

class QuietNotifier implements AuthNotificationSender {
  public async sendEmailVerification(_p: AuthTokenDispatchPayload): Promise<void> {}
  public async sendPasswordReset(_p: AuthTokenDispatchPayload): Promise<void> {}
}

function setupHarness() {
  const authRepository = new InMemoryAuthRepository();
  const teacherRepository = new InMemoryTeacherRepository(authRepository);
  const courseRepository = new InMemoryCourseRepository(authRepository, teacherRepository);
  const learningRepository = new InMemoryLearningRepository(courseRepository);
  const aiRepository = new InMemoryAiRepository();
  const communityRepository = new InMemoryCommunityRepository(authRepository, courseRepository);

  const built = createAppWithRealtime({
    authRepository,
    teacherRepository,
    courseRepository,
    learningRepository,
    aiRepository,
    aiClient: new DeterministicAiServiceClient(),
    communityRepository,
    documentStorage: new InMemoryDocumentStorage(),
    courseMediaStorage: new InMemoryDocumentStorage(),
    authNotifier: new QuietNotifier(),
  });

  return {
    ...built,
    authRepository,
    courseRepository,
    learningRepository,
    communityRepository,
  };
}

async function createAccount(
  harness: ReturnType<typeof setupHarness>,
  opts: { fullName: string; email: string; isTeacher?: boolean; isAdmin?: boolean },
) {
  const password = "StrongPassword123!";
  const reg = await request(harness.app).post("/api/v1/auth/register").send({
    fullName: opts.fullName,
    email: opts.email,
    password,
  });
  expect(reg.status).toBe(201);
  const userId = reg.body.data.user.id as string;
  const user = harness.authRepository.users.get(userId)!;
  user.isEmailVerified = true;
  if (opts.isTeacher) {
    user.capabilities.teacher = true;
    user.teacherStatus = "approved";
  }
  if (opts.isAdmin) {
    user.adminRole = "super_admin";
  }

  const login = await request(harness.app).post("/api/v1/auth/login").send({
    email: opts.email,
    password,
  });
  return { userId, token: login.body.data.accessToken as string };
}

describe("M7 Live Learning, Socket.IO Messaging, Discussions, Verified Reviews & Moderation", () => {
  it("enforces live session gates, attendance, conversation isolation, Socket.IO auth/events, enrollment-gated reviews, and moderation", async () => {
    const harness = setupHarness();
    const server = http.createServer(harness.app);
    harness.attachRealtime(server);

    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => resolve());
    });

    const address = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${address.port}`;

    try {
      const learner = await createAccount(harness, {
        fullName: "Amina Student",
        email: "amina-m7@example.com",
      });
      const learnerTwo = await createAccount(harness, {
        fullName: "Kabir Student",
        email: "kabir-m7@example.com",
      });
      const outsider = await createAccount(harness, {
        fullName: "Rohan Outsider",
        email: "rohan-m7@example.com",
      });
      const teacher = await createAccount(harness, {
        fullName: "Prof. Kavya Rao",
        email: "kavya-m7@example.com",
        isTeacher: true,
      });
      const admin = await createAccount(harness, {
        fullName: "Admin Moderator",
        email: "admin-m7@example.com",
        isAdmin: true,
      });

      // Publish a course so enrollment-gated features can be exercised
      const catRes = await request(harness.app)
        .post("/api/v1/admin/categories")
        .set("Authorization", `Bearer ${admin.token}`)
        .send({ name: "Realtime Systems", description: "WebSockets & live media" });
      const categoryId = catRes.body.data.category.id as string;

      const courseRes = await request(harness.app)
        .post("/api/v1/teacher/courses")
        .set("Authorization", `Bearer ${teacher.token}`)
        .send({
          title: "Realtime Apps with Socket.IO",
          subtitle: "Build scalable chat and classrooms",
          description: "Complete architectural guide to Socket.IO, Express, and live classrooms.",
          categoryId,
          pricing: { isFree: true, amount: 0, currency: "INR" },
        });
      const courseId = courseRes.body.data.course.id as string;

      await request(harness.app)
        .put(`/api/v1/teacher/courses/${courseId}/curriculum`)
        .set("Authorization", `Bearer ${teacher.token}`)
        .send({
          sections: [
            {
              title: "Module 1",
              order: 0,
              lessons: [
                {
                  title: "Socket.IO Handshake Security",
                  type: "article",
                  durationMinutes: 12,
                  isFreePreview: false,
                  order: 0,
                },
              ],
            },
          ],
        });
      await request(harness.app)
        .post(`/api/v1/teacher/courses/${courseId}/submit`)
        .set("Authorization", `Bearer ${teacher.token}`)
        .send({});
      await request(harness.app)
        .post(`/api/v1/admin/courses/${courseId}/moderate`)
        .set("Authorization", `Bearer ${admin.token}`)
        .send({ action: "publish" });

      // 1. Live session scheduling, enrollment gate, capacity cap, joinUrl stripping, and attendance
      const enrolledOnlySession = await request(harness.app)
        .post("/api/v1/teacher/live-sessions")
        .set("Authorization", `Bearer ${teacher.token}`)
        .send({
          title: "Socket Room Authorization Clinic",
          description: "Deep dive into per-room authorization and reconnect handling.",
          courseId,
          scheduledStartAt: new Date(Date.now() + 3_600_000).toISOString(),
          durationMinutes: 45,
          maxSeats: 1,
          accessMode: "enrolled_only",
        });
      expect(enrolledOnlySession.status).toBe(201);
      const sessionId = enrolledOnlySession.body.data.session.id as string;
      expect(enrolledOnlySession.body.data.session.joinUrl).toBeUndefined();

      // Public listing MUST strip joinUrl
      const listPublic = await request(harness.app).get("/api/v1/live-sessions");
      expect(listPublic.status).toBe(200);
      expect(listPublic.body.data.sessions[0].joinUrl).toBeUndefined();

      // Unenrolled learner blocked from enrolled_only registration
      const blockedReg = await request(harness.app)
        .post(`/api/v1/live-sessions/${sessionId}/register`)
        .set("Authorization", `Bearer ${learner.token}`);
      expect(blockedReg.status).toBe(403);
      expect(blockedReg.body.error.code).toBe("NOT_ENROLLED");

      // Enroll learner & learnerTwo in course
      await request(harness.app)
        .post(`/api/v1/courses/${courseId}/enroll`)
        .set("Authorization", `Bearer ${learner.token}`)
        .send({});
      await request(harness.app)
        .post(`/api/v1/courses/${courseId}/enroll`)
        .set("Authorization", `Bearer ${learnerTwo.token}`)
        .send({});

      // Non-registrant blocked from joining room
      const blockedJoin = await request(harness.app)
        .post(`/api/v1/live-sessions/${sessionId}/join`)
        .set("Authorization", `Bearer ${learner.token}`);
      expect(blockedJoin.status).toBe(403);
      expect(blockedJoin.body.error.code).toBe("NOT_REGISTERED");

      // Learner registers (fills maxSeats=1), learnerTwo sees 409 SESSION_FULL
      const okReg = await request(harness.app)
        .post(`/api/v1/live-sessions/${sessionId}/register`)
        .set("Authorization", `Bearer ${learner.token}`);
      expect(okReg.status).toBe(201);

      const fullReg = await request(harness.app)
        .post(`/api/v1/live-sessions/${sessionId}/register`)
        .set("Authorization", `Bearer ${learnerTwo.token}`);
      expect(fullReg.status).toBe(409);
      expect(fullReg.body.error.code).toBe("SESSION_FULL");

      // Teacher starts session & learner joins -> attendance recorded + authorized signed joinUrl
      await request(harness.app)
        .post(`/api/v1/teacher/live-sessions/${sessionId}/status`)
        .set("Authorization", `Bearer ${teacher.token}`)
        .send({ status: "live" });

      const joinRes = await request(harness.app)
        .post(`/api/v1/live-sessions/${sessionId}/join`)
        .set("Authorization", `Bearer ${learner.token}`);
      expect(joinRes.status).toBe(200);
      expect(joinRes.body.data.joinUrl).toContain("sig=");
      expect(joinRes.body.data.attendeeStatus).toBe("attended");

      const attendanceRes = await request(harness.app)
        .get(`/api/v1/teacher/live-sessions/${sessionId}/attendance`)
        .set("Authorization", `Bearer ${teacher.token}`);
      expect(attendanceRes.status).toBe(200);
      expect(attendanceRes.body.data.attendees[0].status).toBe("attended");
      expect(attendanceRes.body.data.attendees[0].joinedAt).toBeTruthy();

      // 2. Socket.IO handshake JWT auth & real-time messaging + isolation
      await new Promise<void>((resolve, reject) => {
        const unauthSocket = createSocketClient(baseUrl, {
          transports: ["websocket"],
          reconnection: false,
        });
        unauthSocket.on("connect_error", (err) => {
          expect(err.message).toBe("UNAUTHORIZED");
          unauthSocket.close();
          resolve();
        });
        unauthSocket.on("connect", () => {
          unauthSocket.close();
          reject(new Error("Unauthenticated socket should not connect"));
        });
      });

      const teacherSocket = createSocketClient(baseUrl, {
        auth: { token: teacher.token },
        transports: ["websocket"],
        reconnection: false,
      });
      const outsiderSocket = createSocketClient(baseUrl, {
        auth: { token: outsider.token },
        transports: ["websocket"],
        reconnection: false,
      });

      await Promise.all([
        new Promise<void>((resolve) => teacherSocket.on("connect", () => resolve())),
        new Promise<void>((resolve) => outsiderSocket.on("connect", () => resolve())),
      ]);

      try {
        const convRes = await request(harness.app)
          .post("/api/v1/conversations")
          .set("Authorization", `Bearer ${learner.token}`)
          .send({
            recipientId: teacher.userId,
            courseId,
          });
        expect(convRes.status).toBe(201);
        const conversationId = convRes.body.data.conversation.id as string;

        // Outsider blocked via HTTP and Socket room join
        const outsiderHttp = await request(harness.app)
          .get(`/api/v1/conversations/${conversationId}/messages`)
          .set("Authorization", `Bearer ${outsider.token}`);
        expect(outsiderHttp.status).toBe(403);

        const outsiderJoinAck = await new Promise<{ ok: boolean; error?: string }>((resolve) => {
          outsiderSocket.emit("conversation:join", { conversationId }, (res: unknown) =>
            resolve(res as { ok: boolean; error?: string }),
          );
        });
        expect(outsiderJoinAck.ok).toBe(false);
        expect(outsiderJoinAck.error).toBe("FORBIDDEN");

        const incomingMessagePromise = new Promise<{ message: { body: string } }>((resolve) => {
          teacherSocket.on("message:new", (payload) => resolve(payload));
        });
        const incomingNotificationPromise = new Promise<{ notification: { type: string } }>(
          (resolve) => {
            teacherSocket.on("notification:new", (payload) => resolve(payload));
          },
        );

        const sendMsgRes = await request(harness.app)
          .post(`/api/v1/conversations/${conversationId}/messages`)
          .set("Authorization", `Bearer ${learner.token}`)
          .send({ body: "Professor, can we review room cleanup tonight?" });
        expect(sendMsgRes.status).toBe(201);

        const [rtMessage, rtNotification] = await Promise.all([
          incomingMessagePromise,
          incomingNotificationPromise,
        ]);
        expect(rtMessage.message.body).toContain("room cleanup");
        expect(rtNotification.notification.type).toBe("new_message");
      } finally {
        teacherSocket.close();
        outsiderSocket.close();
      }

      // 3. Discussions & Instructor Announcement
      const discussionRes = await request(harness.app)
        .post(`/api/v1/courses/${courseId}/discussions`)
        .set("Authorization", `Bearer ${learner.token}`)
        .send({
          title: "Question on Socket disconnect events",
          body: "Should we clean up rate limit buckets inside disconnect handler?",
        });
      expect(discussionRes.status).toBe(201);
      const threadId = discussionRes.body.data.thread.id as string;

      const replyRes = await request(harness.app)
        .post(`/api/v1/courses/${courseId}/discussions/${threadId}/replies`)
        .set("Authorization", `Bearer ${teacher.token}`)
        .send({ body: "Yes, delete socket state keys on disconnect.", isInstructorAnswer: true });
      expect(replyRes.status).toBe(201);
      expect(replyRes.body.data.thread.replies[0].isInstructorAnswer).toBe(true);

      const announceRes = await request(harness.app)
        .post(`/api/v1/teacher/courses/${courseId}/announcements`)
        .set("Authorization", `Bearer ${teacher.token}`)
        .send({
          title: "Office hours recording posted",
          body: "Review the slides and check the new Q&A replies.",
        });
      expect(announceRes.status).toBe(201);
      expect(announceRes.body.data.thread.isPinned).toBe(true);

      // 4. Verified enrollment-gated reviews & rating recalculation + Admin moderation
      const outsiderReview = await request(harness.app)
        .post(`/api/v1/courses/${courseId}/reviews`)
        .set("Authorization", `Bearer ${outsider.token}`)
        .send({
          rating: 1,
          title: "Never enrolled",
          comment: "Trying to review bomb a course I did not take.",
        });
      expect(outsiderReview.status).toBe(403);
      expect(outsiderReview.body.error.code).toBe("NOT_ENROLLED");

      const reviewRes = await request(harness.app)
        .post(`/api/v1/courses/${courseId}/reviews`)
        .set("Authorization", `Bearer ${learner.token}`)
        .send({
          rating: 5,
          title: "Crystal clear WebSocket lessons",
          comment: "Security guarantees and room isolation are explained clearly.",
        });
      expect(reviewRes.status).toBe(201);
      expect(reviewRes.body.data.summary.ratingAverage).toBe(5);
      expect(reviewRes.body.data.summary.ratingCount).toBe(1);
      const reviewId = reviewRes.body.data.review.id as string;

      const reportRes = await request(harness.app)
        .post("/api/v1/community/reports")
        .set("Authorization", `Bearer ${outsider.token}`)
        .send({
          targetType: "review",
          targetId: reviewId,
          reason: "Audit check test report",
        });
      expect(reportRes.status).toBe(201);
      const reportId = reportRes.body.data.report.id as string;

      const resolveReportRes = await request(harness.app)
        .patch(`/api/v1/admin/community-reports/${reportId}`)
        .set("Authorization", `Bearer ${admin.token}`)
        .send({ action: "hide_target", resolutionNotes: "Hidden during moderation test" });
      expect(resolveReportRes.status).toBe(200);
      expect(resolveReportRes.body.data.report.status).toBe("resolved");

      const reviewsAfterHide = await request(harness.app).get(
        `/api/v1/courses/${courseId}/reviews`,
      );
      expect(reviewsAfterHide.status).toBe(200);
      expect(reviewsAfterHide.body.data.reviews).toHaveLength(0);
      expect(reviewsAfterHide.body.data.summary.ratingCount).toBe(0);
    } finally {
      await harness.realtimeGateway.close();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
