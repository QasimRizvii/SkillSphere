import mongoose, { type HydratedDocument, type Model, Schema } from "mongoose";

export interface PlatformSettingsDocument {
  key: string;
  siteName: string;
  tagline: string;
  supportEmail: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  allowRegistration: boolean;
  allowTeacherApplications: boolean;
  freeDailyAiLimit: number;
  proDailyAiLimit: number;
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedPlatformSettingsDocument = HydratedDocument<PlatformSettingsDocument>;

const platformSettingsSchema = new Schema<PlatformSettingsDocument>(
  {
    key: { type: String, required: true, unique: true, default: "default" },
    siteName: { type: String, required: true, default: "SkillSphere", maxlength: 60 },
    tagline: { type: String, required: true, default: "Learn • Practice • Grow", maxlength: 120 },
    supportEmail: {
      type: String,
      required: true,
      default: "support@skillsphere.example",
      maxlength: 254,
    },
    maintenanceMode: { type: Boolean, required: true, default: false },
    maintenanceMessage: {
      type: String,
      default:
        "Scheduled platform maintenance is underway. Learners and teachers will regain access shortly.",
      maxlength: 400,
    },
    allowRegistration: { type: Boolean, required: true, default: true },
    allowTeacherApplications: { type: Boolean, required: true, default: true },
    freeDailyAiLimit: { type: Number, required: true, default: 10, min: 1, max: 1000 },
    proDailyAiLimit: { type: Number, required: true, default: 60, min: 1, max: 5000 },
  },
  {
    collection: "platformSettings",
    timestamps: true,
  },
);

export const PlatformSettingsModel: Model<PlatformSettingsDocument> =
  (mongoose.models.PlatformSettings as Model<PlatformSettingsDocument> | undefined) ??
  mongoose.model<PlatformSettingsDocument>("PlatformSettings", platformSettingsSchema);
