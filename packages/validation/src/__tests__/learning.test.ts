import { describe, expect, it } from "vitest";
import {
  submitAssessmentAttemptSchema,
  updateLessonProgressSchema,
  upsertAssessmentSchema,
} from "../learning.js";

describe("M5 Learning, Progress & Assessment Validation Schemas", () => {
  it("validates lesson progress payload strictly", () => {
    expect(
      updateLessonProgressSchema.safeParse({
        lastPositionSeconds: 120,
        watchedSecondsDelta: 30,
        markCompleted: true,
      }).success,
    ).toBe(true);

    expect(
      updateLessonProgressSchema.safeParse({
        lastPositionSeconds: -5,
      }).success,
    ).toBe(false);

    expect(
      updateLessonProgressSchema.safeParse({
        progressPercent: 100,
      }).success,
    ).toBe(false);
  });

  it("validates quiz question option bounds and attempt submission", () => {
    expect(
      upsertAssessmentSchema.safeParse({
        title: "Module 1 Check",
        passingScorePercent: 75,
        maxAttempts: 3,
        questions: [
          {
            prompt: "What does strict TypeScript enforce?",
            options: ["Static type safety", "Dynamic CSS"],
            correctOptionIndex: 0,
          },
        ],
      }).success,
    ).toBe(true);

    expect(
      upsertAssessmentSchema.safeParse({
        title: "Invalid Bounds",
        questions: [
          {
            prompt: "Choose the valid option",
            options: ["A", "B"],
            correctOptionIndex: 4,
          },
        ],
      }).success,
    ).toBe(false);

    expect(
      submitAssessmentAttemptSchema.safeParse({
        answers: [{ questionId: "q-1", selectedOptionIndex: 0 }],
      }).success,
    ).toBe(true);
  });
});
