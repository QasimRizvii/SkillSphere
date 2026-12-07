import type { AdminPermission, AdminRole } from "@skillsphere/shared-types";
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
    teacherRepository,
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
    adminRole?: AdminRole;
    adminPermissions?: AdminPermission[];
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
  if (opts.adminPermissions) user.adminPermissions = opts.adminPermissions;
  if (opts.teacher) {
    user.capabilities.teacher = true;
    user.teacherStatus = "approved";
    const profileId = `prof-${userId}`;
    const now = new Date();
    harness.teacherRepository.profiles.set(userId, {
      id: profileId,
      userId,
      displayName: opts.fullName,
      headline: "Senior Instructor",
      bio: "Experienced systems educator teaching real-world architectures.",
      expertiseAreas: ["Cloud", "Backend"],
      languages: ["English"],
      qualificationsSummary: "M.Tech Computer Science",
      isVerifiedEducator: true,
      customCommissionPercent: null,
      approvedAt: now,
      createdAt: now,
      updatedAt: now,
    });
  }

  const login = await request(harness.app).post("/api/v1/auth/login").send({
    email: opts.email,
    password,
  });
  return { userId, token: login.body.data.accessToken as string, password };
}

describe("Centralized Admin Portal, Granular RBAC, MFA, Feature Flags, Coupons, AI Quotas & Governance", () => {
  it("enforces granular RBAC permissions (super_admin vs scoped admin vs learner), TOTP MFA login flow, and audit logs", async () => {
    const harness = setupHarness();
    const superAdmin = await createAccount(harness, {
      fullName: "Primary Super Admin",
      email: "founder@skillsphere.test",
      adminRole: "super_admin",
    });
    const contentAdmin = await createAccount(harness, {
      fullName: "Course & Website Admin",
      email: "ops@skillsphere.test",
      adminRole: "admin",
      adminPermissions: ["analytics:read", "courses:manage", "website:manage"],
    });
    const student = await createAccount(harness, {
      fullName: "Student One",
      email: "student@skillsphere.test",
    });

    // Legacy /owner route is removed and student cannot access /admin/overview
    const legacyOwner = await request(harness.app)
      .get("/api/v1/owner/overview")
      .set("Authorization", `Bearer ${superAdmin.token}`);
    expect(legacyOwner.status).toBe(404);

    const studentAdminTry = await request(harness.app)
      .get("/api/v1/admin/overview")
      .set("Authorization", `Bearer ${student.token}`);
    expect(studentAdminTry.status).toBe(403);

    // Scoped admin can read overview & CMS draft, but is blocked (403) from settings & security audit logs
    const scopedOverview = await request(harness.app)
      .get("/api/v1/admin/overview?rangeDays=30")
      .set("Authorization", `Bearer ${contentAdmin.token}`);
    expect(scopedOverview.status).toBe(200);
    expect(scopedOverview.body.data.overview.charts.rangeDays).toBe(30);

    const scopedSettingsTry = await request(harness.app)
      .get("/api/v1/admin/settings")
      .set("Authorization", `Bearer ${contentAdmin.token}`);
    expect(scopedSettingsTry.status).toBe(403);
    expect(scopedSettingsTry.body.error.code).toBe("ADMIN_PERMISSION_REQUIRED");

    const scopedAuditTry = await request(harness.app)
      .get("/api/v1/admin/audit-logs")
      .set("Authorization", `Bearer ${contentAdmin.token}`);
    expect(scopedAuditTry.status).toBe(403);

    // Super Admin creates another scoped Admin account
    const createSubAdmin = await request(harness.app)
      .post("/api/v1/admin/admins")
      .set("Authorization", `Bearer ${superAdmin.token}`)
      .send({
        fullName: "Finance Specialist",
        email: "finance@skillsphere.test",
        password: "FinanceStrongPassword123!",
        adminRole: "admin",
        adminPermissions: ["analytics:read", "finance:manage", "marketing:manage"],
      });
    expect(createSubAdmin.status).toBe(201);
    expect(createSubAdmin.body.data.user.adminPermissions).toEqual([
      "analytics:read",
      "finance:manage",
      "marketing:manage",
    ]);

    // Super Admin cannot self-demote or remove the last active super_admin
    const selfDemote = await request(harness.app)
      .patch(`/api/v1/admin/users/${superAdmin.userId}/role`)
      .set("Authorization", `Bearer ${superAdmin.token}`)
      .send({ adminRole: "admin", adminPermissions: ["analytics:read"] });
    expect(selfDemote.status).toBe(400);

    // Super Admin enables TOTP MFA
    const setupRes = await request(harness.app)
      .post("/api/v1/auth/mfa/setup")
      .set("Authorization", `Bearer ${superAdmin.token}`);
    expect(setupRes.status).toBe(200);
    const secret = setupRes.body.data.secret as string;
    const validTotp = generateTotpCode(secret);

    const enableRes = await request(harness.app)
      .post("/api/v1/auth/mfa/enable")
      .set("Authorization", `Bearer ${superAdmin.token}`)
      .send({ code: validTotp });
    expect(enableRes.status).toBe(200);
    expect(enableRes.body.data.user.mfaEnabled).toBe(true);

    // Login without TOTP returns MFA challenge (no token)
    const challengeRes = await request(harness.app).post("/api/v1/auth/login").send({
      email: "founder@skillsphere.test",
      password: superAdmin.password,
    });
    expect(challengeRes.status).toBe(200);
    expect(challengeRes.body.data.mfaRequired).toBe(true);
    expect(challengeRes.body.data.accessToken).toBeUndefined();

    // Login with invalid TOTP fails 401
    const badTotpRes = await request(harness.app).post("/api/v1/auth/login").send({
      email: "founder@skillsphere.test",
      password: superAdmin.password,
      totpCode: "000000",
    });
    expect(badTotpRes.status).toBe(401);

    // Login with valid TOTP succeeds + logs admin.login
    const goodTotpRes = await request(harness.app)
      .post("/api/v1/auth/login")
      .send({
        email: "founder@skillsphere.test",
        password: superAdmin.password,
        totpCode: generateTotpCode(secret),
      });
    expect(goodTotpRes.status).toBe(200);
    expect(goodTotpRes.body.data.accessToken).toBeTruthy();

    // Audit logs capture unauthorized attempt, MFA failure, admin creation, and admin.login
    const auditRes = await request(harness.app)
      .get("/api/v1/admin/audit-logs")
      .set("Authorization", `Bearer ${goodTotpRes.body.data.accessToken}`);
    expect(auditRes.status).toBe(200);
    const actions = (auditRes.body.data.items as Array<{ action: string }>).map((l) => l.action);
    expect(actions).toContain("security.unauthorized_admin_attempt");
    expect(actions).toContain("auth.mfa_failed");
    expect(actions).toContain("admin.account_created");
    expect(actions).toContain("admin.login");
  });

  it("supports direct course publishing, discount, media upload, mandatory completion, PDF certificate, and revocation", async () => {
    const harness = setupHarness();
    const superAdmin = await createAccount(harness, {
      fullName: "Platform Admin",
      email: "admin2@skillsphere.test",
      adminRole: "super_admin",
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

    const createCourse = await request(harness.app)
      .post("/api/v1/admin/courses")
      .set("Authorization", `Bearer ${superAdmin.token}`)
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

    const currRes = await request(harness.app)
      .put(`/api/v1/admin/courses/${courseId}/curriculum`)
      .set("Authorization", `Bearer ${superAdmin.token}`)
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

    const pdfBytes = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n");
    const uploadRes = await request(harness.app)
      .post(`/api/v1/admin/courses/${courseId}/lessons/${videoId}/media`)
      .set("Authorization", `Bearer ${superAdmin.token}`)
      .attach("media", pdfBytes, { filename: "slides.pdf", contentType: "application/pdf" });
    expect(uploadRes.status).toBe(200);
    expect(uploadRes.body.data.course.sections[0].lessons[0].mediaAssetKey).toBeTruthy();

    const quizCfg = await request(harness.app)
      .put(`/api/v1/admin/courses/${courseId}/lessons/${quizId}/assessment`)
      .set("Authorization", `Bearer ${superAdmin.token}`)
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

    const pubRes = await request(harness.app)
      .post(`/api/v1/admin/courses/${courseId}/publish`)
      .set("Authorization", `Bearer ${superAdmin.token}`);
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.data.course.status).toBe("published");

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

    const freshLogin = await request(harness.app).post("/api/v1/auth/login").send({
      email: "nadia@skillsphere.test",
      password: student.password,
    });
    const playerAfterRelogin = await request(harness.app)
      .get(`/api/v1/learning/courses/${courseId}`)
      .set("Authorization", `Bearer ${freshLogin.body.data.accessToken}`);
    expect(playerAfterRelogin.status).toBe(200);
    expect(playerAfterRelogin.body.data.enrollment.progressPercent).toBe(100);

    const pdfDownload = await request(harness.app).get(`/api/v1/certificates/${certNumber}/pdf`);
    expect(pdfDownload.status).toBe(200);
    expect(pdfDownload.headers["content-type"]).toContain("application/pdf");

    const deleteBlocked = await request(harness.app)
      .delete(`/api/v1/admin/courses/${courseId}`)
      .set("Authorization", `Bearer ${superAdmin.token}`);
    expect(deleteBlocked.status).toBe(409);

    const revokeCert = await request(harness.app)
      .patch(`/api/v1/admin/certificates/${certNumber}/status`)
      .set("Authorization", `Bearer ${superAdmin.token}`)
      .send({ isValid: false, reason: "Test audit revocation" });
    expect(revokeCert.status).toBe(200);
    expect(revokeCert.body.data.certificate.isValid).toBe(false);

    const pdfBlocked = await request(harness.app).get(`/api/v1/certificates/${certNumber}/pdf`);
    expect(pdfBlocked.status).toBe(403);
  });

  it("supports feature flags, coupons with checkout discounts, marketing campaigns, custom teacher commissions, AI quotas & system health", async () => {
    const harness = setupHarness();
    const superAdmin = await createAccount(harness, {
      fullName: "Platform Super Admin",
      email: "super@skillsphere.test",
      adminRole: "super_admin",
    });
    const teacher = await createAccount(harness, {
      fullName: "Dr. Meera Teacher",
      email: "meera@skillsphere.test",
      teacher: true,
    });
    const student = await createAccount(harness, {
      fullName: "Rohan Student",
      email: "rohan@skillsphere.test",
    });

    // 1. Feature Flags: list + toggle
    const flagsRes = await request(harness.app)
      .get("/api/v1/admin/feature-flags")
      .set("Authorization", `Bearer ${superAdmin.token}`);
    expect(flagsRes.status).toBe(200);
    expect(flagsRes.body.data.flags.length).toBe(10);

    const toggleFlag = await request(harness.app)
      .patch("/api/v1/admin/feature-flags/multi_language")
      .set("Authorization", `Bearer ${superAdmin.token}`)
      .send({ enabled: false, rolloutPercent: 50, allowedRoles: ["student", "admin"] });
    expect(toggleFlag.status).toBe(200);
    expect(toggleFlag.body.data.flag.enabled).toBe(false);
    expect(toggleFlag.body.data.flag.rolloutPercent).toBe(50);

    // 2. Teacher Directory + Custom Revenue Commission (10% platform fee -> 90% to teacher)
    const dirRes = await request(harness.app)
      .get("/api/v1/admin/teachers")
      .set("Authorization", `Bearer ${superAdmin.token}`);
    expect(dirRes.status).toBe(200);
    expect(dirRes.body.data.teachers).toHaveLength(1);
    const profileId = dirRes.body.data.teachers[0].profileId as string;

    const commRes = await request(harness.app)
      .patch(`/api/v1/admin/teachers/${profileId}/commission`)
      .set("Authorization", `Bearer ${superAdmin.token}`)
      .send({ customCommissionPercent: 10 });
    expect(commRes.status).toBe(200);
    expect(commRes.body.data.teachers[0].effectiveCommissionPercent).toBe(10);

    // 3. Teacher creates paid course ₹1000 -> Admin applies 20% course discount -> ₹800 -> Coupon SAVE50 (fixed ₹100) -> ₹700!
    const cat = await harness.courseRepository.createCategory({
      name: "AI Engineering",
      slug: "ai-eng",
      description: "Production ML & AI",
      icon: "Brain",
      isActive: true,
      displayOrder: 0,
    });
    const paidCourse = await request(harness.app)
      .post("/api/v1/teacher/courses")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        title: "Production LLM Architecture",
        subtitle: "RAG, guardrails, and latency budgets in production.",
        description: "Build enterprise AI workflows with evaluation harnesses.",
        categoryId: cat.id,
        level: "advanced",
        language: "English",
        pricing: { isFree: false, amount: 1000, currency: "INR" },
      });
    expect(paidCourse.status).toBe(201);
    const courseId = paidCourse.body.data.course.id as string;

    await request(harness.app)
      .put(`/api/v1/teacher/courses/${courseId}/curriculum`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        sections: [
          {
            title: "Architecture",
            description: "Overview",
            order: 0,
            lessons: [
              {
                title: "Vector Retrieval",
                description: "RAG indexing",
                type: "video",
                durationMinutes: 20,
                isFreePreview: false,
                isMandatory: true,
                order: 0,
              },
            ],
          },
        ],
      });
    await request(harness.app)
      .patch(`/api/v1/admin/courses/${courseId}/discount`)
      .set("Authorization", `Bearer ${superAdmin.token}`)
      .send({ discountPercent: 20 });
    await request(harness.app)
      .post(`/api/v1/admin/courses/${courseId}/publish`)
      .set("Authorization", `Bearer ${superAdmin.token}`);

    // Create Coupon + Marketing Campaign
    const couponRes = await request(harness.app)
      .post("/api/v1/admin/coupons")
      .set("Authorization", `Bearer ${superAdmin.token}`)
      .send({
        code: "LAUNCH100",
        description: "Launch promotional INR 100 discount",
        discountType: "fixed",
        discountValue: 100,
        currency: "INR",
        applicableTo: "course",
        minOrderAmount: 200,
        isActive: true,
      });
    expect(couponRes.status).toBe(201);

    const campRes = await request(harness.app)
      .post("/api/v1/admin/marketing/campaigns")
      .set("Authorization", `Bearer ${superAdmin.token}`)
      .send({
        name: "Spring Launch Promo",
        channel: "banner",
        status: "active",
        headline: "Save INR 100 with code LAUNCH100",
        body: "Use LAUNCH100 at checkout on any paid AI engineering course.",
        ctaLabel: "Browse Courses",
        ctaLink: "/courses",
        couponCode: "LAUNCH100",
        targetAudience: "students",
      });
    expect(campRes.status).toBe(201);

    // Checkout order computes discounted price (800) - coupon (100) = 700 and 10% platform fee (70) -> teacher net 630!
    const checkout = await request(harness.app)
      .post("/api/v1/payments/checkout")
      .set("Authorization", `Bearer ${student.token}`)
      .send({ itemType: "course", courseId, currency: "INR", couponCode: "LAUNCH100" });
    expect(checkout.status).toBe(201);
    expect(checkout.body.data.payment.grossAmount).toBe(700);
    expect(checkout.body.data.payment.discountAmount).toBe(100);
    expect(checkout.body.data.payment.couponCode).toBe("LAUNCH100");
    expect(checkout.body.data.payment.platformFeeAmount).toBe(70);
    expect(checkout.body.data.payment.teacherNetAmount).toBe(630);

    // 4. Per-User AI Quota override + AI Overview + System Health
    const quotaPatch = await request(harness.app)
      .patch(`/api/v1/admin/users/${student.userId}/ai-quota`)
      .set("Authorization", `Bearer ${superAdmin.token}`)
      .send({ customDailyAiLimit: 75 });
    expect(quotaPatch.status).toBe(200);
    expect(quotaPatch.body.data.user.customDailyAiLimit).toBe(75);

    const studentQuota = await request(harness.app)
      .get("/api/v1/ai/quota")
      .set("Authorization", `Bearer ${student.token}`);
    expect(studentQuota.status).toBe(200);
    expect(studentQuota.body.data.quota.dailyRequestLimit).toBe(75);

    const aiOverviewRes = await request(harness.app)
      .get("/api/v1/admin/ai/overview")
      .set("Authorization", `Bearer ${superAdmin.token}`);
    expect(aiOverviewRes.status).toBe(200);
    expect(aiOverviewRes.body.data.aiOverview.dailySeries.length).toBe(14);

    const sysHealth = await request(harness.app)
      .get("/api/v1/admin/system/health")
      .set("Authorization", `Bearer ${superAdmin.token}`);
    expect(sysHealth.status).toBe(200);
    expect(sysHealth.body.data.system.status).toBe("healthy");
  });

  it("enforces suspension session revocation, CMS draft/SEO/XSS/publish, contact persistence, maintenance mode, and broadcasts", async () => {
    const harness = setupHarness();
    const superAdmin = await createAccount(harness, {
      fullName: "Platform Super Admin",
      email: "admin3@skillsphere.test",
      adminRole: "super_admin",
    });
    const scopedAdmin = await createAccount(harness, {
      fullName: "Limited Admin",
      email: "limited@skillsphere.test",
      adminRole: "admin",
      adminPermissions: ["analytics:read"],
    });
    const user = await createAccount(harness, {
      fullName: "Suspect User",
      email: "suspect@skillsphere.test",
    });

    const contactRes = await request(harness.app).post("/api/v1/contact").send({
      fullName: "Campus Partner",
      email: "campus@university.edu",
      category: "institution",
      message: "Requesting onboarding call for 200 engineering students.",
    });
    expect(contactRes.status).toBe(201);

    const inboxRes = await request(harness.app)
      .get("/api/v1/admin/contact-submissions")
      .set("Authorization", `Bearer ${superAdmin.token}`);
    expect(inboxRes.status).toBe(200);
    expect(inboxRes.body.data.submissions).toHaveLength(1);

    const draftRes = await request(harness.app)
      .put("/api/v1/admin/cms")
      .set("Authorization", `Bearer ${superAdmin.token}`)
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
        seoTitle: "SkillSphere AI — Global Platform",
        seoDescription: "Learn verified technical skills with guided AI study help.",
      });
    expect(draftRes.status).toBe(200);
    expect(draftRes.body.data.cms.draft.heroTitle).toBe("Build Real Skills");
    expect(draftRes.body.data.cms.published.noticeBannerEnabled).toBe(false);

    const pubCms = await request(harness.app)
      .post("/api/v1/admin/cms/publish")
      .set("Authorization", `Bearer ${superAdmin.token}`);
    expect(pubCms.status).toBe(200);

    const publicCfg = await request(harness.app).get("/api/v1/platform/config");
    expect(publicCfg.status).toBe(200);
    expect(publicCfg.body.data.cms.heroTitle).toBe("Build Real Skills");
    expect(publicCfg.body.data.cms.seoTitle).toBe("SkillSphere AI — Global Platform");

    // Limited admin without marketing:manage cannot broadcast notifications
    const deniedBroadcast = await request(harness.app)
      .post("/api/v1/admin/notifications")
      .set("Authorization", `Bearer ${scopedAdmin.token}`)
      .send({
        target: "students",
        title: "Notice",
        body: "Limited admin cannot broadcast.",
      });
    expect(deniedBroadcast.status).toBe(403);

    const okBroadcast = await request(harness.app)
      .post("/api/v1/admin/notifications")
      .set("Authorization", `Bearer ${superAdmin.token}`)
      .send({
        target: "students",
        title: "Important Schedule Update",
        body: "New live classes are open this weekend.",
        link: "/live-classes",
      });
    expect(okBroadcast.status).toBe(201);
    expect(okBroadcast.body.data.notification.recipientsCount).toBeGreaterThanOrEqual(1);

    // Suspending user revokes active sessions immediately
    const suspendRes = await request(harness.app)
      .patch(`/api/v1/admin/users/${user.userId}/status`)
      .set("Authorization", `Bearer ${superAdmin.token}`)
      .send({ status: "suspended", reason: "Policy breach" });
    expect(suspendRes.status).toBe(200);

    const blockedMe = await request(harness.app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${user.token}`);
    expect(blockedMe.status).toBe(401);

    // Maintenance mode blocks public course catalog (503) while Admin Overview stays 200
    await request(harness.app)
      .patch("/api/v1/admin/settings")
      .set("Authorization", `Bearer ${superAdmin.token}`)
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

    const maintBlock = await request(harness.app).get("/api/v1/courses");
    expect(maintBlock.status).toBe(503);
    expect(maintBlock.body.error.code).toBe("MAINTENANCE_MODE");

    const adminStillWorks = await request(harness.app)
      .get("/api/v1/admin/overview")
      .set("Authorization", `Bearer ${superAdmin.token}`);
    expect(adminStillWorks.status).toBe(200);
  });
});
