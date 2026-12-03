import type {
  LearningPlanMilestoneDto,
  StudyScheduleBlockDto,
  TopicDifficulty,
} from "@skillsphere/shared-types";
import mongoose, { type HydratedDocument, type Model, Schema, type Types } from "mongoose";

export interface LearningPlanDocument {
  userId: Types.ObjectId;
  goal: string;
  targetRole: string;
  currentLevel: TopicDifficulty;
  weeklyHours: number;
  summary: string;
  milestones: LearningPlanMilestoneDto[];
  studySchedule: StudyScheduleBlockDto[];
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedLearningPlanDocument = HydratedDocument<LearningPlanDocument>;

const milestoneSchema = new Schema<LearningPlanMilestoneDto>(
  {
    stepNumber: { type: Number, required: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, required: true, trim: true, maxlength: 500 },
    estimatedHours: { type: Number, required: true, min: 1 },
    recommendedCourseIds: { type: [String], default: [] },
    completed: { type: Boolean, default: false },
  },
  { _id: false },
);

const scheduleBlockSchema = new Schema<StudyScheduleBlockDto>(
  {
    dayLabel: { type: String, required: true, trim: true, maxlength: 60 },
    focusTopic: { type: String, required: true, trim: true, maxlength: 200 },
    durationMinutes: { type: Number, required: true, min: 10 },
  },
  { _id: false },
);

const learningPlanSchema = new Schema<LearningPlanDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    goal: { type: String, required: true, trim: true, maxlength: 300 },
    targetRole: { type: String, required: true, trim: true, maxlength: 120 },
    currentLevel: {
      type: String,
      enum: ["beginner", "intermediate", "advanced"],
      required: true,
    },
    weeklyHours: { type: Number, required: true, min: 1, max: 60 },
    summary: { type: String, required: true, trim: true, maxlength: 600 },
    milestones: { type: [milestoneSchema], default: [] },
    studySchedule: { type: [scheduleBlockSchema], default: [] },
  },
  {
    collection: "learningPlans",
    timestamps: true,
  },
);

learningPlanSchema.index({ userId: 1, createdAt: -1 });

export const LearningPlanModel: Model<LearningPlanDocument> =
  (mongoose.models.LearningPlan as Model<LearningPlanDocument> | undefined) ??
  mongoose.model<LearningPlanDocument>("LearningPlan", learningPlanSchema);

