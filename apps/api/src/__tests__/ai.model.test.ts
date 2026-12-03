import mongoose from "mongoose";
import { describe, expect, it } from "vitest";
import { AiInteractionModel, LearningPlanModel } from "../database/models/index.js";

describe("M6 Mongoose LearningPlan & AiInteraction Schemas", () => {
  it("enforces defaults, enums, and indexes on LearningPlan and AiInteraction models", () => {
    const userId = new mongoose.Types.ObjectId();
    const courseId = new mongoose.Types.ObjectId();

    const plan = new LearningPlanModel({
      userId,
      goal: "Build production TypeScript and Python AI web apps",
      targetRole: "Full-Stack AI Engineer",
      currentLevel: "beginner",
      weeklyHours: 8,
      summary: "8-hour/week structured plan focusing on fundamentals and projects.",
      milestones: [
        {
          stepNumber: 1,
          title: "TypeScript Foundations",
          description: "Master types, interfaces, and Zod schemas.",
          estimatedHours: 8,
          recommendedCourseIds: [courseId.toString()],
          completed: false,
        },
      ],
      studySchedule: [
        {
          dayLabel: "Mon / Wed",
          focusTopic: "Core TypeScript lessons",
          durationMinutes: 90,
        },
      ],
    });

    expect(plan.validateSync()).toBeUndefined();
    expect(plan.milestones).toHaveLength(1);
    expect(plan.studySchedule).toHaveLength(1);

    const interaction = new AiInteractionModel({
      userId,
      courseId,
      featureType: "tutor",
      provider: "mock-rule-based",
      model: "skillsphere-deterministic-v1",
      tokensInput: 120,
      tokensOutput: 85,
      estimatedCostUsd: 0.0001,
    });

    expect(interaction.validateSync()).toBeUndefined();
    expect(interaction.cached).toBe(false);
    expect(interaction.status).toBe("success");

    const invalidFeature = new AiInteractionModel({
      userId,
      featureType: "invalid_feature",
      provider: "mock",
      model: "mock",
    });
    expect(invalidFeature.validateSync()).toBeDefined();

    const interactionIndexes = AiInteractionModel.schema.indexes();
    expect(
      interactionIndexes.some(([fields]) => fields.userId === 1 && fields.createdAt === -1),
    ).toBe(true);
  });
});
