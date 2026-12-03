import mongoose, { type HydratedDocument, type Model, Schema, type Types } from "mongoose";

export interface StoredAssessmentQuestion {
  questionId: string;
  prompt: string;
  options: string[];
  correctOptionIndex: number;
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
  questions: StoredAssessmentQuestion[];
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedAssessmentDocument = HydratedDocument<AssessmentDocument>;

const assessmentQuestionSchema = new Schema<StoredAssessmentQuestion>(
  {
    questionId: { type: String, required: true },
    prompt: { type: String, required: true, trim: true, maxlength: 500 },
    options: { type: [String], required: true },
    correctOptionIndex: { type: Number, required: true, min: 0 },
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
