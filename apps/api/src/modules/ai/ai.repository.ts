import crypto from "node:crypto";
import type {
  AiFeatureType,
  LearningPlanDto,
  LearningPlanMilestoneDto,
  StudyScheduleBlockDto,
  TopicDifficulty,
} from "@skillsphere/shared-types";
import mongoose from "mongoose";
import { AiInteractionModel, LearningPlanModel } from "../../database/models/index.js";

export interface AiQuotaUsageStats {
  dailyRequestsUsed: number;
  dailyTokensUsed: number;
  monthlyRequestsUsed: number;
}

export interface CreateAiInteractionRecordInput {
  userId: string;
  courseId: string | null;
  featureType: AiFeatureType;
  provider: string;
  model: string;
  tokensInput: number;
  tokensOutput: number;
  estimatedCostUsd: number;
  cached: boolean;
  status: "success" | "quota_exceeded" | "provider_error";
}

export interface CreateLearningPlanRecordInput {
  userId: string;
  goal: string;
  targetRole: string;
  currentLevel: TopicDifficulty;
  weeklyHours: number;
  summary: string;
  milestones: LearningPlanMilestoneDto[];
  studySchedule: StudyScheduleBlockDto[];
}

export interface StoredAiInteractionRecord extends CreateAiInteractionRecordInput {
  id: string;
  createdAt: Date;
}

export interface IAiRepository {
  getQuotaUsage(
    userId: string,
    sinceDayStart: Date,
    sinceMonthStart: Date,
  ): Promise<AiQuotaUsageStats>;
  recordInteraction(input: CreateAiInteractionRecordInput): Promise<void>;
  createLearningPlan(input: CreateLearningPlanRecordInput): Promise<LearningPlanDto>;
  listUserLearningPlans(userId: string): Promise<LearningPlanDto[]>;
}

function isObjectIdString(value: string): boolean {
  return mongoose.Types.ObjectId.isValid(value) && /^[a-fA-F0-9]{24}$/.test(value);
}

function mapMongoLearningPlan(doc: {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  goal: string;
  targetRole: string;
  currentLevel: TopicDifficulty;
  weeklyHours: number;
  summary: string;
  milestones: LearningPlanMilestoneDto[];
  studySchedule: StudyScheduleBlockDto[];
  createdAt: Date;
  updatedAt: Date;
}): LearningPlanDto {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    goal: doc.goal,
    targetRole: doc.targetRole,
    currentLevel: doc.currentLevel,
    weeklyHours: doc.weeklyHours,
    summary: doc.summary,
    milestones: doc.milestones.map((m) => ({
      stepNumber: m.stepNumber,
      title: m.title,
      description: m.description,
      estimatedHours: m.estimatedHours,
      recommendedCourseIds: [...m.recommendedCourseIds],
      completed: Boolean(m.completed),
    })),
    studySchedule: doc.studySchedule.map((b) => ({
      dayLabel: b.dayLabel,
      focusTopic: b.focusTopic,
      durationMinutes: b.durationMinutes,
    })),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export class MongoAiRepository implements IAiRepository {
  public async getQuotaUsage(
    userId: string,
    sinceDayStart: Date,
    sinceMonthStart: Date,
  ): Promise<AiQuotaUsageStats> {
    if (!isObjectIdString(userId)) {
      return { dailyRequestsUsed: 0, dailyTokensUsed: 0, monthlyRequestsUsed: 0 };
    }

    const userObjectId = new mongoose.Types.ObjectId(userId);
    const monthlyRecords = await AiInteractionModel.find({
      userId: userObjectId,
      status: "success",
      cached: false,
      createdAt: { $gte: sinceMonthStart },
    })
      .select({ tokensInput: 1, tokensOutput: 1, createdAt: 1 })
      .lean();

    let dailyRequestsUsed = 0;
    let dailyTokensUsed = 0;
    const monthlyRequestsUsed = monthlyRecords.length;

    for (const row of monthlyRecords) {
      if (row.createdAt >= sinceDayStart) {
        dailyRequestsUsed += 1;
        dailyTokensUsed += (row.tokensInput ?? 0) + (row.tokensOutput ?? 0);
      }
    }

    return {
      dailyRequestsUsed,
      dailyTokensUsed,
      monthlyRequestsUsed,
    };
  }

  public async recordInteraction(input: CreateAiInteractionRecordInput): Promise<void> {
    if (!isObjectIdString(input.userId)) return;

    await AiInteractionModel.create({
      userId: new mongoose.Types.ObjectId(input.userId),
      courseId:
        input.courseId && isObjectIdString(input.courseId)
          ? new mongoose.Types.ObjectId(input.courseId)
          : null,
      featureType: input.featureType,
      provider: input.provider,
      model: input.model,
      tokensInput: input.tokensInput,
      tokensOutput: input.tokensOutput,
      estimatedCostUsd: input.estimatedCostUsd,
      cached: input.cached,
      status: input.status,
    });
  }

  public async createLearningPlan(input: CreateLearningPlanRecordInput): Promise<LearningPlanDto> {
    const doc = await LearningPlanModel.create({
      userId: new mongoose.Types.ObjectId(input.userId),
      goal: input.goal,
      targetRole: input.targetRole,
      currentLevel: input.currentLevel,
      weeklyHours: input.weeklyHours,
      summary: input.summary,
      milestones: input.milestones,
      studySchedule: input.studySchedule,
    });
    return mapMongoLearningPlan(doc);
  }

  public async listUserLearningPlans(userId: string): Promise<LearningPlanDto[]> {
    if (!isObjectIdString(userId)) return [];
    const docs = await LearningPlanModel.find({ userId: new mongoose.Types.ObjectId(userId) })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();
    return docs.map((doc) => mapMongoLearningPlan(doc));
  }
}

export class InMemoryAiRepository implements IAiRepository {
  public readonly interactions: StoredAiInteractionRecord[] = [];
  private readonly plans: LearningPlanDto[] = [];

  public async getQuotaUsage(
    userId: string,
    sinceDayStart: Date,
    sinceMonthStart: Date,
  ): Promise<AiQuotaUsageStats> {
    const monthly = this.interactions.filter(
      (item) =>
        item.userId === userId &&
        item.status === "success" &&
        !item.cached &&
        item.createdAt >= sinceMonthStart,
    );

    let dailyRequestsUsed = 0;
    let dailyTokensUsed = 0;

    for (const item of monthly) {
      if (item.createdAt >= sinceDayStart) {
        dailyRequestsUsed += 1;
        dailyTokensUsed += item.tokensInput + item.tokensOutput;
      }
    }

    return {
      dailyRequestsUsed,
      dailyTokensUsed,
      monthlyRequestsUsed: monthly.length,
    };
  }

  public async recordInteraction(input: CreateAiInteractionRecordInput): Promise<void> {
    this.interactions.push({
      id: crypto.randomUUID(),
      ...input,
      createdAt: new Date(),
    });
  }

  public async createLearningPlan(input: CreateLearningPlanRecordInput): Promise<LearningPlanDto> {
    const now = new Date().toISOString();
    const plan: LearningPlanDto = {
      id: crypto.randomUUID(),
      userId: input.userId,
      goal: input.goal,
      targetRole: input.targetRole,
      currentLevel: input.currentLevel,
      weeklyHours: input.weeklyHours,
      summary: input.summary,
      milestones: input.milestones.map((m) => ({
        ...m,
        recommendedCourseIds: [...m.recommendedCourseIds],
      })),
      studySchedule: input.studySchedule.map((b) => ({ ...b })),
      createdAt: now,
      updatedAt: now,
    };
    this.plans.unshift(plan);
    return plan;
  }

  public async listUserLearningPlans(userId: string): Promise<LearningPlanDto[]> {
    return this.plans.filter((plan) => plan.userId === userId);
  }
}

