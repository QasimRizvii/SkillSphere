import type { AiFeatureType } from "@skillsphere/shared-types";
import mongoose, { type HydratedDocument, type Model, Schema, type Types } from "mongoose";

export interface AiInteractionDocument {
  userId: Types.ObjectId;
  courseId: Types.ObjectId | null;
  featureType: AiFeatureType;
  provider: string;
  model: string;
  tokensInput: number;
  tokensOutput: number;
  estimatedCostUsd: number;
  cached: boolean;
  status: "success" | "quota_exceeded" | "provider_error";
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedAiInteractionDocument = HydratedDocument<AiInteractionDocument>;

const aiInteractionSchema = new Schema<AiInteractionDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", default: null },
    featureType: {
      type: String,
      enum: [
        "tutor",
        "roadmap",
        "quiz_generate",
        "assessment_assist",
        "recommendations",
        "skill_gap",
        "progress_insights",
        "topic_explain",
        "study_plan",
      ],
      required: true,
    },
    provider: { type: String, required: true, trim: true, maxlength: 60 },
    model: { type: String, required: true, trim: true, maxlength: 100 },
    tokensInput: { type: Number, required: true, min: 0, default: 0 },
    tokensOutput: { type: Number, required: true, min: 0, default: 0 },
    estimatedCostUsd: { type: Number, required: true, min: 0, default: 0 },
    cached: { type: Boolean, required: true, default: false },
    status: {
      type: String,
      enum: ["success", "quota_exceeded", "provider_error"],
      required: true,
      default: "success",
    },
  },
  {
    collection: "aiInteractions",
    timestamps: true,
  },
);

aiInteractionSchema.index({ userId: 1, createdAt: -1 });

export const AiInteractionModel: Model<AiInteractionDocument> =
  (mongoose.models.AiInteraction as Model<AiInteractionDocument> | undefined) ??
  mongoose.model<AiInteractionDocument>("AiInteraction", aiInteractionSchema);

