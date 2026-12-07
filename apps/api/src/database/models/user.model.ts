import type {
  AccountStatus,
  AdminPermission,
  AdminRole,
  AiPlanTier,
  TeacherCapabilityStatus,
  ThemePreference,
  UserCapabilities,
  UserNotificationPreferences,
  UserPrivacyPreferences,
} from "@skillsphere/shared-types";
import mongoose, { type HydratedDocument, type Model, Schema } from "mongoose";

export interface UserDocument {
  fullName: string;
  email: string;
  passwordHash: string;
  capabilities: UserCapabilities;
  teacherStatus: TeacherCapabilityStatus;
  adminRole: AdminRole | "owner";
  adminPermissions: AdminPermission[];
  subscriptionTier: AiPlanTier;
  customDailyAiLimit: number | null;
  isEmailVerified: boolean;
  emailVerifiedAt: Date | null;
  status: AccountStatus;
  failedLoginAttempts: number;
  lockedUntil: Date | null;
  headline: string;
  bio: string;
  phone: string;
  timezone: string;
  preferredLanguage: string;
  avatarUrl: string | null;
  avatarStorageKey: string | null;
  themePreference: ThemePreference;
  notificationPreferences: UserNotificationPreferences;
  privacyPreferences: UserPrivacyPreferences;
  mfaEnabled: boolean;
  mfaSecretEncrypted: string | null;
  mfaPendingSecretEncrypted: string | null;
  mfaBackupCodesHash: string[];
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedUserDocument = HydratedDocument<UserDocument>;

const userSchema = new Schema<UserDocument>(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      unique: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    capabilities: {
      learner: { type: Boolean, default: true, required: true },
      teacher: { type: Boolean, default: false, required: true },
    },
    teacherStatus: {
      type: String,
      enum: ["none", "pending", "changes_requested", "approved", "rejected"],
      default: "none",
      required: true,
    },
    adminRole: {
      type: String,
      enum: ["none", "admin", "owner", "super_admin"],
      default: "none",
      required: true,
    },
    adminPermissions: {
      type: [String],
      default: [],
    },
    subscriptionTier: {
      type: String,
      enum: ["free", "pro"],
      default: "free",
      required: true,
    },
    customDailyAiLimit: {
      type: Number,
      default: null,
      min: 1,
      max: 10000,
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
      required: true,
    },
    emailVerifiedAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ["active", "suspended", "disabled"],
      default: "active",
      required: true,
    },
    failedLoginAttempts: {
      type: Number,
      default: 0,
      min: 0,
      select: false,
    },
    lockedUntil: {
      type: Date,
      default: null,
      select: false,
    },
    headline: {
      type: String,
      trim: true,
      maxlength: 140,
      default: "",
    },
    bio: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 32,
      default: "",
    },
    timezone: {
      type: String,
      trim: true,
      maxlength: 64,
      default: "UTC",
    },
    preferredLanguage: {
      type: String,
      trim: true,
      maxlength: 16,
      default: "en",
    },
    avatarUrl: {
      type: String,
      trim: true,
      default: null,
    },
    avatarStorageKey: {
      type: String,
      trim: true,
      default: null,
    },
    themePreference: {
      type: String,
      enum: ["system", "light", "dark"],
      default: "system",
      required: true,
    },
    notificationPreferences: {
      emailAnnouncements: { type: Boolean, default: true },
      courseUpdates: { type: Boolean, default: true },
      securityAlerts: { type: Boolean, default: true },
    },
    privacyPreferences: {
      showProfileInCourses: { type: Boolean, default: true },
      showAchievementsPublicly: { type: Boolean, default: true },
      allowDirectMessages: { type: Boolean, default: true },
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    mfaEnabled: {
      type: Boolean,
      default: false,
      required: true,
    },
    mfaSecretEncrypted: {
      type: String,
      default: null,
      select: false,
    },
    mfaPendingSecretEncrypted: {
      type: String,
      default: null,
      select: false,
    },
    mfaBackupCodesHash: {
      type: [String],
      default: [],
      select: false,
    },
  },
  {
    collection: "users",
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        const cleaned = { ...ret } as Record<string, unknown>;
        delete cleaned.passwordHash;
        delete cleaned.mfaSecretEncrypted;
        delete cleaned.mfaPendingSecretEncrypted;
        delete cleaned.mfaBackupCodesHash;
        delete cleaned.failedLoginAttempts;
        delete cleaned.lockedUntil;
        delete cleaned.__v;
        return cleaned;
      },
    },
  },
);

userSchema.index({ status: 1, adminRole: 1 });
userSchema.index({ teacherStatus: 1 });

export const UserModel: Model<UserDocument> =
  (mongoose.models.User as Model<UserDocument> | undefined) ??
  mongoose.model<UserDocument>("User", userSchema);
