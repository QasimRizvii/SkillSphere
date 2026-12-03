import type { CommunityReportStatus, CommunityReportTargetType } from "@skillsphere/shared-types";
import mongoose, { type HydratedDocument, type Model, Schema, type Types } from "mongoose";

export interface CommunityReportDocument {
  reporterId: Types.ObjectId;
  targetType: CommunityReportTargetType;
  targetId: string;
  reason: string;
  details: string;
  status: CommunityReportStatus;
  resolvedBy: Types.ObjectId | null;
  resolutionNotes: string;
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedCommunityReportDocument = HydratedDocument<CommunityReportDocument>;

const communityReportSchema = new Schema<CommunityReportDocument>(
  {
    reporterId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    targetType: {
      type: String,
      enum: ["message", "discussion", "review"],
      required: true,
    },
    targetId: { type: String, required: true, trim: true, maxlength: 100 },
    reason: { type: String, required: true, trim: true, maxlength: 120 },
    details: { type: String, trim: true, maxlength: 1000, default: "" },
    status: {
      type: String,
      enum: ["open", "resolved", "dismissed"],
      required: true,
      default: "open",
    },
    resolvedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    resolutionNotes: { type: String, trim: true, maxlength: 500, default: "" },
  },
  {
    collection: "communityReports",
    timestamps: true,
  },
);

communityReportSchema.index({ status: 1, createdAt: -1 });

export const CommunityReportModel: Model<CommunityReportDocument> =
  (mongoose.models.CommunityReport as Model<CommunityReportDocument> | undefined) ??
  mongoose.model<CommunityReportDocument>("CommunityReport", communityReportSchema);
