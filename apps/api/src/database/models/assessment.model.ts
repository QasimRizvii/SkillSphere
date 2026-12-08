import type { QuizQuestionType } from "@skillsphere/shared-types";
import mongoose, { type HydratedDocument, type Model, Schema, type Types } from "mongoose";

export interface StoredAssessmentQuestion {
  questionId: string;
  type?: QuizQuestionType;
  prompt: string;
  options: string[];
  correctOptionIndex: number;
  correctOptionIndices?: number[];
  acceptedAnswers?: string[];
  explanation: string;
}

export interface AssessmentDocument {
  courseId: Types.ObjectId;
  sectionId: string;
  lessonId: string;
  title: string;
  description: string;
  passingScorePercent: number;
  maxAttempts: number | null;
  timeLimitMinutes?: number | null;
  questions: StoredAssessmentQuestion[];
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedAssessmentDocument = HydratedDocument<AssessmentDocument>;

const assessmentQuestionSchema = new Schema<StoredAssessmentQuestion>(
  {
    questionId: { type: String, required: true },
    type: {
      type: String,
      enum: ["single_choice", "multiple_select", "true_false", "short_answer"],
      default: "single_choice",
    },
    prompt: { type: String, required: true, trim: true, maxlength: 500 },
    options: { type: [String], default: [] },
    correctOptionIndex: { type: Number, default: 0, min: 0 },
    correctOptionIndices: { type: [Number], default: [] },
    acceptedAnswers: { type: [String], default: [] },
    explanation: { type: String, trim: true, maxlength: 500, default: "" },
  },
  { _id: false },
);

const assessmentSchema = new Schema<AssessmentDocument>(
  {
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    sectionId: { type: String, required: true },
    lessonId: { type: String, required: true, unique: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, trim: true, maxlength: 600, default: "" },
    passingScorePercent: { type: Number, required: true, min: 1, max: 100, default: 70 },
    maxAttempts: { type: Number, min: 1, default: null },
    timeLimitMinutes: { type: Number, min: 1, max: 300, default: null },
    questions: { type: [assessmentQuestionSchema], default: [] },
  },
  {
    collection: "assessments",
    timestamps: true,
  },
);

assessmentSchema.index({ courseId: 1, lessonId: 1 }, { unique: true });

export const AssessmentModel: Model<AssessmentDocument> =
  (mongoose.models.Assessment as Model<AssessmentDocument> | undefined) ??
  mongoose.model<AssessmentDocument>("Assessment", assessmentSchema);
