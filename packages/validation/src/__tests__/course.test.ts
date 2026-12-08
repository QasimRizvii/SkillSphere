import { describe, expect, it } from "vitest";
import {
  adminCourseModerationSchema,
  coursePricingSchema,
  createCourseSchema,
  updateCourseCurriculumSchema,
} from "../course.js";

describe("M4 Course Validation Schemas", () => {
  it("enforces pricing consistency and rejects extra client-controlled stat fields", () => {
    expect(
      coursePricingSchema.safeParse({ isFree: true, amount: 0, currency: "INR" }).success,
    ).toBe(true);
    expect(
      coursePricingSchema.safeParse({ isFree: true, amount: 149, currency: "INR" }).success,
    ).toBe(false);
    expect(
      coursePricingSchema.safeParse({ isFree: false, amount: 0, currency: "USD" }).success,
    ).toBe(false);

    const withStats = createCourseSchema.safeParse({
      title: "Production TypeScript Architecture",
      subtitle: "Design resilient Express and React apps with strong static guarantees.",
      description:
        "Comprehensive guide covering strict TypeScript workspaces, domain modeling, API contracts, and integration testing.",
      categoryId: "cat-123",
      level: "intermediate",
      language: "English",
      pricing: { isFree: false, amount: 499, currency: "INR" },
      ratingAverage: 5,
    });
    expect(withStats.success).toBe(false);
  });

  it("validates curriculum updates and moderation note rules", () => {
    const validCurriculum = updateCourseCurriculumSchema.safeParse({
      sections: [
        {
          title: "Getting Started",
          order: 0,
          lessons: [
            {
              title: "Course Tour",
              type: "video",
              durationMinutes: 6,
              isFreePreview: true,
              captionsVtt: "WEBVTT\n\n00:00.000 --> 00:04.000\nWelcome",
              order: 0,
            },
            {
              title: "Written Architecture Brief",
              type: "article",
              durationMinutes: 10,
              isFreePreview: false,
              order: 1,
            },
            {
              title: "Checklist PDF",
              type: "resource",
              durationMinutes: 5,
              isFreePreview: false,
              order: 2,
            },
            {
              title: "Module Quiz",
              type: "quiz",
              durationMinutes: 10,
              isFreePreview: false,
              order: 3,
            },
            {
              title: "Hands-on Assignment",
              type: "assignment",
              durationMinutes: 30,
              isFreePreview: false,
              order: 4,
            },
            {
              title: "Weekly Office Hours",
              type: "live",
              durationMinutes: 45,
              isFreePreview: false,
              order: 5,
            },
          ],
        },
      ],
    });
    expect(validCurriculum.success).toBe(true);

    expect(
      adminCourseModerationSchema.safeParse({ action: "reject", notes: "Too short" }).success,
    ).toBe(false);
    expect(
      adminCourseModerationSchema.safeParse({
        action: "reject",
        notes: "Syllabus lacks clear learning outcomes and preview lesson.",
      }).success,
    ).toBe(true);
    expect(adminCourseModerationSchema.safeParse({ action: "publish" }).success).toBe(true);
  });
});
