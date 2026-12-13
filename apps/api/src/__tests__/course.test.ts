import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import type {
  AuthNotificationSender,
  AuthTokenDispatchPayload,
} from "../modules/auth/auth.mailer.js";
import { InMemoryAuthRepository } from "../modules/auth/auth.repository.js";
import { InMemoryCourseRepository } from "../modules/courses/course.repository.js";
import { InMemoryTeacherRepository } from "../modules/teachers/teacher.repository.js";
import { InMemoryDocumentStorage } from "../utils/documentStorage.js";

class QuietCapturingNotifier implements AuthNotificationSender {
  public verifications: AuthTokenDispatchPayload[] = [];
  public async sendEmailVerification(payload: AuthTokenDispatchPayload): Promise<void> {
    this.verifications.push(payload);
  }
  public async sendPasswordReset(_payload: AuthTokenDispatchPayload): Promise<void> {}
}

const VALID_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

function setupHarness() {
  const authRepository = new InMemoryAuthRepository();
  const teacherRepository = new InMemoryTeacherRepository(authRepository);
  const courseRepository = new InMemoryCourseRepository(authRepository, teacherRepository);
  const documentStorage = new InMemoryDocumentStorage();
  const courseMediaStorage = new InMemoryDocumentStorage();
  const notifier = new QuietCapturingNotifier();

  const app = createApp({
    authRepository,
    teacherRepository,
    courseRepository,
    documentStorage,
    courseMediaStorage,
    authNotifier: notifier,
  });

  return { app, authRepository, teacherRepository, courseRepository, notifier };
}

async function createAccount(
  harness: ReturnType<typeof setupHarness>,
  opts: {
    fullName: string;
    email: string;
    isTeacher?: boolean;
    isAdmin?: boolean;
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
  expect(login.status).toBe(200);
  return { userId, token: login.body.data.accessToken as string };
}

describe("M4 Course Marketplace, Authoring Studio & Admin Moderation API", () => {
  it("blocks non-teachers from course authoring and enforces strict ownership (IDOR)", async () => {
    const harness = setupHarness();
    const learner = await createAccount(harness, {
      fullName: "Plain Learner",
      email: "learner@example.com",
    });
    const teacher1 = await createAccount(harness, {
      fullName: "Teacher One",
      email: "teacher1@example.com",
      isTeacher: true,
    });
    const teacher2 = await createAccount(harness, {
      fullName: "Teacher Two",
      email: "teacher2@example.com",
      isTeacher: true,
    });
    const admin = await createAccount(harness, {
      fullName: "Admin",
      email: "admin@skillsphere.ai",
      isAdmin: true,
    });

    const catRes = await request(harness.app)
      .post("/api/v1/admin/categories")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({
        name: "Full-Stack Web",
        description: "End-to-end TypeScript and web engineering.",
        icon: "Code2",
      });
    expect(catRes.status).toBe(201);
    const categoryId = catRes.body.data.category.id as string;

    // Non-teacher blocked
    const learnerCreate = await request(harness.app)
      .post("/api/v1/teacher/courses")
      .set("Authorization", `Bearer ${learner.token}`)
      .send({
        title: "Unauthorized Course",
        subtitle: "Should be rejected by capability guard.",
        description: "More than thirty characters of course description for validation.",
        categoryId,
        pricing: { isFree: true, amount: 0, currency: "INR" },
      });
    expect(learnerCreate.status).toBe(403);
    expect(learnerCreate.body.error.code).toBe("FORBIDDEN_CAPABILITY");

    // Client-controlled ratingAverage rejected
    const badStatsCreate = await request(harness.app)
      .post("/api/v1/teacher/courses")
      .set("Authorization", `Bearer ${teacher1.token}`)
      .send({
        title: "Tampered Course",
        subtitle: "Trying to inject ratings during creation.",
        description: "More than thirty characters of course description for validation.",
        categoryId,
        pricing: { isFree: true, amount: 0, currency: "INR" },
        ratingAverage: 5,
      });
    expect(badStatsCreate.status).toBe(400);

    // Teacher 1 creates valid draft
    const createRes = await request(harness.app)
      .post("/api/v1/teacher/courses")
      .set("Authorization", `Bearer ${teacher1.token}`)
      .send({
        title: "TypeScript Platform Architecture",
        subtitle: "Build modular APIs, strict packages, and reliable tests.",
        description:
          "A deep practical course covering strict TypeScript monorepos, Express services, and React frontends.",
        categoryId,
        level: "intermediate",
        language: "English",
        pricing: { isFree: false, amount: 999, currency: "INR" },
        tags: ["TypeScript", "Express"],
      });
    expect(createRes.status).toBe(201);
    const courseId = createRes.body.data.course.id as string;

    // IDOR: Teacher 2 cannot access, edit, upload thumbnail, or submit Teacher 1's course
    const idorGet = await request(harness.app)
      .get(`/api/v1/teacher/courses/${courseId}`)
      .set("Authorization", `Bearer ${teacher2.token}`);
    expect(idorGet.status).toBe(403);

    const idorPatch = await request(harness.app)
      .patch(`/api/v1/teacher/courses/${courseId}`)
      .set("Authorization", `Bearer ${teacher2.token}`)
      .send({ title: "Hijacked Course" });
    expect(idorPatch.status).toBe(403);

    const idorSubmit = await request(harness.app)
      .post(`/api/v1/teacher/courses/${courseId}/submit`)
      .set("Authorization", `Bearer ${teacher2.token}`)
      .send({});
    expect(idorSubmit.status).toBe(403);
  });

  it("enforces curriculum completeness, private lesson media stripping, catalog search/filters, moderation, and course reports", async () => {
    const harness = setupHarness();
    const learner = await createAccount(harness, {
      fullName: "Catalog Learner",
      email: "catalog@example.com",
    });
    const teacher = await createAccount(harness, {
      fullName: "Prof. Kavya Rao",
      email: "kavya@example.com",
      isTeacher: true,
    });
    const admin = await createAccount(harness, {
      fullName: "Moderator",
      email: "mod@skillsphere.ai",
      isAdmin: true,
    });

    // Seed two categories (one active, one inactive)
    const activeCat = await request(harness.app)
      .post("/api/v1/admin/categories")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({
        name: "AI Engineering",
        description: "Applied LLM workflows and intelligent backends.",
        isActive: true,
      });
    const inactiveCat = await request(harness.app)
      .post("/api/v1/admin/categories")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({
        name: "Legacy Systems",
        description: "Hidden category",
        isActive: false,
      });
    const catId = activeCat.body.data.category.id as string;
    expect(inactiveCat.status).toBe(201);

    const publicCategoriesRes = await request(harness.app).get("/api/v1/categories");
    expect(publicCategoriesRes.status).toBe(200);
    expect(publicCategoriesRes.body.data.categories).toHaveLength(1);
    expect(publicCategoriesRes.body.data.categories[0].name).toBe("AI Engineering");

    // Create two courses: Paid course (courseA) + Free course (courseB)
    const courseARes = await request(harness.app)
      .post("/api/v1/teacher/courses")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        title: "Applied RAG Systems with Python",
        subtitle: "Architect production retrieval pipelines and evaluation harnesses.",
        description:
          "Hands-on course covering chunking strategies, embeddings, vector search, and latency profiling.",
        categoryId: catId,
        level: "advanced",
        language: "English",
        pricing: { isFree: false, amount: 149, currency: "INR" },
        learningOutcomes: ["Build reliable RAG evaluations"],
        tags: ["AI", "RAG", "Python"],
      });
    const courseAId = courseARes.body.data.course.id as string;
    const courseASlug = courseARes.body.data.course.slug as string;

    // Submit without curriculum -> 400 COURSE_INCOMPLETE
    const prematureSubmit = await request(harness.app)
      .post(`/api/v1/teacher/courses/${courseAId}/submit`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({});
    expect(prematureSubmit.status).toBe(400);
    expect(prematureSubmit.body.error.code).toBe("COURSE_INCOMPLETE");

    // Reject spoofed thumbnail MIME bytes
    const badThumb = await request(harness.app)
      .post(`/api/v1/teacher/courses/${courseAId}/thumbnail`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .attach("file", Buffer.from("not an image", "utf8"), {
        filename: "fake.png",
        contentType: "image/png",
      });
    expect(badThumb.status).toBe(400);

    // Valid PNG thumbnail upload
    const goodThumb = await request(harness.app)
      .post(`/api/v1/teacher/courses/${courseAId}/thumbnail`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .attach("file", VALID_PNG_BUFFER, {
        filename: "cover.png",
        contentType: "image/png",
      });
    expect(goodThumb.status).toBe(200);
    const thumbUrl = goodThumb.body.data.course.thumbnailUrl as string;
    expect(thumbUrl).toContain("/api/v1/courses/thumbnails/");

    // Unpublished thumbnail must NOT be publicly accessible
    const unpublishedThumb = await request(harness.app).get(thumbUrl);
    expect(unpublishedThumb.status).toBe(404);

    // Add curriculum with 1 free preview lesson & 1 paid lesson carrying private mediaAssetKey
    const curriculumRes = await request(harness.app)
      .put(`/api/v1/teacher/courses/${courseAId}/curriculum`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        sections: [
          {
            title: "Module 1: Foundations",
            order: 0,
            lessons: [
              {
                title: "Welcome & System Architecture",
                type: "video",
                durationMinutes: 8,
                isFreePreview: true,
                mediaAssetKey: "preview-welcome.mp4",
                captionsVtt: "WEBVTT\n\n00:00.000 --> 00:03.000\nSystem architecture overview",
                order: 0,
              },
              {
                title: "Private Vector Indexing Deep Dive",
                type: "video",
                durationMinutes: 22,
                isFreePreview: false,
                mediaAssetKey: "secret-paid-lesson-2.mp4",
                order: 1,
              },
              {
                title: "Retrieval Pipeline Assignment",
                type: "assignment",
                durationMinutes: 20,
                isFreePreview: false,
                order: 2,
              },
              {
                title: "Live Q&A Clinic",
                type: "live",
                durationMinutes: 15,
                isFreePreview: false,
                order: 3,
              },
            ],
          },
        ],
      });
    expect(curriculumRes.status).toBe(200);
    expect(curriculumRes.body.data.course.totalLessons).toBe(4);
    expect(curriculumRes.body.data.course.totalDurationMinutes).toBe(65);
    expect(curriculumRes.body.data.course.sections[0].lessons[0].captionsVtt).toContain("WEBVTT");
    expect(curriculumRes.body.data.course.sections[0].lessons[2].type).toBe("assignment");
    expect(curriculumRes.body.data.course.sections[0].lessons[3].type).toBe("live");

    // Submit course A -> pending_review
    const submitRes = await request(harness.app)
      .post(`/api/v1/teacher/courses/${courseAId}/submit`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({});
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.course.status).toBe("pending_review");

    // Draft & pending_review courses strictly hidden from public catalog & detail
    const catalogBeforePublish = await request(harness.app).get("/api/v1/courses");
    expect(catalogBeforePublish.status).toBe(200);
    expect(catalogBeforePublish.body.data.items).toHaveLength(0);

    const detailBeforePublish = await request(harness.app).get(`/api/v1/courses/${courseASlug}`);
    expect(detailBeforePublish.status).toBe(404);

    // Admin cannot reject without detailed notes
    const shortReject = await request(harness.app)
      .post(`/api/v1/admin/courses/${courseAId}/moderate`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ action: "reject", notes: "No" });
    expect(shortReject.status).toBe(400);

    // Reject then resubmit then publish
    const rejectRes = await request(harness.app)
      .post(`/api/v1/admin/courses/${courseAId}/moderate`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({
        action: "reject",
        notes: "Please clarify prerequisites before catalog publication.",
      });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.course.status).toBe("rejected");

    await request(harness.app)
      .patch(`/api/v1/teacher/courses/${courseAId}`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({ prerequisites: ["Basic Python knowledge"] });

    await request(harness.app)
      .post(`/api/v1/teacher/courses/${courseAId}/submit`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({});

    const publishRes = await request(harness.app)
      .post(`/api/v1/admin/courses/${courseAId}/moderate`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ action: "publish", notes: "Approved for marketplace catalog." });
    expect(publishRes.status).toBe(200);
    expect(publishRes.body.data.course.status).toBe("published");

    // Also create & publish free course B to verify search/price filtering
    const courseBRes = await request(harness.app)
      .post("/api/v1/teacher/courses")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        title: "Prompt Engineering Essentials",
        subtitle: "Learn structured prompting for coding and technical workflows.",
        description:
          "Concise introductory course demonstrating zero-shot, few-shot, and structured output prompting.",
        categoryId: catId,
        level: "beginner",
        language: "Hindi",
        pricing: { isFree: true, amount: 0, currency: "INR" },
        tags: ["Prompting"],
      });
    const courseBId = courseBRes.body.data.course.id as string;
    await request(harness.app)
      .put(`/api/v1/teacher/courses/${courseBId}/curriculum`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        sections: [
          {
            title: "Intro",
            order: 0,
            lessons: [
              {
                title: "Prompt Patterns",
                type: "article",
                durationMinutes: 10,
                isFreePreview: true,
                order: 0,
              },
            ],
          },
        ],
      });
    await request(harness.app)
      .post(`/api/v1/teacher/courses/${courseBId}/submit`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({});
    await request(harness.app)
      .post(`/api/v1/admin/courses/${courseBId}/moderate`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ action: "publish" });

    // Catalog search + filter checks
    const allPublished = await request(harness.app).get("/api/v1/courses?page=1&limit=10");
    expect(allPublished.status).toBe(200);
    expect(allPublished.body.data.items).toHaveLength(2);

    const paidFilter = await request(harness.app).get(
      "/api/v1/courses?priceType=paid&level=advanced&q=RAG",
    );
    expect(paidFilter.status).toBe(200);
    expect(paidFilter.body.data.items).toHaveLength(1);
    expect(paidFilter.body.data.items[0].id).toBe(courseAId);

    const freeFilter = await request(harness.app).get(
      "/api/v1/courses?priceType=free&language=Hindi",
    );
    expect(freeFilter.status).toBe(200);
    expect(freeFilter.body.data.items).toHaveLength(1);
    expect(freeFilter.body.data.items[0].id).toBe(courseBId);

    // Public detail strips private mediaAssetKey on non-preview lessons!
    const publicDetail = await request(harness.app).get(`/api/v1/courses/${courseASlug}`);
    expect(publicDetail.status).toBe(200);
    const lessons = publicDetail.body.data.course.sections[0].lessons as Array<{
      isFreePreview: boolean;
      mediaAssetKey: string | null;
    }>;
    expect(lessons[0]!.isFreePreview).toBe(true);
    expect(lessons[0]!.mediaAssetKey).toBe("preview-welcome.mp4");
    expect(lessons[1]!.isFreePreview).toBe(false);
    expect(lessons[1]!.mediaAssetKey).toBeNull();

    // Approved public thumbnail serves safely with nosniff
    const publishedThumb = await request(harness.app).get(thumbUrl);
    expect(publishedThumb.status).toBe(200);
    expect(publishedThumb.headers["x-content-type-options"]).toBe("nosniff");

    // Learner reports course A and admin resolves report
    const reportRes = await request(harness.app)
      .post(`/api/v1/courses/${courseAId}/report`)
      .set("Authorization", `Bearer ${learner.token}`)
      .send({
        reason: "broken_media",
        details: "Sample video captions were out of sync in lesson 1.",
      });
    expect(reportRes.status).toBe(201);
    const reportId = reportRes.body.data.report.id as string;

    const reportsList = await request(harness.app)
      .get("/api/v1/admin/course-reports?status=open")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(reportsList.status).toBe(200);
    expect(reportsList.body.data.items).toHaveLength(1);

    const resolveReport = await request(harness.app)
      .patch(`/api/v1/admin/course-reports/${reportId}`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({
        status: "resolved",
        resolutionNotes: "Notified instructor and verified caption track update.",
      });
    expect(resolveReport.status).toBe(200);
    expect(resolveReport.body.data.report.status).toBe("resolved");

    // Suspend removes course from public catalog, restore returns it
    const suspendRes = await request(harness.app)
      .post(`/api/v1/admin/courses/${courseAId}/moderate`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({
        action: "suspend",
        notes: "Temporarily suspended pending subtitle update verification.",
      });
    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.data.course.status).toBe("suspended");

    const catalogWhileSuspended = await request(harness.app).get(`/api/v1/courses/${courseASlug}`);
    expect(catalogWhileSuspended.status).toBe(404);

    const restoreRes = await request(harness.app)
      .post(`/api/v1/admin/courses/${courseAId}/moderate`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ action: "restore", notes: "Issue verified and restored." });
    expect(restoreRes.status).toBe(200);
    expect(restoreRes.body.data.course.status).toBe("published");

    expect(harness.courseRepository.auditLogs.length).toBeGreaterThanOrEqual(7);
  });

  it("validates pricing inputs cleanly, creates courses without level/prerequisites, and supports draft thumbnail get/delete", async () => {
    const harness = setupHarness();
    const admin = await createAccount(harness, {
      fullName: "Admin User",
      email: "admin-pricing@skillsphere.ai",
      isAdmin: true,
    });
    const teacher = await createAccount(harness, {
      fullName: "Teacher Pricing",
      email: "teacher-pricing@example.com",
      isTeacher: true,
    });
    const otherUser = await createAccount(harness, {
      fullName: "Other User",
      email: "other-pricing@example.com",
    });

    const catRes = await request(harness.app)
      .post("/api/v1/admin/categories")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({
        name: "Software Architecture",
        description: "Distributed systems and maintainable engineering patterns.",
      });
    expect(catRes.status).toBe(201);
    const catId = catRes.body.data.category.id as string;

    // Empty string amount, negative amount, 0 paid amount, and 3-decimal amount must fail cleanly
    for (const invalidPricing of [
      { isFree: false, amount: "", currency: "INR" },
      { isFree: false, amount: -50, currency: "INR" },
      { isFree: false, amount: 0, currency: "INR" },
      { isFree: false, amount: 49.999, currency: "USD" },
    ]) {
      const badRes = await request(harness.app)
        .post("/api/v1/teacher/courses")
        .set("Authorization", `Bearer ${teacher.token}`)
        .send({
          title: "Invalid Pricing Test",
          subtitle: "Ensure backend validation rejects broken numeric payloads.",
          description:
            "Detailed description that meets minimum length so only pricing validation triggers.",
          categoryId: catId,
          language: "English",
          pricing: invalidPricing,
        });
      expect(badRes.status).toBe(400);
    }

    // Create course omitting level & prerequisites, with decimal paid pricing + discount
    const createRes = await request(harness.app)
      .post("/api/v1/teacher/courses")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        title: "Practical Microservices in TypeScript",
        subtitle: "Design resilient event-driven APIs and deploy cleanly.",
        description:
          "Build production microservices without prerequisites or boilerplate complexity.",
        categoryId: catId,
        language: "English",
        pricing: { isFree: false, amount: 1499.5, discountPercent: 10, currency: "INR" },
      });

    expect(createRes.status).toBe(201);
    const created = createRes.body.data.course;
    expect(created.level).toBe("beginner");
    expect(created.prerequisites).toEqual([]);
    expect(created.pricing.amount).toBe(1499.5);
    expect(created.pricing.discountPercent).toBe(10);
    expect(created.pricing.effectiveAmount).toBe(1349.55);

    // Upload draft thumbnail -> owning teacher can read via authenticated endpoint; other user is forbidden
    const upThumb = await request(harness.app)
      .post(`/api/v1/teacher/courses/${created.id}/thumbnail`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .attach("file", VALID_PNG_BUFFER, {
        filename: "draft-cover.png",
        contentType: "image/png",
      });
    expect(upThumb.status).toBe(200);
    expect(upThumb.body.data.course.thumbnailUrl).toBeTruthy();

    const ownerRead = await request(harness.app)
      .get(`/api/v1/teacher/courses/${created.id}/thumbnail`)
      .set("Authorization", `Bearer ${teacher.token}`);
    expect(ownerRead.status).toBe(200);
    expect(ownerRead.headers["content-type"]).toContain("image/png");

    const strangerRead = await request(harness.app)
      .get(`/api/v1/teacher/courses/${created.id}/thumbnail`)
      .set("Authorization", `Bearer ${otherUser.token}`);
    expect(strangerRead.status).toBe(403);

    // Owning teacher can delete thumbnail cleanly
    const delThumb = await request(harness.app)
      .delete(`/api/v1/teacher/courses/${created.id}/thumbnail`)
      .set("Authorization", `Bearer ${teacher.token}`);
    expect(delThumb.status).toBe(200);
    expect(delThumb.body.data.course.thumbnailUrl).toBeNull();
  });
});
