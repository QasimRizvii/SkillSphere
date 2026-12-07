import type { MarketingCampaignChannel, MarketingCampaignStatus } from "@skillsphere/shared-types";
import mongoose, { type HydratedDocument, type Model, Schema } from "mongoose";

export interface MarketingCampaignDocument {
  name: string;
  channel: MarketingCampaignChannel;
  status: MarketingCampaignStatus;
  headline: string;
  body: string;
  ctaLabel: string;
  ctaLink: string;
  couponCode: string | null;
  emailSubject: string;
  targetAudience: "all" | "students" | "teachers";
  impressionsCount: number;
  clicksCount: number;
  conversionsCount: number;
  startsAt: Date | null;
  endsAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedMarketingCampaignDocument = HydratedDocument<MarketingCampaignDocument>;

const marketingCampaignSchema = new Schema<MarketingCampaignDocument>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    channel: {
      type: String,
      enum: ["banner", "homepage", "email", "in_app"],
      required: true,
    },
    status: {
      type: String,
      enum: ["draft", "active", "paused", "ended"],
      required: true,
      default: "draft",
    },
    headline: { type: String, required: true, trim: true, maxlength: 180 },
    body: { type: String, required: true, trim: true, maxlength: 1000 },
    ctaLabel: { type: String, trim: true, maxlength: 50, default: "Explore" },
    ctaLink: { type: String, trim: true, maxlength: 200, default: "/courses" },
    couponCode: { type: String, trim: true, uppercase: true, maxlength: 32, default: null },
    emailSubject: { type: String, trim: true, maxlength: 160, default: "" },
    targetAudience: { type: String, enum: ["all", "students", "teachers"], default: "all" },
    impressionsCount: { type: Number, min: 0, default: 0 },
    clicksCount: { type: Number, min: 0, default: 0 },
    conversionsCount: { type: Number, min: 0, default: 0 },
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
  },
  {
    collection: "marketingCampaigns",
    timestamps: true,
  },
);

marketingCampaignSchema.index({ status: 1, channel: 1, createdAt: -1 });

export const MarketingCampaignModel: Model<MarketingCampaignDocument> =
  (mongoose.models.MarketingCampaign as Model<MarketingCampaignDocument> | undefined) ??
  mongoose.model<MarketingCampaignDocument>("MarketingCampaign", marketingCampaignSchema);
