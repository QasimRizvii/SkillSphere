import mongoose, { type HydratedDocument, type Model, Schema, type Types } from "mongoose";

export interface LearningProgressDocument {
  userId: Types.ObjectId;
  courseId: Types.ObjectId;
  enrollmentId: Types.ObjectId;
  lessonId: string;
  isCompleted: boolean;
  lastPositionSeconds: number;
  totalWatchedSeconds: number;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedLearningProgressDocument = HydratedDocument<LearningProgressDocument>;

const learningProgressSchema = new Schema<LearningProgressDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    enrollmentId: { type: Schema.Types.ObjectId, ref: "Enrollment", required: true, index: true },
    lessonId: { type: String, required: true, index: true },
    isCompleted: { type: Boolean, required: true, default: false },
    lastPositionSeconds: { type: Number, required: true, min: 0, default: 0 },
    totalWatchedSeconds: { type: Number, required: true, min: 0, default: 0 },
    completedAt: { type: Date, default: null },
  },
  {
    collection: "learningProgress",
    timestamps: true,
  },
);

learningProgressSchema.index({ userId: 1, courseId: 1, lessonId: 1 }, { unique: true });
learningProgressSchema.index({ userId: 1, updatedAt: -1 });

export const LearningProgressModel: Model<LearningProgressDocument> =
  (mongoose.models.LearningProgress as Model<LearningProgressDocument> | undefined) ??
  mongoose.model<LearningProgressDocument>("LearningProgress", learningProgressSchema);
