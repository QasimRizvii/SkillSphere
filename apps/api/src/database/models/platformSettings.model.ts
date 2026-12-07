import type {
  CourseCurrency,
  SupportedUiLanguage,
  ThemePreference,
} from "@skillsphere/shared-types";
import mongoose, { type HydratedDocument, type Model, Schema } from "mongoose";

export interface PlatformSettingsDocument {
  key: string;
  siteName: string;
  tagline: string;
  supportEmail: string;
  supportPhone: string;
  supportAddress: string;
  copyrightEntity: string;
  logoUrl: string | null;
  faviconUrl: string | null;
  defaultTheme: ThemePreference;
  accentColor: string;
  defaultCurrency: CourseCurrency;
  defaultTimezone: string;
  supportedLanguages: SupportedUiLanguage[];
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
    supportPhone: { type: String, default: "", maxlength: 40 },
    supportAddress: { type: String, default: "", maxlength: 240 },
    copyrightEntity: { type: String, default: "SkillSphere", maxlength: 120 },
    logoUrl: { type: String, default: null, maxlength: 500 },
    faviconUrl: { type: String, default: null, maxlength: 500 },
    defaultTheme: { type: String, enum: ["system", "light", "dark"], default: "system" },
    accentColor: { type: String, default: "#7c3aed", maxlength: 16 },
    defaultCurrency: { type: String, enum: ["INR", "USD"], default: "INR" },
    defaultTimezone: { type: String, default: "UTC", maxlength: 80 },
    supportedLanguages: { type: [String], default: ["en", "hi", "es"] },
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
