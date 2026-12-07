import type { FeatureFlagKey } from "@skillsphere/shared-types";
import mongoose, { type HydratedDocument, type Model, Schema } from "mongoose";

export interface FeatureFlagDocument {
  key: FeatureFlagKey;
  name: string;
  description: string;
  enabled: boolean;
  rolloutPercent: number;
  allowedRoles: Array<"all" | "student" | "teacher" | "admin">;
  scheduledStartAt: Date | null;
  scheduledEndAt: Date | null;
  settings: Record<string, string | number | boolean>;
  updatedByEmail: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedFeatureFlagDocument = HydratedDocument<FeatureFlagDocument>;

export const DEFAULT_FEATURE_FLAGS: Array<{
  key: FeatureFlagKey;
  name: string;
  description: string;
  enabled: boolean;
  rolloutPercent: number;
  allowedRoles: Array<"all" | "student" | "teacher" | "admin">;
  settings: Record<string, string | number | boolean>;
}> = [
  {
    key: "ai_hub",
    name: "AI Study Companion & Hub",
    description:
      "Controls student & teacher access to AI Tutor, Roadmap Builder, Topic Explainer, and Quiz Drafting.",
    enabled: true,
    rolloutPercent: 100,
    allowedRoles: ["all"],
    settings: { allowQuizDrafting: true, cacheRecommendations: true },
  },
  {
    key: "live_classes",
    name: "Live Classes & Scheduling",
    description:
      "Enables instructors to schedule live video rooms and learners to RSVP and join sessions.",
    enabled: true,
    rolloutPercent: 100,
    allowedRoles: ["all"],
    settings: { maxDurationMinutes: 180 },
  },
  {
    key: "discussions",
    name: "Course Q&A & Discussions",
    description: "Enables Q&A discussion threads inside course workspaces.",
    enabled: true,
    rolloutPercent: 100,
    allowedRoles: ["all"],
    settings: { allowStudentThreads: true },
  },
  {
    key: "direct_messages",
    name: "Direct Messaging",
    description:
      "Controls 1-to-1 course and mentorship messaging between enrolled learners and educators.",
    enabled: true,
    rolloutPercent: 100,
    allowedRoles: ["all"],
    settings: {},
  },
  {
    key: "teacher_applications",
    name: "Educator Applications",
    description:
      "Allows registered users to apply to become vetted instructors and submit verification docs.",
    enabled: true,
    rolloutPercent: 100,
    allowedRoles: ["all"],
    settings: { requireDocumentUpload: true },
  },
  {
    key: "paid_checkout",
    name: "Paid Course Checkout",
    description:
      "Controls paid course order creation, checkout modals, and payment verification flows.",
    enabled: true,
    rolloutPercent: 100,
    allowedRoles: ["all"],
    settings: { allowSandboxMode: true },
  },
  {
    key: "pro_subscriptions",
    name: "SkillSphere Pro Subscriptions",
    description: "Enables Pro monthly & annual upgrades on Billing & Pricing pages.",
    enabled: true,
    rolloutPercent: 100,
    allowedRoles: ["all"],
    settings: {},
  },
  {
    key: "certificates",
    name: "Certificate Issuance & Public Verification",
    description:
      "Enables automated completion certificates, PDF downloads, and public ID verification.",
    enabled: true,
    rolloutPercent: 100,
    allowedRoles: ["all"],
    settings: {},
  },
  {
    key: "coupons_marketing",
    name: "Coupons & Promotional Campaigns",
    description:
      "Enables coupon redemption at checkout and active marketing banners on public pages.",
    enabled: true,
    rolloutPercent: 100,
    allowedRoles: ["all"],
    settings: {},
  },
  {
    key: "multi_language",
    name: "Multi-Language UI Selector",
    description:
      "Controls availability of localized UI language switching across English, Hindi, and Spanish.",
    enabled: true,
    rolloutPercent: 100,
    allowedRoles: ["all"],
    settings: {},
  },
];

const featureFlagSchema = new Schema<FeatureFlagDocument>(
  {
    key: { type: String, required: true, unique: true, trim: true, maxlength: 64 },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 400, default: "" },
    enabled: { type: Boolean, required: true, default: true },
    rolloutPercent: { type: Number, required: true, min: 0, max: 100, default: 100 },
    allowedRoles: {
      type: [String],
      enum: ["all", "student", "teacher", "admin"],
      default: ["all"],
    },
    scheduledStartAt: { type: Date, default: null },
    scheduledEndAt: { type: Date, default: null },
    settings: { type: Schema.Types.Mixed, default: {} },
    updatedByEmail: { type: String, default: null },
  },
  {
    collection: "featureFlags",
    timestamps: true,
  },
);

export const FeatureFlagModel: Model<FeatureFlagDocument> =
  (mongoose.models.FeatureFlag as Model<FeatureFlagDocument> | undefined) ??
  mongoose.model<FeatureFlagDocument>("FeatureFlag", featureFlagSchema);
