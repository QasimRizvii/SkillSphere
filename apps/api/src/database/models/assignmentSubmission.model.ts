import type { AssignmentSubmissionStatus } from "@skillsphere/shared-types";
import mongoose, { type HydratedDocument, type Model, Schema, type Types } from "mongoose";

export interface AssignmentSubmissionDocument {
  courseId: Types.ObjectId;
  assignmentId: Types.ObjectId;
  lessonId: string;
  userId: Types.ObjectId;
  enrollmentId: Types.ObjectId;
  textResponse: string;
  attachmentStorageKey: string | null;
  attachmentFilename: string | null;
  attachmentMimeType: string | null;
  status: AssignmentSubmissionStatus;
  score: number | null;
  feedback: string;
  gradedBy: Types.ObjectId | null;
  submittedAt: Date;
  gradedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedAssignmentSubmissionDocument = HydratedDocument<AssignmentSubmissionDocument>;

const assignmentSubmissionSchema = new Schema<AssignmentSubmissionDocument>(
  {
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    assignmentId: {
      type: Schema.Types.ObjectId,
      ref: "Assignment",
      required: true,
      index: true,
    },
    lessonId: { type: String, required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    enrollmentId: {
      type: Schema.Types.ObjectId,
      ref: "Enrollment",
      required: true,
      index: true,
    },
    textResponse: { type: String, trim: true, maxlength: 12000, default: "" },
    attachmentStorageKey: { type: String, default: null },
    attachmentFilename: { type: String, trim: true, maxlength: 200, default: null },
    attachmentMimeType: { type: String, trim: true, maxlength: 80, default: null },
    status: {
      type: String,
      enum: ["submitted", "graded", "needs_revision"],
      required: true,
      default: "submitted",
    },
    score: { type: Number, min: 0, max: 1000, default: null },
    feedback: { type: String, trim: true, maxlength: 4000, default: "" },
    gradedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    submittedAt: { type: Date, required: true, default: Date.now },
    gradedAt: { type: Date, default: null },
  },
  {
    collection: "assignmentSubmissions",
    timestamps: true,
  },
);

assignmentSubmissionSchema.index({ userId: 1, assignmentId: 1 }, { unique: true });
assignmentSubmissionSchema.index({ courseId: 1, status: 1, submittedAt: -1 });

export const AssignmentSubmissionModel: Model<AssignmentSubmissionDocument> =
  (mongoose.models.AssignmentSubmission as Model<AssignmentSubmissionDocument> | undefined) ??
  mongoose.model<AssignmentSubmissionDocument>("AssignmentSubmission", assignmentSubmissionSchema);
