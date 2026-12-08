import mongoose, { type HydratedDocument, type Model, Schema, type Types } from "mongoose";

export interface StoredAttemptAnswer {
  questionId: string;
  selectedOptionIndex?: number;
  selectedOptionIndices?: number[];
  shortAnswerText?: string;
}

export interface AssessmentAttemptDocument {
  userId: Types.ObjectId;
  courseId: Types.ObjectId;
  assessmentId: Types.ObjectId;
  attemptNumber: number;
  answers: StoredAttemptAnswer[];
  scorePercent: number;
  passed: boolean;
  startedAt?: Date | null;
  durationSeconds?: number | null;
  timedOut?: boolean;
  submittedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedAssessmentAttemptDocument = HydratedDocument<AssessmentAttemptDocument>;

const attemptAnswerSchema = new Schema<StoredAttemptAnswer>(
  {
    questionId: { type: String, required: true },
    selectedOptionIndex: { type: Number, min: 0 },
    selectedOptionIndices: { type: [Number], default: [] },
    shortAnswerText: { type: String, trim: true, maxlength: 500 },
  },
  { _id: false },
);

const assessmentAttemptSchema = new Schema<AssessmentAttemptDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    assessmentId: {
      type: Schema.Types.ObjectId,
      ref: "Assessment",
      required: true,
      index: true,
    },
    attemptNumber: { type: Number, required: true, min: 1 },
    answers: { type: [attemptAnswerSchema], default: [] },
    scorePercent: { type: Number, required: true, min: 0, max: 100 },
    passed: { type: Boolean, required: true },
    startedAt: { type: Date, default: null },
    durationSeconds: { type: Number, min: 0, default: null },
    timedOut: { type: Boolean, default: false },
    submittedAt: { type: Date, required: true, default: Date.now },
  },
  {
    collection: "assessmentAttempts",
    timestamps: true,
  },
);

assessmentAttemptSchema.index({ userId: 1, assessmentId: 1, attemptNumber: 1 }, { unique: true });
assessmentAttemptSchema.index({ userId: 1, submittedAt: -1 });

export const AssessmentAttemptModel: Model<AssessmentAttemptDocument> =
  (mongoose.models.AssessmentAttempt as Model<AssessmentAttemptDocument> | undefined) ??
  mongoose.model<AssessmentAttemptDocument>("AssessmentAttempt", assessmentAttemptSchema);
