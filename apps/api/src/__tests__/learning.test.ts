import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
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

function setupHarness() {
  const authRepository = new InMemoryAuthRepository();
  const teacherRepository = new InMemoryTeacherRepository(authRepository);
  const courseRepository = new InMemoryCourseRepository(authRepository, teacherRepository);
  const learningRepository = new InMemoryLearningRepository(courseRepository);
  const documentStorage = new InMemoryDocumentStorage();
  const courseMediaStorage = new InMemoryDocumentStorage();

  const app = createApp({
    authRepository,
    teacherRepository,
    courseRepository,
    learningRepository,
    documentStorage,
    courseMediaStorage,
    authNotifier: new QuietNotifier(),
  });

  return { app, authRepository, courseRepository, learningRepository, courseMediaStorage };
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

describe("M5 LMS: Enrollment, Player, Protected Media, Progress, Quizzes & Certificates API", () => {
  it("supports free enrollment, idempotency, paid course guard, IDOR media protection, quiz grading, certificate issuance, and engagement analytics", async () => {
    const harness = setupHarness();
    const learner = await createAccount(harness, {
      fullName: "Amina Learner",
      email: "amina@example.com",
    });
    const bystander = await createAccount(harness, {
      fullName: "Other User",
      email: "other@example.com",
    });
    const teacher = await createAccount(harness, {
      fullName: "Prof. Kavya Rao",
      email: "kavya@example.com",
      isTeacher: true,
    });
    const teacher2 = await createAccount(harness, {
      fullName: "Another Teacher",
      email: "teacher2@example.com",
      isTeacher: true,
    });
    const admin = await createAccount(harness, {
      fullName: "Admin",
      email: "admin@skillsphere.ai",
      isAdmin: true,
    });

    // Save private preview and paid lesson media blobs in storage
    const previewKey = await harness.courseMediaStorage.saveDocument({
      buffer: Buffer.from("preview-video-bytes", "utf8"),
      extension: "mp4",
    });
    const privateKey = await harness.courseMediaStorage.saveDocument({
      buffer: Buffer.from("private-lesson-pdf-bytes", "utf8"),
      extension: "pdf",
    });

    // Create category
    const catRes = await request(harness.app)
      .post("/api/v1/admin/categories")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ name: "Backend Engineering", description: "APIs & Distributed Systems" });
    const categoryId = catRes.body.data.category.id as string;

    // Create Free Course & Paid Course
    const freeRes = await request(harness.app)
      .post("/api/v1/teacher/courses")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        title: "Clean Express APIs",
        subtitle: "Learn Express, Zod, and TypeScript in practice.",
        description:
          "Build clean REST services with strict contracts, validation, and integration tests.",
        categoryId,
        pricing: { isFree: true, amount: 0, currency: "INR" },
      });
    const freeCourseId = freeRes.body.data.course.id as string;

    const paidRes = await request(harness.app)
      .post("/api/v1/teacher/courses")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        title: "Advanced Distributed Systems",
        subtitle: "Production eventing and scale patterns.",
        description:
          "Comprehensive paid curriculum for staff engineers building multi-region distributed backends.",
        categoryId,
        pricing: { isFree: false, amount: 499, currency: "INR" },
      });
    const paidCourseId = paidRes.body.data.course.id as string;

    // Add curriculum to Free Course: Lesson 1 (video preview), Lesson 2 (private resource), Lesson 3 (quiz)
    const currRes = await request(harness.app)
      .put(`/api/v1/teacher/courses/${freeCourseId}/curriculum`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        sections: [
          {
            title: "Module 1",
            order: 0,
            lessons: [
              {
                title: "Welcome Video",
                type: "video",
                durationMinutes: 10,
                isFreePreview: true,
                mediaAssetKey: previewKey,
                order: 0,
              },
              {
                title: "Architecture Cheatsheet",
                type: "resource",
                durationMinutes: 5,
                isFreePreview: false,
                mediaAssetKey: privateKey,
                order: 1,
              },
              {
                title: "Knowledge Check",
                type: "quiz",
                durationMinutes: 5,
                isFreePreview: false,
                order: 2,
              },
            ],
          },
        ],
      });
    expect(currRes.status).toBe(200);
    const lessons = currRes.body.data.course.sections[0].lessons as Array<{
      lessonId: string;
      type: string;
    }>;
    const videoLessonId = lessons[0]!.lessonId;
    const privateLessonId = lessons[1]!.lessonId;
    const quizLessonId = lessons[2]!.lessonId;

    // Configure quiz assessment on Lesson 3 (and verify non-owner IDOR block)
    const idorQuiz = await request(harness.app)
      .put(`/api/v1/teacher/courses/${freeCourseId}/lessons/${quizLessonId}/assessment`)
      .set("Authorization", `Bearer ${teacher2.token}`)
      .send({
        title: "Module 1 Quiz",
        passingScorePercent: 50,
        maxAttempts: 2,
        questions: [
          {
            prompt: "Which library validates payloads?",
            options: ["Zod", "CSS"],
            correctOptionIndex: 0,
            explanation: "Zod provides strict runtime schema validation.",
          },
        ],
      });
    expect(idorQuiz.status).toBe(403);

    const quizUpsert = await request(harness.app)
      .put(`/api/v1/teacher/courses/${freeCourseId}/lessons/${quizLessonId}/assessment`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        title: "Module 1 Quiz",
        passingScorePercent: 50,
        maxAttempts: 2,
        questions: [
          {
            prompt: "Which library validates payloads?",
            options: ["Zod", "CSS"],
            correctOptionIndex: 0,
            explanation: "Zod provides strict runtime schema validation.",
          },
          {
            prompt: "Which status code represents Forbidden?",
            options: ["200", "403"],
            correctOptionIndex: 1,
            explanation: "403 Forbidden indicates missing authorization.",
          },
        ],
      });
    expect(quizUpsert.status).toBe(200);
    const questionIds = (
      quizUpsert.body.data.assessment.questions as Array<{ questionId: string }>
    ).map((q) => q.questionId);

    // Add minimal curriculum to Paid Course and publish both
    const paidCurr = await request(harness.app)
      .put(`/api/v1/teacher/courses/${paidCourseId}/curriculum`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        sections: [
          {
            title: "Section 1",
            order: 0,
            lessons: [
              {
                title: "Introduction",
                type: "article",
                durationMinutes: 5,
                isFreePreview: false,
                order: 0,
              },
            ],
          },
        ],
      });
    expect(paidCurr.status).toBe(200);

    const subFree = await request(harness.app)
      .post(`/api/v1/teacher/courses/${freeCourseId}/submit`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({});
    expect(subFree.status).toBe(200);

    const subPaid = await request(harness.app)
      .post(`/api/v1/teacher/courses/${paidCourseId}/submit`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({});
    expect(subPaid.status).toBe(200);

    const pubFree = await request(harness.app)
      .post(`/api/v1/admin/courses/${freeCourseId}/moderate`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ action: "publish" });
    expect(pubFree.status).toBe(200);

    const pubPaid = await request(harness.app)
      .post(`/api/v1/admin/courses/${paidCourseId}/moderate`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ action: "publish" });
    expect(pubPaid.status).toBe(200);

    // 1. Paid course direct enrollment blocked (402 ENROLLMENT_PAYMENT_REQUIRED)
    const paidEnroll = await request(harness.app)
      .post(`/api/v1/courses/${paidCourseId}/enroll`)
      .set("Authorization", `Bearer ${learner.token}`)
      .send({});
    expect(paidEnroll.status).toBe(402);
    expect(paidEnroll.body.error.code).toBe("ENROLLMENT_PAYMENT_REQUIRED");

    // 2. Non-enrolled user blocked from course player & private media, while free preview media succeeds
    const unenrolledPlayer = await request(harness.app)
      .get(`/api/v1/learning/courses/${freeCourseId}`)
      .set("Authorization", `Bearer ${bystander.token}`);
    expect(unenrolledPlayer.status).toBe(403);
    expect(unenrolledPlayer.body.error.code).toBe("NOT_ENROLLED");

    const unenrolledPrivateMedia = await request(harness.app)
      .get(`/api/v1/learning/courses/${freeCourseId}/lessons/${privateLessonId}/media`)
      .set("Authorization", `Bearer ${bystander.token}`);
    expect(unenrolledPrivateMedia.status).toBe(403);

    const publicPreviewMedia = await request(harness.app).get(
      `/api/v1/learning/courses/${freeCourseId}/lessons/${videoLessonId}/media`,
    );
    expect(publicPreviewMedia.status).toBe(200);

    // 3. Learner enrolls in free course (twice -> idempotent, enrollmentCount stays 1)
    const enroll1 = await request(harness.app)
      .post(`/api/v1/courses/${freeCourseId}/enroll`)
      .set("Authorization", `Bearer ${learner.token}`)
      .send({});
    expect(enroll1.status).toBe(201);
    expect(enroll1.body.data.enrollment.progressPercent).toBe(0);

    const enroll2 = await request(harness.app)
      .post(`/api/v1/courses/${freeCourseId}/enroll`)
      .set("Authorization", `Bearer ${learner.token}`)
      .send({});
    expect(enroll2.status).toBe(201);
    expect(harness.courseRepository.courses.get(freeCourseId)!.enrollmentCount).toBe(1);

    // 4. Enrolled learner loads player and private lesson media
    const playerRes = await request(harness.app)
      .get(`/api/v1/learning/courses/${freeCourseId}`)
      .set("Authorization", `Bearer ${learner.token}`);
    expect(playerRes.status).toBe(200);
    expect(playerRes.body.data.course.moderationNotes).toBeUndefined();

    const enrolledMedia = await request(harness.app)
      .get(`/api/v1/learning/courses/${freeCourseId}/lessons/${privateLessonId}/media`)
      .set("Authorization", `Bearer ${learner.token}`);
    expect(enrolledMedia.status).toBe(200);

    // 5. Server-side progress tracking, checkpoints, IDOR block, & quiz gating
    const idorProgress = await request(harness.app)
      .patch(`/api/v1/learning/courses/${freeCourseId}/lessons/${videoLessonId}/progress`)
      .set("Authorization", `Bearer ${bystander.token}`)
      .send({ lastPositionSeconds: 45, videoDurationSeconds: 120 });
    expect(idorProgress.status).toBe(403);

    const startLessonRes = await request(harness.app)
      .patch(`/api/v1/learning/courses/${freeCourseId}/lessons/${videoLessonId}/progress`)
      .set("Authorization", `Bearer ${learner.token}`)
      .send({ lastPositionSeconds: 60, videoDurationSeconds: 120, watchedSecondsDelta: 60 });
    expect(startLessonRes.status).toBe(200);
    expect(startLessonRes.body.data.progress.startedAt).toBeTruthy();
    expect(startLessonRes.body.data.progress.isCompleted).toBe(false);
    expect(startLessonRes.body.data.progress.watchPercent).toBe(50);
    expect(startLessonRes.body.data.enrollment.lastLessonId).toBe(videoLessonId);
    expect(startLessonRes.body.data.enrollment.lastPositionSeconds).toBe(60);
    expect(startLessonRes.body.data.enrollment.moduleProgress).toHaveLength(1);
    expect(startLessonRes.body.data.enrollment.moduleProgress[0].progressPercent).toBe(0);

    // Reaching >= 90% of video duration auto-completes the lesson cleanly without duplicate records
    const autoCompleteRes = await request(harness.app)
      .patch(`/api/v1/learning/courses/${freeCourseId}/lessons/${videoLessonId}/progress`)
      .set("Authorization", `Bearer ${learner.token}`)
      .send({ lastPositionSeconds: 110, videoDurationSeconds: 120, watchedSecondsDelta: 50 });
    expect(autoCompleteRes.status).toBe(200);
    expect(autoCompleteRes.body.data.progress.isCompleted).toBe(true);
    expect(autoCompleteRes.body.data.progress.watchPercent).toBe(100);
    expect(autoCompleteRes.body.data.progress.startedAt).toBe(
      startLessonRes.body.data.progress.startedAt,
    );

    const fakeQuizComplete = await request(harness.app)
      .patch(`/api/v1/learning/courses/${freeCourseId}/lessons/${quizLessonId}/progress`)
      .set("Authorization", `Bearer ${learner.token}`)
      .send({ markCompleted: true });
    expect(fakeQuizComplete.status).toBe(400);
    expect(fakeQuizComplete.body.error.code).toBe("QUIZ_PASS_REQUIRED");

    const prog1 = await request(harness.app)
      .patch(`/api/v1/learning/courses/${freeCourseId}/lessons/${videoLessonId}/progress`)
      .set("Authorization", `Bearer ${learner.token}`)
      .send({ lastPositionSeconds: 180, watchedSecondsDelta: 70, markCompleted: true });
    expect(prog1.status).toBe(200);
    expect(prog1.body.data.enrollment.progressPercent).toBe(33);
    expect(prog1.body.data.progress.lastPositionSeconds).toBe(180);

    const prog2 = await request(harness.app)
      .patch(`/api/v1/learning/courses/${freeCourseId}/lessons/${privateLessonId}/progress`)
      .set("Authorization", `Bearer ${learner.token}`)
      .send({ markCompleted: true });
    expect(prog2.status).toBe(200);
    expect(prog2.body.data.enrollment.progressPercent).toBe(67);

    // 6. Quiz GET strips answer keys & explanations
    const learnerQuizGet = await request(harness.app)
      .get(`/api/v1/learning/courses/${freeCourseId}/lessons/${quizLessonId}/assessment`)
      .set("Authorization", `Bearer ${learner.token}`);
    expect(learnerQuizGet.status).toBe(200);
    const quizQuestions = learnerQuizGet.body.data.assessment.questions as Array<
      Record<string, unknown>
    >;
    expect(quizQuestions[0]!.correctOptionIndex).toBeUndefined();
    expect(quizQuestions[0]!.explanation).toBeUndefined();

    // 7. Submit failing quiz attempt first (0%), then passing attempt (100%) -> triggers 100% + Certificate!
    const failAttempt = await request(harness.app)
      .post(`/api/v1/learning/courses/${freeCourseId}/lessons/${quizLessonId}/assessment/attempts`)
      .set("Authorization", `Bearer ${learner.token}`)
      .send({
        answers: [
          { questionId: questionIds[0], selectedOptionIndex: 1 },
          { questionId: questionIds[1], selectedOptionIndex: 0 },
        ],
      });
    expect(failAttempt.status).toBe(201);
    expect(failAttempt.body.data.attempt.scorePercent).toBe(0);
    expect(failAttempt.body.data.attempt.passed).toBe(false);
    expect(failAttempt.body.data.attempt.certificateIssued).toBeNull();

    const passAttempt = await request(harness.app)
      .post(`/api/v1/learning/courses/${freeCourseId}/lessons/${quizLessonId}/assessment/attempts`)
      .set("Authorization", `Bearer ${learner.token}`)
      .send({
        answers: [
          { questionId: questionIds[0], selectedOptionIndex: 0 },
          { questionId: questionIds[1], selectedOptionIndex: 1 },
        ],
      });
    expect(passAttempt.status).toBe(201);
    expect(passAttempt.body.data.attempt.scorePercent).toBe(100);
    expect(passAttempt.body.data.attempt.passed).toBe(true);
    expect(passAttempt.body.data.attempt.enrollment.progressPercent).toBe(100);
    expect(passAttempt.body.data.attempt.enrollment.status).toBe("completed");
    const cert = passAttempt.body.data.attempt.certificateIssued as {
      certificateNumber: string;
    };
    expect(cert.certificateNumber).toMatch(/^SS-\d{4}-[A-F0-9]{8}$/);

    // Max attempts (2) enforced on 3rd attempt
    const thirdAttempt = await request(harness.app)
      .post(`/api/v1/learning/courses/${freeCourseId}/lessons/${quizLessonId}/assessment/attempts`)
      .set("Authorization", `Bearer ${learner.token}`)
      .send({
        answers: [{ questionId: questionIds[0], selectedOptionIndex: 0 }],
      });
    expect(thirdAttempt.status).toBe(400);
    expect(thirdAttempt.body.error.code).toBe("MAX_ATTEMPTS_EXCEEDED");

    // 8. My certificates & public verification omitting private userId
    const myCerts = await request(harness.app)
      .get("/api/v1/certificates/me")
      .set("Authorization", `Bearer ${learner.token}`);
    expect(myCerts.status).toBe(200);
    expect(myCerts.body.data.certificates).toHaveLength(1);

    const publicVerify = await request(harness.app).get(
      `/api/v1/certificates/verify/${cert.certificateNumber}`,
    );
    expect(publicVerify.status).toBe(200);
    expect(publicVerify.body.data.certificate.learnerNameSnapshot).toBe("Amina Learner");
    expect(publicVerify.body.data.certificate.userId).toBeUndefined();

    // 9. Teacher engagement analytics & ownership enforcement
    const idorEngagement = await request(harness.app)
      .get(`/api/v1/teacher/courses/${freeCourseId}/engagement`)
      .set("Authorization", `Bearer ${teacher2.token}`);
    expect(idorEngagement.status).toBe(403);

    const engagementRes = await request(harness.app)
      .get(`/api/v1/teacher/courses/${freeCourseId}/engagement`)
      .set("Authorization", `Bearer ${teacher.token}`);
    expect(engagementRes.status).toBe(200);
    expect(engagementRes.body.data.engagement.enrolledCount).toBe(1);
    expect(engagementRes.body.data.engagement.completedCount).toBe(1);
    expect(engagementRes.body.data.engagement.averageCompletionPercent).toBe(100);
    expect(engagementRes.body.data.engagement.quizPassRates[0].passRatePercent).toBe(50);

    // 10. Student Learning Dashboard summary is user-scoped and enriched
    const dashLearner = await request(harness.app)
      .get("/api/v1/learning/dashboard")
      .set("Authorization", `Bearer ${learner.token}`);
    expect(dashLearner.status).toBe(200);
    expect(dashLearner.body.data.enrollments).toHaveLength(1);
    expect(dashLearner.body.data.enrollments[0].courseLevel).toBe("beginner");
    expect(dashLearner.body.data.recentLessons.length).toBeGreaterThanOrEqual(1);
    expect(dashLearner.body.data.recentQuizResults.length).toBeGreaterThanOrEqual(1);
    expect(dashLearner.body.data.recentQuizResults[0].passed).toBe(true);
    expect(dashLearner.body.data.pendingAssignments).toEqual([]);
    expect(dashLearner.body.data.certificates).toHaveLength(1);

    const dashBystander = await request(harness.app)
      .get("/api/v1/learning/dashboard")
      .set("Authorization", `Bearer ${bystander.token}`);
    expect(dashBystander.status).toBe(200);
    expect(dashBystander.body.data.enrollments).toEqual([]);
    expect(dashBystander.body.data.recentLessons).toEqual([]);
    expect(dashBystander.body.data.recentQuizResults).toEqual([]);
  });

  it("M2.4: supports multi-type timed quizzes, attempt history, assignment briefs, magic-byte file submissions, grading, and IDOR checks", async () => {
    const harness = setupHarness();

    const teacher = await createAccount(harness, {
      fullName: "Nadia Instructor",
      email: "nadia.m24@skillsphere.example",
      isTeacher: true,
    });
    const otherTeacher = await createAccount(harness, {
      fullName: "Other Instructor",
      email: "other.m24@skillsphere.example",
      isTeacher: true,
    });
    const admin = await createAccount(harness, {
      fullName: "Admin Reviewer",
      email: "admin.m24@skillsphere.example",
      isAdmin: true,
    });
    const learner = await createAccount(harness, {
      fullName: "Zain Student",
      email: "zain.m24@skillsphere.example",
    });
    const bystander = await createAccount(harness, {
      fullName: "Bystander Student",
      email: "bystander.m24@skillsphere.example",
    });

    const catRes = await request(harness.app)
      .post("/api/v1/admin/categories")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ name: "Software Architecture M2.4", description: "Typed backend systems" });
    const programmingCategoryId = catRes.body.data.category.id as string;

    const createCourse = await request(harness.app)
      .post("/api/v1/teacher/courses")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        title: "M2.4 Assessments & Capstone Projects",
        subtitle: "Multi-format quizzes and graded deliverables",
        description: "Demonstrates multi-select, short-answer, and graded file assignments.",
        categoryId: programmingCategoryId,
        level: "intermediate",
        language: "English",
        pricing: { isFree: true, amount: 0, discountPercent: 0, currency: "INR" },
        learningOutcomes: ["Master typed APIs"],
        prerequisites: [],
        tags: ["m24"],
      });
    expect(createCourse.status).toBe(201);
    const courseId = createCourse.body.data.course.id as string;

    const curRes = await request(harness.app)
      .put(`/api/v1/teacher/courses/${courseId}/curriculum`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        sections: [
          {
            title: "Module 1: Assessment & Capstone",
            description: "Graded items",
            order: 0,
            lessons: [
              {
                title: "Mixed Format Quiz",
                description: "Quiz with multi-select, true/false, and short-answer.",
                type: "quiz",
                durationMinutes: 15,
                isFreePreview: false,
                isMandatory: true,
                order: 0,
              },
              {
                title: "Architecture Spec Assignment",
                description: "Upload architecture PDF or written summary.",
                type: "assignment",
                durationMinutes: 45,
                isFreePreview: false,
                isMandatory: true,
                order: 1,
              },
            ],
          },
        ],
      });
    expect(curRes.status).toBe(200);
    const quizLessonId = curRes.body.data.course.sections[0].lessons[0].lessonId as string;
    const assignLessonId = curRes.body.data.course.sections[0].lessons[1].lessonId as string;

    // 1. Configure multi-type timed quiz
    const saveQuiz = await request(harness.app)
      .put(`/api/v1/teacher/courses/${courseId}/lessons/${quizLessonId}/assessment`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        title: "Mixed Format Evaluation",
        description: "Covers 3 question formats with a 15-minute timer.",
        passingScorePercent: 67,
        maxAttempts: 3,
        timeLimitMinutes: 15,
        questions: [
          {
            type: "multiple_select",
            prompt: "Select all TypeScript primitive types:",
            options: ["string", "Controller", "boolean"],
            correctOptionIndices: [0, 2],
            explanation: "string and boolean are primitives.",
          },
          {
            type: "true_false",
            prompt: "TypeScript erases type annotations at runtime.",
            options: ["True", "False"],
            correctOptionIndex: 0,
            explanation: "Types are stripped during compilation.",
          },
          {
            type: "short_answer",
            prompt: "What CLI command compiles TypeScript?",
            options: [],
            acceptedAnswers: ["tsc", "TypeScript compiler"],
            explanation: "Use tsc.",
          },
        ],
      });
    expect(saveQuiz.status).toBe(200);
    expect(saveQuiz.body.data.assessment.timeLimitMinutes).toBe(15);

    // 2. Configure assignment brief
    const saveAssignment = await request(harness.app)
      .put(`/api/v1/teacher/courses/${courseId}/lessons/${assignLessonId}/assignment`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        title: "System Architecture Deliverable",
        instructions: "Submit a brief written plan and optional PDF system architecture diagram.",
        maxPoints: 100,
        dueAt: new Date(Date.now() + 86_400_000).toISOString(),
        allowTextSubmission: true,
        allowFileUpload: true,
      });
    expect(saveAssignment.status).toBe(200);
    expect(saveAssignment.body.data.assignment.maxPoints).toBe(100);

    // Publish course & enroll learner
    const submitRes = await request(harness.app)
      .post(`/api/v1/teacher/courses/${courseId}/submit`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({});
    expect(submitRes.status).toBe(200);
    const modRes = await request(harness.app)
      .post(`/api/v1/admin/courses/${courseId}/moderate`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ action: "publish", notes: "Ready" });
    expect(modRes.status).toBe(200);
    const enrollRes = await request(harness.app)
      .post(`/api/v1/courses/${courseId}/enroll`)
      .set("Authorization", `Bearer ${learner.token}`)
      .send({});
    expect(enrollRes.status).toBe(201);

    // 3. Learner takes quiz & sees attemptHistory after submission
    const quizLoad = await request(harness.app)
      .get(`/api/v1/learning/courses/${courseId}/lessons/${quizLessonId}/assessment`)
      .set("Authorization", `Bearer ${learner.token}`);
    expect(quizLoad.status).toBe(200);
    const qs = quizLoad.body.data.assessment.questions as Array<{
      questionId: string;
      type: string;
    }>;
    expect(quizLoad.body.data.assessment.timeLimitMinutes).toBe(15);
    expect(qs.map((q) => q.type)).toEqual(["multiple_select", "true_false", "short_answer"]);

    // Attempt 1: wrong multi-select, right true/false, case-insensitive short_answer -> 2/3 = 67%
    const attemptRes = await request(harness.app)
      .post(`/api/v1/learning/courses/${courseId}/lessons/${quizLessonId}/assessment/attempts`)
      .set("Authorization", `Bearer ${learner.token}`)
      .send({
        durationSeconds: 92,
        answers: [
          { questionId: qs[0]!.questionId, selectedOptionIndices: [0, 1] },
          { questionId: qs[1]!.questionId, selectedOptionIndex: 0 },
          { questionId: qs[2]!.questionId, shortAnswerText: "  TSC  " },
        ],
      });
    expect(attemptRes.status).toBe(201);
    expect(attemptRes.body.data.attempt.scorePercent).toBe(67);
    expect(attemptRes.body.data.attempt.passed).toBe(true);
    expect(attemptRes.body.data.attempt.durationSeconds).toBe(92);

    // Attempt 2: 100% pass (satisfies default 70% course certificate rule) -> 2 entries in attemptHistory
    const attempt2Res = await request(harness.app)
      .post(`/api/v1/learning/courses/${courseId}/lessons/${quizLessonId}/assessment/attempts`)
      .set("Authorization", `Bearer ${learner.token}`)
      .send({
        durationSeconds: 54,
        answers: [
          { questionId: qs[0]!.questionId, selectedOptionIndices: [0, 2] },
          { questionId: qs[1]!.questionId, selectedOptionIndex: 0 },
          { questionId: qs[2]!.questionId, shortAnswerText: "TypeScript compiler" },
        ],
      });
    expect(attempt2Res.status).toBe(201);
    expect(attempt2Res.body.data.attempt.scorePercent).toBe(100);

    const quizAfter = await request(harness.app)
      .get(`/api/v1/learning/courses/${courseId}/lessons/${quizLessonId}/assessment`)
      .set("Authorization", `Bearer ${learner.token}`);
    expect(quizAfter.body.data.assessment.attemptHistory).toHaveLength(2);
    expect(quizAfter.body.data.assessment.attemptHistory[0].attemptNumber).toBe(2);
    expect(quizAfter.body.data.assessment.attemptHistory[0].durationSeconds).toBe(54);
    expect(quizAfter.body.data.assessment.attemptHistory[1].durationSeconds).toBe(92);

    // 4. Learner dashboard shows real pending assignment before submission
    const dashBefore = await request(harness.app)
      .get("/api/v1/learning/dashboard")
      .set("Authorization", `Bearer ${learner.token}`);
    expect(dashBefore.status).toBe(200);
    expect(dashBefore.body.data.pendingAssignments).toHaveLength(1);
    expect(dashBefore.body.data.pendingAssignments[0].status).toBe("pending");

    // 5. Reject spoofed non-PDF attachment, then accept valid %PDF- attachment
    const badFileRes = await request(harness.app)
      .post(`/api/v1/learning/courses/${courseId}/lessons/${assignLessonId}/assignment/submit`)
      .set("Authorization", `Bearer ${learner.token}`)
      .field("textResponse", "Architecture plan")
      .attach("file", Buffer.from("NOT_A_REAL_PDF_FILE_CONTENT"), {
        filename: "architecture.pdf",
        contentType: "application/pdf",
      });
    expect(badFileRes.status).toBe(400);
    expect(badFileRes.body.error.code).toBe("INVALID_FILE_TYPE");

    const pdfBytes = Buffer.from("%PDF-1.4\n%SkillSphere M2.4 QA Architecture\n%%EOF");
    const submitAssignRes = await request(harness.app)
      .post(`/api/v1/learning/courses/${courseId}/lessons/${assignLessonId}/assignment/submit`)
      .set("Authorization", `Bearer ${learner.token}`)
      .field("textResponse", "Clean modular microservice boundaries with RBAC.")
      .attach("file", pdfBytes, {
        filename: "architecture-spec.pdf",
        contentType: "application/pdf",
      });
    expect(submitAssignRes.status).toBe(201);
    const submissionId = submitAssignRes.body.data.submission.id as string;
    expect(submitAssignRes.body.data.submission.hasAttachment).toBe(true);
    expect(submitAssignRes.body.data.submission.status).toBe("submitted");

    // Bystander IDOR check on assignment submission & attachment
    const bystanderAttach = await request(harness.app)
      .get(
        `/api/v1/learning/courses/${courseId}/lessons/${assignLessonId}/assignment/submission/attachment`,
      )
      .set("Authorization", `Bearer ${bystander.token}`);
    expect(bystanderAttach.status).toBe(403);

    const ownAttach = await request(harness.app)
      .get(
        `/api/v1/learning/courses/${courseId}/lessons/${assignLessonId}/assignment/submission/attachment`,
      )
      .set("Authorization", `Bearer ${learner.token}`);
    expect(ownAttach.status).toBe(200);

    // Non-owner teacher IDOR check
    const idorSubmissions = await request(harness.app)
      .get(`/api/v1/teacher/courses/${courseId}/assignments/submissions`)
      .set("Authorization", `Bearer ${otherTeacher.token}`);
    expect(idorSubmissions.status).toBe(403);

    // 6. Owner teacher lists submissions, grades, and awards certificate upon completion
    const listSubs = await request(harness.app)
      .get(`/api/v1/teacher/courses/${courseId}/assignments/submissions`)
      .set("Authorization", `Bearer ${teacher.token}`);
    expect(listSubs.status).toBe(200);
    expect(listSubs.body.data.submissions).toHaveLength(1);
    expect(listSubs.body.data.submissions[0].studentName).toBe("Zain Student");

    const gradeRes = await request(harness.app)
      .patch(`/api/v1/teacher/courses/${courseId}/assignments/submissions/${submissionId}/grade`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        status: "graded",
        score: 94,
        feedback: "Clear API contracts and strong isolation boundaries.",
      });
    expect(gradeRes.status).toBe(200);
    expect(gradeRes.body.data.submission.status).toBe("graded");
    expect(gradeRes.body.data.submission.score).toBe(94);

    // Course should now be 100% completed with certificate issued
    const myCerts = await request(harness.app)
      .get("/api/v1/certificates/me")
      .set("Authorization", `Bearer ${learner.token}`);
    expect(myCerts.status).toBe(200);
    expect(myCerts.body.data.certificates).toHaveLength(1);
  });
});
