import { describe, expect, it } from "vitest";
import {
  aiTutorChatSchema,
  assessmentAssistSchema,
  explainTopicSchema,
  generateQuizDraftSchema,
  generateRoadmapSchema,
} from "../ai.js";

describe("M6 AI Learning Engine Validation Schemas", () => {
  it("validates tutor chat, topic explanation, and roadmap inputs strictly", () => {
    expect(
      aiTutorChatSchema.safeParse({
        message: "Explain closures in TypeScript cleanly",
        courseId: "course-1",
      }).success,
    ).toBe(true);

    expect(
      aiTutorChatSchema.safeParse({
        message: "Valid",
        bypassQuota: true,
      }).success,
    ).toBe(false);

    expect(
      explainTopicSchema.safeParse({
        topic: "Vector Indexing",
        difficulty: "intermediate",
      }).success,
    ).toBe(true);

    expect(
      generateRoadmapSchema.safeParse({
        goal: "Become proficient in backend architecture",
        targetRole: "Backend Engineer",
        currentLevel: "beginner",
        weeklyHours: 8,
      }).success,
    ).toBe(true);
  });

  it("validates quiz generation and assessment assist requests", () => {
    expect(
      assessmentAssistSchema.safeParse({
        courseId: "c1",
        lessonId: "l1",
        questionId: "q1",
        mode: "hint",
      }).success,
    ).toBe(true);

    expect(
      generateQuizDraftSchema.safeParse({
        courseId: "c1",
        lessonId: "l1",
        questionCount: 5,
        difficulty: "advanced",
      }).success,
    ).toBe(true);

    expect(
      generateQuizDraftSchema.safeParse({
        courseId: "c1",
        lessonId: "l1",
        questionCount: 25,
      }).success,
    ).toBe(false);
  });
});

