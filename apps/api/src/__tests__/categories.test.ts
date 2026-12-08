import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../app.js";
import { DEFAULT_COURSE_CATEGORIES, seedDefaultCategories } from "../database/defaultCategories.js";
import { CategoryModel } from "../database/models/index.js";
import type {
  AuthNotificationSender,
  AuthTokenDispatchPayload,
} from "../modules/auth/auth.mailer.js";
import { InMemoryAuthRepository } from "../modules/auth/auth.repository.js";
import { InMemoryCourseRepository } from "../modules/courses/course.repository.js";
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
  const app = createApp({
    authRepository,
    teacherRepository,
    courseRepository,
    documentStorage: new InMemoryDocumentStorage(),
    courseMediaStorage: new InMemoryDocumentStorage(),
    authNotifier: new QuietNotifier(),
  });
  return { app, authRepository, courseRepository };
}

async function registerUser(
  harness: ReturnType<typeof setupHarness>,
  email: string,
  opts: {
    adminRole?: "none" | "admin" | "super_admin";
    adminPermissions?: Array<
      "analytics:read" | "website:manage" | "courses:manage" | "students:manage" | "teachers:manage"
    >;
    teacher?: boolean;
  } = {},
) {
  const reg = await request(harness.app)
    .post("/api/v1/auth/register")
    .send({
      fullName: email.split("@")[0] ?? "Test User",
      email,
      password: "StrongPassword123!",
    });
  expect(reg.status).toBe(201);
  const userId = reg.body.data.user.id as string;
  const user = harness.authRepository.users.get(userId)!;
  user.isEmailVerified = true;

  if (opts.adminRole && opts.adminRole !== "none") {
    user.adminRole = opts.adminRole;
    user.adminPermissions = opts.adminPermissions ?? ["courses:manage"];
  }
  if (opts.teacher) {
    user.capabilities.teacher = true;
    user.teacherStatus = "approved";
  }

  const login = await request(harness.app).post("/api/v1/auth/login").send({
    email,
    password: "StrongPassword123!",
  });
  return {
    token: login.body.data.accessToken as string,
    userId,
  };
}

describe("Course Categories, Subcategories, Safe Deletion & Difficulty Levels", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("defines 15 exact initial categories and seeds idempotently without duplicates", async () => {
    expect(DEFAULT_COURSE_CATEGORIES).toHaveLength(15);
    const expectedNames = [
      "Programming & Software Development",
      "Web Development",
      "Artificial Intelligence & Machine Learning",
      "Data Science & Analytics",
      "Cybersecurity",
      "Cloud Computing & DevOps",
      "Database Management",
      "UI/UX & Graphic Design",
      "Business & Entrepreneurship",
      "Digital Marketing",
      "Personal Development",
      "Career Development",
      "Mobile App Development",
      "Game Development",
      "Mathematics & Science",
    ];
    expect(DEFAULT_COURSE_CATEGORIES.map((c) => c.name)).toEqual(expectedNames);

    const existingSlugs = new Set<string>(["web-development"]);
    vi.spyOn(CategoryModel, "findOne").mockImplementation(((query: {
      $or?: Array<{ slug?: string }>;
    }) => ({
      select: () => ({
        lean: async () => {
          const slug = query.$or?.[0]?.slug;
          return slug && existingSlugs.has(slug) ? { _id: "existing-id" } : null;
        },
      }),
    })) as never);
    const updateOneSpy = vi.spyOn(CategoryModel, "updateOne").mockImplementation((async (filter: {
      slug?: string;
    }) => {
      if (filter.slug) existingSlugs.add(filter.slug);
      return { upsertedCount: 1 };
    }) as never);

    const firstSeedCount = await seedDefaultCategories();
    expect(firstSeedCount).toBe(14);
    expect(updateOneSpy).toHaveBeenCalledTimes(14);

    // Second run skips all 15 cleanly without inserting duplicates
    const secondSeedCount = await seedDefaultCategories();
    expect(secondSeedCount).toBe(0);
    expect(updateOneSpy).toHaveBeenCalledTimes(14);
  });

  it("enforces permissions, supports subcategories, safe course reassignment on delete, and difficulty defaults", async () => {
    const harness = setupHarness();
    const student = await registerUser(harness, "student.cat@example.com");
    const unauthorizedAdmin = await registerUser(harness, "analytics.only@example.com", {
      adminRole: "admin",
      adminPermissions: ["analytics:read"],
    });
    const websiteAdmin = await registerUser(harness, "website.admin@example.com", {
      adminRole: "admin",
      adminPermissions: ["website:manage"],
    });
    const teacher = await registerUser(harness, "teacher.cat@example.com", { teacher: true });

    // Non-admin / unauthorized admin blocked from admin category routes
    const deniedStudent = await request(harness.app)
      .post("/api/v1/admin/categories")
      .set("Authorization", `Bearer ${student.token}`)
      .send({ name: "Robotics", description: "Robotics engineering courses" });
    expect(deniedStudent.status).toBe(403);

    const deniedScoped = await request(harness.app)
      .post("/api/v1/admin/categories")
      .set("Authorization", `Bearer ${unauthorizedAdmin.token}`)
      .send({ name: "Robotics", description: "Robotics engineering courses" });
    expect(deniedScoped.status).toBe(403);

    // Admin with website:manage creates top-level & subcategory
    const parentRes = await request(harness.app)
      .post("/api/v1/admin/categories")
      .set("Authorization", `Bearer ${websiteAdmin.token}`)
      .send({
        name: "Programming & Software Development",
        description: "Core programming and architecture",
        icon: "Code2",
        displayOrder: 1,
      });
    expect(parentRes.status).toBe(201);
    const parentCatId = parentRes.body.data.category.id as string;

    const subRes = await request(harness.app)
      .post("/api/v1/admin/categories")
      .set("Authorization", `Bearer ${websiteAdmin.token}`)
      .send({
        name: "TypeScript & Node",
        description: "Backend and fullstack TS",
        icon: "Code2",
        parentId: parentCatId,
        displayOrder: 2,
      });
    expect(subRes.status).toBe(201);
    expect(subRes.body.data.category.parentId).toBe(parentCatId);
    expect(subRes.body.data.category.parentName).toBe("Programming & Software Development");

    const fallbackRes = await request(harness.app)
      .post("/api/v1/admin/categories")
      .set("Authorization", `Bearer ${websiteAdmin.token}`)
      .send({
        name: "Web Development",
        description: "Frontend and fullstack web development",
        icon: "Globe",
        displayOrder: 3,
      });
    expect(fallbackRes.status).toBe(201);
    const fallbackCatId = fallbackRes.body.data.category.id as string;

    // Teacher creates a course in the subcategory without sending level -> defaults cleanly to "beginner"
    const draftRes = await request(harness.app)
      .post("/api/v1/teacher/courses")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        title: "Backend Architecture with TypeScript",
        subtitle: "Design clean APIs and database repositories",
        description:
          "Detailed curriculum covering Express, Zod validation, MongoDB repositories, and automated testing.",
        categoryId: subRes.body.data.category.id,
        pricing: { isFree: true, amount: 0, currency: "INR" },
      });
    expect(draftRes.status).toBe(201);
    expect(draftRes.body.data.course.level).toBe("beginner");
    expect(draftRes.body.data.course.categoryName).toBe("TypeScript & Node");
    const createdCourseId = draftRes.body.data.course.id as string;

    // Cannot delete category with assigned course unless reassignToId is passed
    const blockedDelete = await request(harness.app)
      .delete(`/api/v1/admin/categories/${subRes.body.data.category.id}`)
      .set("Authorization", `Bearer ${websiteAdmin.token}`);
    expect(blockedDelete.status).toBe(409);
    expect(blockedDelete.body.error.code).toBe("CATEGORY_IN_USE");

    // Reassigning courses to another active category during deletion succeeds cleanly
    const safeDelete = await request(harness.app)
      .delete(
        `/api/v1/admin/categories/${subRes.body.data.category.id}?reassignToId=${fallbackCatId}`,
      )
      .set("Authorization", `Bearer ${websiteAdmin.token}`);
    expect(safeDelete.status).toBe(200);
    expect(safeDelete.body.data.reassignedCoursesCount).toBe(1);

    // Course now belongs to Web Development
    const reloadedCourse = await request(harness.app)
      .get(`/api/v1/teacher/courses/${createdCourseId}`)
      .set("Authorization", `Bearer ${teacher.token}`);
    expect(reloadedCourse.status).toBe(200);
    expect(reloadedCourse.body.data.course.categoryId).toBe(fallbackCatId);
    expect(reloadedCourse.body.data.course.categoryName).toBe("Web Development");
  });
});
