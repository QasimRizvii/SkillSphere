import type { EnrollmentStatus } from "@skillsphere/shared-types";
import mongoose, { type HydratedDocument, type Model, Schema, type Types } from "mongoose";

export interface EnrollmentDocument {
  userId: Types.ObjectId;
  courseId: Types.ObjectId;
  status: EnrollmentStatus;
  enrolledAt: Date;
  lastAccessedAt: Date;
  lastLessonId: string | null;
  progressPercent: number;
  completedLessonsCount: number;
  totalLessonsSnapshot: number;
  completedAt: Date | null;
  certificateId: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedEnrollmentDocument = HydratedDocument<EnrollmentDocument>;

const enrollmentSchema = new Schema<EnrollmentDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    status: {
      type: String,
      enum: ["active", "completed", "revoked"],
      required: true,
      default: "active",
    },
    enrolledAt: { type: Date, required: true, default: Date.now },
    lastAccessedAt: { type: Date, required: true, default: Date.now },
    lastLessonId: { type: String, default: null },
    progressPercent: { type: Number, required: true, min: 0, max: 100, default: 0 },
    completedLessonsCount: { type: Number, required: true, min: 0, default: 0 },
    totalLessonsSnapshot: { type: Number, required: true, min: 0, default: 0 },
    completedAt: { type: Date, default: null },
    certificateId: { type: Schema.Types.ObjectId, ref: "Certificate", default: null },
  },
  {
    collection: "enrollments",
    timestamps: true,
  },
);

enrollmentSchema.index({ userId: 1, courseId: 1 }, { unique: true });
enrollmentSchema.index({ userId: 1, status: 1, lastAccessedAt: -1 });
enrollmentSchema.index({ courseId: 1, status: 1 });

export const EnrollmentModel: Model<EnrollmentDocument> =
  (mongoose.models.Enrollment as Model<EnrollmentDocument> | undefined) ??
  mongoose.model<EnrollmentDocument>("Enrollment", enrollmentSchema);
