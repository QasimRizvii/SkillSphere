import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import {
  type AssessmentAssistUpstreamRequest,
  DeterministicAiServiceClient,
  type IAiServiceClient,
} from "../modules/ai/ai.client.js";
import { InMemoryAiRepository } from "../modules/ai/ai.repository.js";
import type {
  AuthNotificationSender,
  AuthTokenDispatchPayload,
} from "../modules/auth/auth.mailer.js";
import { InMemoryAuthRepository } from "../modules/auth/auth.repository.js";
import { InMemoryCourseRepository } from "../modules/courses/course.repository.js";
import { InMemoryLearningRepository } from "../modules/learning/learning.repository.js";
import { InMemoryTeacherRepository } from "../modules/teachers/teacher.repository.js";
import { InMemoryDocumentStorage } from "../utils/documentStorage.js";

class QuietNotifier implements AuthNotificationSender {
  public async sendEmailVerification(_p: AuthTokenDispatchPayload): Promise<void> {}
  public async sendPasswordReset(_p: AuthTokenDispatchPayload): Promise<void> {}
}

class SpyAiServiceClient extends DeterministicAiServiceClient {
  public capturedAssistPayloads: AssessmentAssistUpstreamRequest[] = [];

  public override async assessmentAssist(payload: AssessmentAssistUpstreamRequest) {
    this.capturedAssistPayloads.push(payload);
    return super.assessmentAssist(payload);
  }
}

class FailingAiServiceClient implements IAiServiceClient {
  private fail(): never {
    throw new Error("Upstream connection refused");
  }
  tutorChat() {
    return Promise.reject(this.fail());
  }
  generateRoadmap() {
    return Promise.reject(this.fail());
  }
  generateQuiz() {
    return Promise.reject(this.fail());
  }
  assessmentAssist() {
    return Promise.reject(this.fail());
  }
  explainTopic() {
    return Promise.reject(this.fail());
  }
  recommendCourses() {
    return Promise.reject(this.fail());
  }
  analyzeSkillGap() {
    return Promise.reject(this.fail());
  }
  progressInsights() {
    return Promise.reject(this.fail());
  }
}

function setupHarness(customClient?: IAiServiceClient) {
  const authRepository = new InMemoryAuthRepository();
  const teacherRepository = new InMemoryTeacherRepository(authRepository);
  const courseRepository = new InMemoryCourseRepository(authRepository, teacherRepository);
  const learningRepository = new InMemoryLearningRepository(courseRepository);
  const aiRepository = new InMemoryAiRepository();
  const aiClient = customClient ?? new SpyAiServiceClient();

  const app = createApp({
    authRepository,
    teacherRepository,
    courseRepository,
    learningRepository,
    aiRepository,
    aiClient,
    documentStorage: new InMemoryDocumentStorage(),
    courseMediaStorage: new InMemoryDocumentStorage(),
    authNotifier: new QuietNotifier(),
  });

  return { app, authRepository, courseRepository, learningRepository, aiRepository, aiClient };
}

async function createAccount(
  harness: ReturnType<typeof setupHarness>,
  opts: {
    fullName: string;
    email: string;
    isTeacher?: boolean;
    isAdmin?: boolean;
    subscriptionTier?: "free" | "pro";
  },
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
  if (opts.subscriptionTier) {
    user.subscriptionTier = opts.subscriptionTier;
  }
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

describe("M6 AI Learning Engine API: Tutor, Roadmaps, Quizzes, Caching, Quotas & Security", () => {
  it("supports grounded tutor chat, enrollment guard, assessment hint answer-leak guard, roadmaps, topic caching, recommendations, insights, and teacher quiz generation", async () => {
    const spyClient = new SpyAiServiceClient();
    const harness = setupHarness(spyClient);

    const learner = await createAccount(harness, {
      fullName: "Nadia Learner",
      email: "nadia@example.com",
    });
    const bystander = await createAccount(harness, {
      fullName: "Rohan Unenrolled",
      email: "rohan@example.com",
    });
    const teacher = await createAccount(harness, {
      fullName: "Prof. Vikram Sethi",
      email: "vikram@example.com",
      isTeacher: true,
    });
    const otherTeacher = await createAccount(harness, {
      fullName: "Prof. Meera Iyer",
      email: "meera@example.com",
      isTeacher: true,
    });
    const admin = await createAccount(harness, {
      fullName: "Admin User",
      email: "admin@example.com",
      isAdmin: true,
    });

    const catRes = await request(harness.app)
      .post("/api/v1/admin/categories")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({
        name: "AI Engineering",
        description: "Practical AI systems and RAG architecture",
        icon: "sparkles",
        displayOrder: 1,
      });
    expect(catRes.status).toBe(201);
    const categoryId = catRes.body.data.category.id as string;

    const courseRes = await request(harness.app)
      .post("/api/v1/teacher/courses")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        title: "Practical TypeScript & RAG Systems",
        subtitle: "Build grounded retrieval pipelines cleanly",
        description:
          "Covers strict schema validation, chunk retrieval, and server-side quota design for AI apps.",
        categoryId,
        level: "intermediate",
        language: "English",
        pricing: { isFree: true, amount: 0, currency: "INR" },
        tags: ["typescript", "rag", "ai"],
      });
    expect(courseRes.status).toBe(201);
    const courseId = courseRes.body.data.course.id as string;

    const curriculumRes = await request(harness.app)
      .put(`/api/v1/teacher/courses/${courseId}/curriculum`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        sections: [
          {
            title: "Retrieval Foundations",
            order: 0,
            lessons: [
              {
                title: "Chunk Scoring and Grounding",
                type: "article",
                durationMinutes: 15,
                isFreePreview: false,
                order: 0,
                description:
                  "Chunk scoring ranks course excerpts by keyword overlap so tutor answers cite exact lesson material.",
              },
              {
                title: "RAG Checkpoint Quiz",
                type: "quiz",
                durationMinutes: 10,
                isFreePreview: false,
                order: 1,
                description: "Quiz checking retrieval grounding concepts.",
              },
            ],
          },
        ],
      });
    expect(curriculumRes.status).toBe(200);
    const createdLessons = curriculumRes.body.data.course.sections[0].lessons as Array<{
      lessonId: string;
    }>;
    const ragLessonId = createdLessons[0]!.lessonId;
    const quizLessonId = createdLessons[1]!.lessonId;

    const subRes = await request(harness.app)
      .post(`/api/v1/teacher/courses/${courseId}/submit`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({});
    expect(subRes.status).toBe(200);
    const pubRes = await request(harness.app)
      .post(`/api/v1/admin/courses/${courseId}/moderate`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ action: "publish" });
    expect(pubRes.status).toBe(200);

    // Teacher creates an assessment on quizLessonId
    const upsertQuizRes = await request(harness.app)
      .put(`/api/v1/teacher/courses/${courseId}/lessons/${quizLessonId}/assessment`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        title: "RAG Checkpoint",
        description: "Verify retrieval grounding.",
        passingScorePercent: 70,
        maxAttempts: 3,
        questions: [
          {
            prompt: "Why do we wrap user prompts inside delimiters in RAG tutors?",
            options: [
              "To isolate untrusted learner input from system instructions",
              "To bypass token counting",
            ],
            correctOptionIndex: 0,
            explanation:
              "Delimiters mitigate prompt injection by separating instructions from user data.",
          },
        ],
      });
    expect(upsertQuizRes.status).toBe(200);
    const questionId = upsertQuizRes.body.data.assessment.questions[0].questionId as string;

    // 1. Unenrolled bystander is blocked from course-scoped AI Tutor
    const blockedTutor = await request(harness.app)
      .post("/api/v1/ai/tutor/chat")
      .set("Authorization", `Bearer ${bystander.token}`)
      .send({
        message: "Explain chunk scoring in this course",
        courseId,
        lessonId: ragLessonId,
      });
    expect(blockedTutor.status).toBe(403);
    expect(blockedTutor.body.error.code).toBe("NOT_ENROLLED");

    // 2. Learner enrolls and gets grounded tutor response with citations
    const enrollRes = await request(harness.app)
      .post(`/api/v1/courses/${courseId}/enroll`)
      .set("Authorization", `Bearer ${learner.token}`)
      .send({});
    expect(enrollRes.status).toBe(201);

    const tutorRes = await request(harness.app)
      .post("/api/v1/ai/tutor/chat")
      .set("Authorization", `Bearer ${learner.token}`)
      .send({
        message: "How does chunk scoring help tutor answers?",
        courseId,
        lessonId: ragLessonId,
      });
    expect(tutorRes.status).toBe(200);
    expect(tutorRes.body.data.citations.length).toBeGreaterThan(0);
    expect(tutorRes.body.data.quota.dailyRequestsUsed).toBe(1);

    // 3. Assessment hint MUST NOT pass correct_option_text upstream, and explain_mistake requires attempt first
    const hintRes = await request(harness.app)
      .post("/api/v1/ai/assessments/assist")
      .set("Authorization", `Bearer ${learner.token}`)
      .send({
        courseId,
        lessonId: quizLessonId,
        questionId,
        mode: "hint",
      });
    expect(hintRes.status).toBe(200);
    expect(hintRes.body.data.assist.mode).toBe("hint");
    expect(spyClient.capturedAssistPayloads[0]?.correct_option_text ?? null).toBeNull();
    expect(spyClient.capturedAssistPayloads[0]?.explanation ?? null).toBeNull();

    const mistakeBeforeAttempt = await request(harness.app)
      .post("/api/v1/ai/assessments/assist")
      .set("Authorization", `Bearer ${learner.token}`)
      .send({
        courseId,
        lessonId: quizLessonId,
        questionId,
        mode: "explain_mistake",
      });
    expect(mistakeBeforeAttempt.status).toBe(403);
    expect(mistakeBeforeAttempt.body.error.code).toBe("ATTEMPT_REQUIRED");

    // Submit an incorrect attempt, then request explain_mistake
    const submitWrong = await request(harness.app)
      .post(`/api/v1/learning/courses/${courseId}/lessons/${quizLessonId}/assessment/attempts`)
      .set("Authorization", `Bearer ${learner.token}`)
      .send({
        answers: [{ questionId, selectedOptionIndex: 1 }],
      });
    expect(submitWrong.status).toBe(201);

    const mistakeAfterAttempt = await request(harness.app)
      .post("/api/v1/ai/assessments/assist")
      .set("Authorization", `Bearer ${learner.token}`)
      .send({
        courseId,
        lessonId: quizLessonId,
        questionId,
        mode: "explain_mistake",
      });
    expect(mistakeAfterAttempt.status).toBe(200);
    expect(mistakeAfterAttempt.body.data.assist.mode).toBe("explain_mistake");

    // 4. Topic Explainer caches repeated identical requests without consuming extra quota
    const explain1 = await request(harness.app)
      .post("/api/v1/ai/topics/explain")
      .set("Authorization", `Bearer ${learner.token}`)
      .send({ topic: "Vector Indexing", difficulty: "beginner" });
    expect(explain1.status).toBe(200);
    expect(explain1.body.data.explanation.cached).toBe(false);

    const quotaBeforeCache = await request(harness.app)
      .get("/api/v1/ai/quota")
      .set("Authorization", `Bearer ${learner.token}`);
    const usedBeforeCache = quotaBeforeCache.body.data.quota.dailyRequestsUsed as number;

    const explain2 = await request(harness.app)
      .post("/api/v1/ai/topics/explain")
      .set("Authorization", `Bearer ${learner.token}`)
      .send({ topic: "Vector Indexing", difficulty: "beginner" });
    expect(explain2.status).toBe(200);
    expect(explain2.body.data.explanation.cached).toBe(true);

    const quotaAfterCache = await request(harness.app)
      .get("/api/v1/ai/quota")
      .set("Authorization", `Bearer ${learner.token}`);
    expect(quotaAfterCache.body.data.quota.dailyRequestsUsed).toBe(usedBeforeCache);

    // 5. Roadmap generation + persistence + Insights
    const roadmapRes = await request(harness.app)
      .post("/api/v1/ai/roadmaps")
      .set("Authorization", `Bearer ${learner.token}`)
      .send({
        goal: "Master production AI backends in 8 weeks",
        targetRole: "AI Backend Engineer",
        currentLevel: "intermediate",
        weeklyHours: 8,
      });
    expect(roadmapRes.status).toBe(201);
    expect(roadmapRes.body.data.plan.milestones.length).toBeGreaterThanOrEqual(2);

    const myPlansRes = await request(harness.app)
      .get("/api/v1/ai/roadmaps/me")
      .set("Authorization", `Bearer ${learner.token}`);
    expect(myPlansRes.status).toBe(200);
    expect(myPlansRes.body.data.plans).toHaveLength(1);

    const insightsRes = await request(harness.app)
      .get("/api/v1/ai/insights?targetRole=AI+Backend+Engineer")
      .set("Authorization", `Bearer ${learner.token}`);
    expect(insightsRes.status).toBe(200);
    expect(insightsRes.body.data.insights.skillGap.targetRole).toBe("AI Backend Engineer");

    const recRes = await request(harness.app)
      .get("/api/v1/ai/recommendations")
      .set("Authorization", `Bearer ${bystander.token}`);
    expect(recRes.status).toBe(200);
    expect(recRes.body.data.recommendations.length).toBeGreaterThanOrEqual(1);

    // 6. Teacher Quiz Generation & IDOR protection
    const teacherDraftRes = await request(harness.app)
      .post("/api/v1/teacher/ai/generate-quiz")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        courseId,
        lessonId: ragLessonId,
        topicFocus: "Chunk Scoring",
        questionCount: 3,
        difficulty: "intermediate",
      });
    expect(teacherDraftRes.status).toBe(200);
    expect(teacherDraftRes.body.data.draft.questions).toHaveLength(3);

    const idorTeacherDraft = await request(harness.app)
      .post("/api/v1/teacher/ai/generate-quiz")
      .set("Authorization", `Bearer ${otherTeacher.token}`)
      .send({
        courseId,
        lessonId: ragLessonId,
        topicFocus: "Chunk Scoring",
        questionCount: 3,
        difficulty: "intermediate",
      });
    expect(idorTeacherDraft.status).toBe(403);
  });

  it("enforces daily Free quota (429 AI_QUOTA_EXCEEDED) while Pro users enjoy higher limits", async () => {
    const harness = setupHarness();
    const freeLearner = await createAccount(harness, {
      fullName: "Free Learner",
      email: "free-quota@example.com",
      subscriptionTier: "free",
    });
    const proLearner = await createAccount(harness, {
      fullName: "Pro Learner",
      email: "pro-quota@example.com",
      subscriptionTier: "pro",
    });

    for (let i = 0; i < 10; i++) {
      const okRes = await request(harness.app)
        .post("/api/v1/ai/tutor/chat")
        .set("Authorization", `Bearer ${freeLearner.token}`)
        .send({ message: `Question number ${i + 1} about closures` });
      expect(okRes.status).toBe(200);
    }

    const blockedRes = await request(harness.app)
      .post("/api/v1/ai/tutor/chat")
      .set("Authorization", `Bearer ${freeLearner.token}`)
      .send({ message: "Question number 11 exceeding free daily limit" });
    expect(blockedRes.status).toBe(429);
    expect(blockedRes.body.error.code).toBe("AI_QUOTA_EXCEEDED");

    const proQuotaRes = await request(harness.app)
      .get("/api/v1/ai/quota")
      .set("Authorization", `Bearer ${proLearner.token}`);
    expect(proQuotaRes.status).toBe(200);
    expect(proQuotaRes.body.data.quota.tier).toBe("pro");
    expect(proQuotaRes.body.data.quota.dailyRequestLimit).toBe(60);
  });

  it("returns 503 AI_SERVICE_UNAVAILABLE cleanly when upstream FastAPI AI service is unreachable", async () => {
    const harness = setupHarness(new FailingAiServiceClient());
    const learner = await createAccount(harness, {
      fullName: "Fallback Learner",
      email: "fallback@example.com",
    });

    const res = await request(harness.app)
      .post("/api/v1/ai/tutor/chat")
      .set("Authorization", `Bearer ${learner.token}`)
      .send({ message: "Can you explain async/await?" });
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe("AI_SERVICE_UNAVAILABLE");
  });

  it("blocks revoked enrollments from course AI tutor, charges single quota for insights, and allows owner quiz generation", async () => {
    const harness = setupHarness();
    const teacher = await createAccount(harness, {
      fullName: "Prof Teacher",
      email: "prof-rev@example.com",
      isTeacher: true,
    });
    const learner = await createAccount(harness, {
      fullName: "Revoked Learner",
      email: "revoked-learner@example.com",
    });
    const superAdmin = await createAccount(harness, {
      fullName: "Platform Admin",
      email: "admin-ai@example.com",
    });
    harness.authRepository.users.get(superAdmin.userId)!.adminRole = "super_admin";

    const catRes = await request(harness.app)
      .post("/api/v1/admin/categories")
      .set("Authorization", `Bearer ${superAdmin.token}`)
      .send({
        name: "Systems",
        slug: "systems-ai-test",
        description: "Systems engineering",
        icon: "Cpu",
        displayOrder: 0,
      });
    expect(catRes.status).toBe(201);
    const categoryId = catRes.body.data.category.id as string;

    const courseRes = await request(harness.app)
      .post("/api/v1/admin/courses")
      .set("Authorization", `Bearer ${superAdmin.token}`)
      .send({
        title: "Reliability Patterns",
        subtitle: "Graceful degradation and quotas",
        description: "Covers retries, timeouts, and revocation safety across SkillSphere.",
        categoryId,
        level: "intermediate",
        language: "English",
        pricing: { isFree: true, amount: 0, currency: "INR" },
        learningOutcomes: ["Handle revocations cleanly"],
        prerequisites: [],
        tags: ["reliability"],
      });
    expect(courseRes.status).toBe(201);
    const courseId = courseRes.body.data.course.id as string;

    const currRes = await request(harness.app)
      .put(`/api/v1/admin/courses/${courseId}/curriculum`)
      .set("Authorization", `Bearer ${superAdmin.token}`)
      .send({
        sections: [
          {
            title: "Core Module",
            description: "Resilience",
            order: 0,
            lessons: [
              {
                title: "Quota Boundaries",
                description: "Prevent double charges.",
                type: "quiz",
                durationMinutes: 5,
                isFreePreview: false,
                isMandatory: true,
                order: 0,
              },
            ],
          },
        ],
      });
    expect(currRes.status).toBe(200);
    const lessonId = currRes.body.data.course.sections[0].lessons[0].lessonId as string;

    const pubRes = await request(harness.app)
      .post(`/api/v1/admin/courses/${courseId}/publish`)
      .set("Authorization", `Bearer ${superAdmin.token}`)
      .send({});
    expect(pubRes.status).toBe(200);

    const enrollRes = await request(harness.app)
      .post(`/api/v1/courses/${courseId}/enroll`)
      .set("Authorization", `Bearer ${learner.token}`)
      .send({});
    expect(enrollRes.status).toBe(201);
    const enrollmentId = enrollRes.body.data.enrollment.id as string;

    // Revoke enrollment via Admin governance endpoint
    const revokeRes = await request(harness.app)
      .patch(`/api/v1/admin/users/${learner.userId}/enrollments/${enrollmentId}/status`)
      .set("Authorization", `Bearer ${superAdmin.token}`)
      .send({ status: "revoked", reason: "Policy violation test" });
    expect(revokeRes.status).toBe(200);

    // 1. Revoked learner must NOT access course-scoped AI tutor
    const blockedTutor = await request(harness.app)
      .post("/api/v1/ai/tutor/chat")
      .set("Authorization", `Bearer ${learner.token}`)
      .send({
        courseId,
        lessonId,
        message: "Explain quota boundaries",
      });
    expect(blockedTutor.status).toBe(403);
    expect(blockedTutor.body.error.code).toBe("NOT_ENROLLED");

    // 2. Insights consumes 1 quota request (not 2)
    const insightsRes = await request(harness.app)
      .get("/api/v1/ai/insights?targetRole=Platform+Engineer")
      .set("Authorization", `Bearer ${learner.token}`);
    expect(insightsRes.status).toBe(200);
    const quotaAfter = await request(harness.app)
      .get("/api/v1/ai/quota")
      .set("Authorization", `Bearer ${learner.token}`);
    expect(quotaAfter.body.data.quota.dailyRequestsUsed).toBe(1);

    // 3. Admin quiz generation works via /admin/ai/generate-quiz (and regular teacher cannot access admin route)
    const adminGen = await request(harness.app)
      .post("/api/v1/admin/ai/generate-quiz")
      .set("Authorization", `Bearer ${superAdmin.token}`)
      .send({
        courseId,
        lessonId,
        topicFocus: "Quota Boundaries",
        questionCount: 2,
        difficulty: "intermediate",
      });
    expect(adminGen.status).toBe(200);
    expect(adminGen.body.data.draft.questions.length).toBeGreaterThan(0);

    const teacherBlockedAdmin = await request(harness.app)
      .post("/api/v1/admin/ai/generate-quiz")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        courseId,
        lessonId,
        topicFocus: "Quota Boundaries",
        questionCount: 2,
        difficulty: "intermediate",
      });
    expect(teacherBlockedAdmin.status).toBe(403);
  });
});
