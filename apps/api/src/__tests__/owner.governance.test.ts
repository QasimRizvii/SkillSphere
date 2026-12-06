import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { SandboxPaymentGatewayProvider } from "../integrations/payments/paymentGatewayProvider.js";
import { DeterministicAiServiceClient } from "../modules/ai/ai.client.js";
import { InMemoryAiRepository } from "../modules/ai/ai.repository.js";
import type {
  AuthNotificationSender,
  AuthTokenDispatchPayload,
} from "../modules/auth/auth.mailer.js";
import { InMemoryAuthRepository } from "../modules/auth/auth.repository.js";
import { InMemoryBillingRepository } from "../modules/billing/billing.repository.js";
import { InMemoryCommunityRepository } from "../modules/community/community.repository.js";
import { InMemoryCourseRepository } from "../modules/courses/course.repository.js";
import { InMemoryLearningRepository } from "../modules/learning/learning.repository.js";
import { InMemoryTeacherRepository } from "../modules/teachers/teacher.repository.js";
import { InMemoryDocumentStorage } from "../utils/documentStorage.js";
import { generateTotpCode } from "../utils/totp.js";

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
  const billingRepository = new InMemoryBillingRepository(authRepository, courseRepository);
  const paymentGateway = new SandboxPaymentGatewayProvider();

  const app = createApp({
    authRepository,
    teacherRepository,
    courseRepository,
    learningRepository,
    aiRepository,
    aiClient: new DeterministicAiServiceClient(),
    communityRepository,
    billingRepository,
    paymentGateway,
    documentStorage: new InMemoryDocumentStorage(),
    courseMediaStorage: new InMemoryDocumentStorage(),
    authNotifier: new QuietNotifier(),
  });

  return {
    app,
    authRepository,
    courseRepository,
    learningRepository,
    communityRepository,
    billingRepository,
  };
}

async function createAccount(
  harness: ReturnType<typeof setupHarness>,
  opts: {
    fullName: string;
    email: string;
    adminRole?: "none" | "admin" | "owner";
    teacher?: boolean;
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
  if (opts.adminRole) user.adminRole = opts.adminRole;
  if (opts.teacher) {
    user.capabilities.teacher = true;
    user.teacherStatus = "approved";
  }

  const login = await request(harness.app).post("/api/v1/auth/login").send({
    email: opts.email,
    password,
  });
  return { userId, token: login.body.data.accessToken as string, password };
}

describe("M9-M10 Owner Control Center, RBAC, MFA, Mandatory Progress, PDF Certificates, CMS & Security", () => {
  it("enforces RBAC (OWNER vs ADMIN vs USER), TOTP MFA login flow, and immutable audit logs", async () => {
    const harness = setupHarness();
    const owner = await createAccount(harness, {
      fullName: "Platform Founder",
      email: "founder@skillsphere.test",
      adminRole: "owner",
    });
    const admin = await createAccount(harness, {
      fullName: "Ops Admin",
      email: "ops@skillsphere.test",
      adminRole: "admin",
    });
    const student = await createAccount(harness, {
      fullName: "Student One",
      email: "student@skillsphere.test",
    });

    // Student rejected from /owner/overview and /admin/courses with 403 + logged in audit logs
    const studentOwnerTry = await request(harness.app)
      .get("/api/v1/owner/overview")
      .set("Authorization", `Bearer ${student.token}`);
    expect(studentOwnerTry.status).toBe(403);

    // Regular Admin cannot access OWNER-only endpoints (settings, cms/publish, audit-logs)
    const adminSettingsTry = await request(harness.app)
      .get("/api/v1/owner/settings")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminSettingsTry.status).toBe(403);
    expect(adminSettingsTry.body.error.code).toBe("OWNER_REQUIRED");

    const adminPublishCmsTry = await request(harness.app)
      .post("/api/v1/owner/cms/publish")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminPublishCmsTry.status).toBe(403);

    // Owner enables TOTP MFA
    const setupRes = await request(harness.app)
      .post("/api/v1/auth/mfa/setup")
      .set("Authorization", `Bearer ${owner.token}`);
    expect(setupRes.status).toBe(200);
    const secret = setupRes.body.data.secret as string;
    const validTotp = generateTotpCode(secret);

    const enableRes = await request(harness.app)
      .post("/api/v1/auth/mfa/enable")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ code: validTotp });
    expect(enableRes.status).toBe(200);
    expect(enableRes.body.data.user.mfaEnabled).toBe(true);

    // Login without TOTP returns MFA challenge (no token)
    const challengeRes = await request(harness.app).post("/api/v1/auth/login").send({
      email: "founder@skillsphere.test",
      password: owner.password,
    });
    expect(challengeRes.status).toBe(200);
    expect(challengeRes.body.data.mfaRequired).toBe(true);
    expect(challengeRes.body.data.accessToken).toBeUndefined();

    // Login with invalid TOTP fails 401
    const badTotpRes = await request(harness.app).post("/api/v1/auth/login").send({
      email: "founder@skillsphere.test",
      password: owner.password,
      totpCode: "000000",
    });
    expect(badTotpRes.status).toBe(401);

    // Login with valid TOTP succeeds + logs owner.login
    const goodTotpRes = await request(harness.app)
      .post("/api/v1/auth/login")
      .send({
        email: "founder@skillsphere.test",
        password: owner.password,
        totpCode: generateTotpCode(secret),
      });
    expect(goodTotpRes.status).toBe(200);
    expect(goodTotpRes.body.data.accessToken).toBeTruthy();

    // Owner reads audit logs showing unauthorized attempt, MFA failure, and owner.login
    const auditRes = await request(harness.app)
      .get("/api/v1/owner/audit-logs")
      .set("Authorization", `Bearer ${goodTotpRes.body.data.accessToken}`);
    expect(auditRes.status).toBe(200);
    const actions = (auditRes.body.data.items as Array<{ action: string }>).map((l) => l.action);
    expect(actions).toContain("security.unauthorized_admin_attempt");
    expect(actions).toContain("security.unauthorized_owner_attempt");
    expect(actions).toContain("auth.mfa_failed");
    expect(actions).toContain("owner.login");
  });

  it("supports Owner direct course publishing, media upload, mandatory completion rules, PDF download, and certificate revocation", async () => {
    const harness = setupHarness();
    const owner = await createAccount(harness, {
      fullName: "Platform Founder",
      email: "owner2@skillsphere.test",
      adminRole: "owner",
    });
    const student = await createAccount(harness, {
      fullName: "Nadia Learner",
      email: "nadia@skillsphere.test",
    });

    const cat = await harness.courseRepository.createCategory({
      name: "Cloud Systems",
      slug: "cloud-systems",
      description: "Distributed cloud infrastructure.",
      icon: "Cloud",
      isActive: true,
      displayOrder: 0,
    });

    // Owner creates course directly with 80% minimum quiz passing rule
    const createCourse = await request(harness.app)
      .post("/api/v1/owner/courses")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({
        title: "Production Kubernetes Operations",
        subtitle: "Deploy resilient workloads with strict health checks and autoscaling.",
        description: "Hands-on production Kubernetes engineering course for backend teams.",
        categoryId: cat.id,
        level: "intermediate",
        language: "English",
        pricing: { isFree: true, amount: 0, currency: "INR" },
        certificateSettings: {
          requireAllMandatoryLessons: true,
          requireAllQuizzesPassed: true,
          minimumQuizPassingPercent: 80,
          requireFinalAssessment: false,
          finalAssessmentLessonId: null,
        },
        learningOutcomes: ["Configure readiness probes"],
        prerequisites: ["Linux basics"],
        tags: ["Kubernetes"],
      });
    expect(createCourse.status).toBe(201);
    const courseId = createCourse.body.data.course.id as string;

    // Add 3 lessons: 1 mandatory video, 1 optional reading, 1 mandatory quiz
    const currRes = await request(harness.app)
      .put(`/api/v1/owner/courses/${courseId}/curriculum`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({
        sections: [
          {
            title: "Module 1: Core Cluster",
            description: "Foundations",
            order: 0,
            lessons: [
              {
                title: "Cluster Control Plane",
                description: "Control plane architecture",
                type: "video",
                durationMinutes: 12,
                isFreePreview: true,
                isMandatory: true,
                order: 0,
              },
              {
                title: "Optional Reading Appendix",
                description: "Extra links",
                type: "article",
                durationMinutes: 5,
                isFreePreview: false,
                isMandatory: false,
                order: 1,
              },
              {
                title: "Module 1 Quiz",
                description: "Cluster assessment",
                type: "quiz",
                durationMinutes: 10,
                isFreePreview: false,
                isMandatory: true,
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
    const videoId = lessons[0]!.lessonId;
    const quizId = lessons[2]!.lessonId;

    // Owner uploads magic-byte verified PDF material to videoId
    const pdfBytes = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n");
    const uploadRes = await request(harness.app)
      .post(`/api/v1/owner/courses/${courseId}/lessons/${videoId}/media`)
      .set("Authorization", `Bearer ${owner.token}`)
      .attach("media", pdfBytes, { filename: "slides.pdf", contentType: "application/pdf" });
    expect(uploadRes.status).toBe(200);
    expect(uploadRes.body.data.course.sections[0].lessons[0].mediaAssetKey).toBeTruthy();

    // Owner configures quiz (passingScorePercent: 50 in quiz, but course policy enforces 80%!)
    const quizCfg = await request(harness.app)
      .put(`/api/v1/owner/courses/${courseId}/lessons/${quizId}/assessment`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({
        title: "Cluster Check",
        description: "Verify cluster knowledge",
        passingScorePercent: 50,
        questions: [
          {
            prompt: "Which component stores cluster state?",
            options: ["etcd", "kube-proxy"],
            correctOptionIndex: 0,
          },
          {
            prompt: "Which tool schedules pods?",
            options: ["kube-scheduler", "coredns"],
            correctOptionIndex: 0,
          },
        ],
      });
    expect(quizCfg.status).toBe(200);

    const quizQuestions = quizCfg.body.data.assessment.questions as Array<{ questionId: string }>;
    const q1Id = quizQuestions[0]!.questionId;
    const q2Id = quizQuestions[1]!.questionId;

    // Owner publishes immediately (without teacher review step)
    const pubRes = await request(harness.app)
      .post(`/api/v1/owner/courses/${courseId}/publish`)
      .set("Authorization", `Bearer ${owner.token}`);
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.data.course.status).toBe("published");

    // Student enrolls, streams media via Range request, completes mandatory video (50% = 1/2 required, optional skipped!)
    const enrollRes = await request(harness.app)
      .post(`/api/v1/courses/${courseId}/enroll`)
      .set("Authorization", `Bearer ${student.token}`)
      .send({});
    expect(enrollRes.status).toBe(201);
    expect(enrollRes.body.data.enrollment.requiredLessonsCount).toBe(2);

    const mediaRangeRes = await request(harness.app)
      .get(`/api/v1/learning/courses/${courseId}/lessons/${videoId}/media`)
      .set("Authorization", `Bearer ${student.token}`)
      .set("Range", "bytes=0-15");
    expect(mediaRangeRes.status).toBe(206);

    const progRes = await request(harness.app)
      .patch(`/api/v1/learning/courses/${courseId}/lessons/${videoId}/progress`)
      .set("Authorization", `Bearer ${student.token}`)
      .send({ markCompleted: true });
    expect(progRes.status).toBe(200);
    expect(progRes.body.data.enrollment.progressPercent).toBe(50);
    expect(progRes.body.data.enrollment.remainingRequiredLessonsCount).toBe(1);
    expect(progRes.body.data.certificateIssued).toBeNull();

    // Failing 50% (1/2 right) does NOT unlock certificate because course enforces 80% minimum!
    const failQuiz = await request(harness.app)
      .post(`/api/v1/learning/courses/${courseId}/lessons/${quizId}/assessment/attempts`)
      .set("Authorization", `Bearer ${student.token}`)
      .send({
        answers: [
          { questionId: q1Id, selectedOptionIndex: 0 },
          { questionId: q2Id, selectedOptionIndex: 1 },
        ],
      });
    expect(failQuiz.status).toBe(201);
    expect(failQuiz.body.data.attempt.certificateIssued).toBeNull();
    expect(failQuiz.body.data.attempt.enrollment.certificateEligible).toBe(false);

    // Passing 100% unlocks certificate (optional reading never required!)
    const passQuiz = await request(harness.app)
      .post(`/api/v1/learning/courses/${courseId}/lessons/${quizId}/assessment/attempts`)
      .set("Authorization", `Bearer ${student.token}`)
      .send({
        answers: [
          { questionId: q1Id, selectedOptionIndex: 0 },
          { questionId: q2Id, selectedOptionIndex: 0 },
        ],
      });
    expect(passQuiz.status).toBe(201);
    expect(passQuiz.body.data.attempt.enrollment.progressPercent).toBe(100);
    expect(passQuiz.body.data.attempt.enrollment.certificateEligible).toBe(true);
    const certNumber = passQuiz.body.data.attempt.certificateIssued.certificateNumber as string;

    // Fresh login preserves 100% progress & certificate
    const freshLogin = await request(harness.app).post("/api/v1/auth/login").send({
      email: "nadia@skillsphere.test",
      password: student.password,
    });
    const playerAfterRelogin = await request(harness.app)
      .get(`/api/v1/learning/courses/${courseId}`)
      .set("Authorization", `Bearer ${freshLogin.body.data.accessToken}`);
    expect(playerAfterRelogin.status).toBe(200);
    expect(playerAfterRelogin.body.data.enrollment.progressPercent).toBe(100);

    // Download valid PDF certificate
    const pdfDownload = await request(harness.app).get(`/api/v1/certificates/${certNumber}/pdf`);
    expect(pdfDownload.status).toBe(200);
    expect(pdfDownload.headers["content-type"]).toContain("application/pdf");
    expect(pdfDownload.body.subarray(0, 8).toString("utf8")).toContain("%PDF-1.4");

    // Deleting course with active enrollments is blocked 409; archiving succeeds
    const deleteBlocked = await request(harness.app)
      .delete(`/api/v1/owner/courses/${courseId}`)
      .set("Authorization", `Bearer ${owner.token}`);
    expect(deleteBlocked.status).toBe(409);

    // Owner revokes certificate -> verification returns isValid: false -> PDF blocked 403
    const revokeCert = await request(harness.app)
      .patch(`/api/v1/owner/certificates/${certNumber}`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ isValid: false, reason: "Test audit revocation" });
    expect(revokeCert.status).toBe(200);
    expect(revokeCert.body.data.certificate.isValid).toBe(false);

    const verifyAfterRevoke = await request(harness.app).get(
      `/api/v1/certificates/verify/${certNumber}`,
    );
    expect(verifyAfterRevoke.status).toBe(200);
    expect(verifyAfterRevoke.body.data.certificate.isValid).toBe(false);

    const pdfBlocked = await request(harness.app).get(`/api/v1/certificates/${certNumber}/pdf`);
    expect(pdfBlocked.status).toBe(403);
  });

  it("enforces user suspension session revocation, CMS draft/XSS/publish, contact persistence, and maintenance mode", async () => {
    const harness = setupHarness();
    const owner = await createAccount(harness, {
      fullName: "Platform Founder",
      email: "owner3@skillsphere.test",
      adminRole: "owner",
    });
    const user = await createAccount(harness, {
      fullName: "Suspect User",
      email: "suspect@skillsphere.test",
    });

    // Public contact submission persists to Owner inbox + notifies Owner
    const contactRes = await request(harness.app).post("/api/v1/contact").send({
      fullName: "Campus Partner",
      email: "campus@university.edu",
      category: "institution",
      message: "Requesting onboarding call for 200 engineering students.",
    });
    expect(contactRes.status).toBe(201);

    const inboxRes = await request(harness.app)
      .get("/api/v1/owner/contact-submissions")
      .set("Authorization", `Bearer ${owner.token}`);
    expect(inboxRes.status).toBe(200);
    expect(inboxRes.body.data.submissions).toHaveLength(1);

    // CMS Draft saves XSS-sanitized copy without changing published config until published
    const draftRes = await request(harness.app)
      .put("/api/v1/owner/cms/draft")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({
        heroEyebrow: "Trusted Platform",
        heroTitle: "Build Real Skills<script>alert(1)</script>",
        heroSubtitle: "Verified courses and live engineering workshops for global teams.",
        heroPrimaryCtaLabel: "Browse Catalog",
        heroSecondaryCtaLabel: "Teach With Us",
        noticeBannerEnabled: true,
        noticeBannerText: "Spring cohort enrollment is open!",
        pricingNote: "Free starter access available.",
        footerTagline: "SkillSphere Global EdTech Platform.",
        faqItems: [],
      });
    expect(draftRes.status).toBe(200);
    expect(draftRes.body.data.cms.draft.heroTitle).toBe("Build Real Skills");
    expect(draftRes.body.data.cms.published.noticeBannerEnabled).toBe(false);

    const pubCms = await request(harness.app)
      .post("/api/v1/owner/cms/publish")
      .set("Authorization", `Bearer ${owner.token}`);
    expect(pubCms.status).toBe(200);

    const publicCfg = await request(harness.app).get("/api/v1/platform/config");
    expect(publicCfg.status).toBe(200);
    expect(publicCfg.body.data.cms.heroTitle).toBe("Build Real Skills");
    expect(publicCfg.body.data.cms.noticeBannerEnabled).toBe(true);

    // Suspending user revokes active sessions immediately and blocks auth
    const suspendRes = await request(harness.app)
      .patch(`/api/v1/owner/users/${user.userId}/status`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ status: "suspended", reason: "Policy breach" });
    expect(suspendRes.status).toBe(200);

    const blockedMe = await request(harness.app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${user.token}`);
    expect(blockedMe.status).toBe(401);

    // Maintenance mode blocks public course catalog (503) while Owner Overview stays 200
    await request(harness.app)
      .patch("/api/v1/owner/settings")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({
        siteName: "SkillSphere",
        tagline: "Learn • Practice • Grow",
        supportEmail: "support@skillsphere.test",
        maintenanceMode: true,
        maintenanceMessage: "Upgrading databases now.",
        allowRegistration: false,
        allowTeacherApplications: false,
        freeDailyAiLimit: 10,
        proDailyAiLimit: 60,
      });

    const maintCatalog = await request(harness.app).get("/api/v1/courses");
    expect(maintCatalog.status).toBe(503);
    expect(maintCatalog.body.error.code).toBe("MAINTENANCE_MODE");

    const ownerStillWorks = await request(harness.app)
      .get("/api/v1/owner/overview")
      .set("Authorization", `Bearer ${owner.token}`);
    expect(ownerStillWorks.status).toBe(200);

    const regDisabled = await request(harness.app).post("/api/v1/auth/register").send({
      fullName: "Late User",
      email: "late@skillsphere.test",
      password: "StrongPassword123!",
    });
    expect(regDisabled.status).toBe(403);
    expect(regDisabled.body.error.code).toBe("REGISTRATION_DISABLED");

    // Public /contact remains reachable even while maintenanceMode is active
    const contactDuringMaint = await request(harness.app).post("/api/v1/contact").send({
      fullName: "Maint Contact",
      email: "helpme@skillsphere.test",
      category: "general",
      message: "Checking if support remains reachable during maintenance.",
    });
    expect(contactDuringMaint.status).toBe(201);
  });

  it("supports session/enrollment governance, course restore, notifications broadcast, and admin RBAC isolation", async () => {
    const harness = setupHarness();
    const owner = await createAccount(harness, {
      fullName: "Platform Owner",
      email: "owner@skillsphere.test",
      adminRole: "owner",
    });
    const admin = await createAccount(harness, {
      fullName: "Secondary Admin",
      email: "secadmin@skillsphere.test",
      adminRole: "admin",
    });
    const learner = await createAccount(harness, {
      fullName: "Gov Student",
      email: "govstudent@skillsphere.test",
      adminRole: "none",
    });

    // Owner broadcasts platform notification to students; regular admin is blocked (403)
    const adminBroadcast = await request(harness.app)
      .post("/api/v1/owner/notifications/broadcast")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({
        target: "students",
        title: "Blocked",
        body: "Regular admin cannot broadcast owner notices.",
      });
    expect(adminBroadcast.status).toBe(403);

    const ownerBroadcast = await request(harness.app)
      .post("/api/v1/owner/notifications/broadcast")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({
        target: "students",
        title: "Welcome Cohort",
        body: "New live classes and study paths are now open.",
        link: "/courses",
      });
    expect(ownerBroadcast.status).toBe(201);
    expect(ownerBroadcast.body.data.broadcast.recipientsCount).toBeGreaterThanOrEqual(1);

    const recentBroadcasts = await request(harness.app)
      .get("/api/v1/owner/notifications/recent")
      .set("Authorization", `Bearer ${owner.token}`);
    expect(recentBroadcasts.status).toBe(200);
    expect(recentBroadcasts.body.data.broadcasts.length).toBeGreaterThanOrEqual(1);

    // Owner inspects learner sessions and revokes individual + all active sessions immediately
    const detailRes = await request(harness.app)
      .get(`/api/v1/owner/users/${learner.userId}`)
      .set("Authorization", `Bearer ${owner.token}`);
    expect(detailRes.status).toBe(200);
    const beforeCount = detailRes.body.data.sessions.length as number;
    expect(beforeCount).toBeGreaterThanOrEqual(1);
    const sid = detailRes.body.data.sessions[0].id as string;

    const adminRevokeSession = await request(harness.app)
      .delete(`/api/v1/owner/users/${learner.userId}/sessions/${sid}`)
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminRevokeSession.status).toBe(403);

    const revokeRes = await request(harness.app)
      .delete(`/api/v1/owner/users/${learner.userId}/sessions/${sid}`)
      .set("Authorization", `Bearer ${owner.token}`);
    expect(revokeRes.status).toBe(200);
    expect(revokeRes.body.data.sessions).toHaveLength(beforeCount - 1);

    const logoutAllRes = await request(harness.app)
      .post(`/api/v1/owner/users/${learner.userId}/logout-all`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({});
    expect(logoutAllRes.status).toBe(200);
    expect(logoutAllRes.body.data.sessions).toHaveLength(0);

    const learnerAfterRevoke = await request(harness.app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${learner.token}`);
    expect(learnerAfterRevoke.status).toBe(401);

    // Owner archives and restores a course back to draft
    const cat = await harness.courseRepository.createCategory({
      name: "Governance Systems",
      slug: "governance-systems",
      description: "Platform governance",
      icon: "Shield",
      isActive: true,
      displayOrder: 0,
    });
    const courseRes = await request(harness.app)
      .post("/api/v1/owner/courses")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({
        title: "Cloud Governance Restore Course",
        subtitle: "Archive and restore lifecycle test",
        description: "Testing course archive and restore workflow cleanly.",
        categoryId: cat.id,
        level: "beginner",
        language: "English",
        pricing: { isFree: true, amount: 0, currency: "INR" },
        certificateSettings: {
          requireAllMandatoryLessons: true,
          requireAllQuizzesPassed: true,
          minimumQuizPassingPercent: 70,
          requireFinalAssessment: false,
          finalAssessmentLessonId: null,
        },
        learningOutcomes: ["Understand governance"],
        prerequisites: [],
        tags: ["Governance"],
      });
    expect(courseRes.status).toBe(201);
    const cid = courseRes.body.data.course.id as string;

    const archRes = await request(harness.app)
      .post(`/api/v1/owner/courses/${cid}/archive`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ notes: "Seasonal pause" });
    expect(archRes.status).toBe(200);
    expect(archRes.body.data.course.status).toBe("archived");

    const restoreRes = await request(harness.app)
      .post(`/api/v1/owner/courses/${cid}/restore`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ notes: "Re-opening edits" });
    expect(restoreRes.status).toBe(200);
    expect(restoreRes.body.data.course.status).toBe("draft");
  });
});
