import { ALL_ADMIN_PERMISSIONS } from "@skillsphere/shared-types";
import http from "node:http";
import express from "express";
import { createAppWithRealtime } from "./app.js";
import { ConfigurableLiveRoomProvider } from "./integrations/liveVideo/liveRoomProvider.js";
import { SandboxPaymentGatewayProvider } from "./integrations/payments/paymentGatewayProvider.js";
import { DeterministicAiServiceClient } from "./modules/ai/ai.client.js";
import { InMemoryAiRepository } from "./modules/ai/ai.repository.js";
import type {
  AuthNotificationSender,
  AuthTokenDispatchPayload,
} from "./modules/auth/auth.mailer.js";
import { InMemoryAuthRepository } from "./modules/auth/auth.repository.js";
import { InMemoryBillingRepository } from "./modules/billing/billing.repository.js";
import { InMemoryCommunityRepository } from "./modules/community/community.repository.js";
import { InMemoryCourseRepository } from "./modules/courses/course.repository.js";
import { InMemoryLearningRepository } from "./modules/learning/learning.repository.js";
import { InMemoryTeacherRepository } from "./modules/teachers/teacher.repository.js";
import { InMemoryDocumentStorage } from "./utils/documentStorage.js";
import { hashPassword } from "./utils/password.js";

if (process.env.NODE_ENV === "production") {
  throw new Error("e2eServer.ts must never be executed when NODE_ENV=production");
}

class E2ECapturingNotifier implements AuthNotificationSender {
  public readonly verificationTokens = new Map<string, string>();
  public readonly resetTokens = new Map<string, string>();

  public async sendEmailVerification(payload: AuthTokenDispatchPayload): Promise<void> {
    this.verificationTokens.set(payload.email.toLowerCase(), payload.rawToken);
  }

  public async sendPasswordReset(payload: AuthTokenDispatchPayload): Promise<void> {
    this.resetTokens.set(payload.email.toLowerCase(), payload.rawToken);
  }
}

async function startE2EServer(): Promise<void> {
  const port = Number(process.env.PORT ?? 4010);
  const notifier = new E2ECapturingNotifier();
  const authRepository = new InMemoryAuthRepository();
  const teacherRepository = new InMemoryTeacherRepository(authRepository);
  const courseRepository = new InMemoryCourseRepository(authRepository, teacherRepository);
  const learningRepository = new InMemoryLearningRepository(courseRepository);
  const aiRepository = new InMemoryAiRepository();
  const communityRepository = new InMemoryCommunityRepository(authRepository, courseRepository);
  const billingRepository = new InMemoryBillingRepository(authRepository, courseRepository);

  // Seed admin user and initial active category cleanly
  const adminPasswordHash = await hashPassword("AdminPass123!");
  const adminCreated = await authRepository.createUser({
    fullName: "Platform Administrator",
    email: "admin@skillsphere.local",
    passwordHash: adminPasswordHash,
  });
  await authRepository.markEmailVerified(adminCreated.id, new Date());
  const storedAdmin = authRepository.users.get(adminCreated.id);
  if (storedAdmin) {
    storedAdmin.adminRole = "super_admin";
    storedAdmin.adminPermissions = [...ALL_ADMIN_PERMISSIONS];
  }

  await courseRepository.createCategory({
    name: "AI & Machine Learning",
    slug: "ai-ml",
    description: "Applied AI systems, LLM engineering, and structured ML workflows.",
    icon: "Brain",
    isActive: true,
    displayOrder: 0,
  });

  const { app, attachRealtime, realtimeGateway } = createAppWithRealtime({
    authRepository,
    teacherRepository,
    courseRepository,
    learningRepository,
    aiRepository,
    aiClient: new DeterministicAiServiceClient(),
    communityRepository,
    liveRoomProvider: new ConfigurableLiveRoomProvider(),
    billingRepository,
    paymentGateway: new SandboxPaymentGatewayProvider(),
    documentStorage: new InMemoryDocumentStorage(),
    courseMediaStorage: new InMemoryDocumentStorage(),
    authNotifier: notifier,
  });

  // Expose isolated test-only helper routes in front of 404 handler via wrapper express app
  const hostApp = express();
  hostApp.get("/__e2e__/verification-token", (req, res) => {
    const email = String(req.query.email ?? "").toLowerCase();
    const token = notifier.verificationTokens.get(email);
    if (!token) {
      res.status(404).json({ ok: false, message: "No verification token recorded" });
      return;
    }
    res.status(200).json({ ok: true, token });
  });
  hostApp.use(app);

  const server = http.createServer(hostApp);
  attachRealtime(server);

  server.listen(port, "127.0.0.1", () => {
    console.log(`[e2e-api] SkillSphere AI E2E server listening on http://127.0.0.1:${port}`);
  });

  let closed = false;
  const shutdown = async () => {
    if (closed) return;
    closed = true;
    await realtimeGateway.close();
    server.closeAllConnections?.();
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 200).unref();
  };

  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
}

void startE2EServer();
