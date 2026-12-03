import type { CourseReportReason, CourseReportStatus } from "@skillsphere/shared-types";
import mongoose, { type HydratedDocument, type Model, Schema, type Types } from "mongoose";

export interface CourseReportDocument {
  courseId: Types.ObjectId;
  reporterId: Types.ObjectId;
  reason: CourseReportReason;
  details: string;
  status: CourseReportStatus;
  resolvedBy: Types.ObjectId | null;
  resolutionNotes: string;
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedCourseReportDocument = HydratedDocument<CourseReportDocument>;

const courseReportSchema = new Schema<CourseReportDocument>(
  {
    courseId: {
      type: Schema.Types.ObjectId,
      ref: "Course",
      required: true,
    },
    reporterId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    reason: {
      type: String,
      enum: [
        "inaccurate_content",
        "copyright",
        "spam_or_scam",
        "inappropriate",
        "broken_media",
        "other",
      ],
      required: true,
    },
    details: { type: String, required: true, trim: true, maxlength: 1000 },
    status: {
      type: String,
      enum: ["open", "resolved", "dismissed"],
      required: true,
      default: "open",
    },
    resolvedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    resolutionNotes: { type: String, trim: true, maxlength: 1000, default: "" },
  },
  {
    collection: "courseReports",
    timestamps: true,
  },
);

courseReportSchema.index({ status: 1, createdAt: -1 });
courseReportSchema.index({ courseId: 1, reporterId: 1 });

export const CourseReportModel: Model<CourseReportDocument> =
  (mongoose.models.CourseReport as Model<CourseReportDocument> | undefined) ??
  mongoose.model<CourseReportDocument>("CourseReport", courseReportSchema);
