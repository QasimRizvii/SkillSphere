import crypto from "node:crypto";
import {
  type AccountStatus,
  type AdminPermission,
  type AdminRole,
  type AiPlanTier,
  type AuthSessionDto,
  normalizeAdminRole,
  type PublicUserDto,
  resolveAdminPermissions,
  type TeacherCapabilityStatus,
  type ThemePreference,
  type UserCapabilities,
  type UserNotificationPreferences,
  type UserPrivacyPreferences,
} from "@skillsphere/shared-types";
import type { UpdateProfileInput } from "@skillsphere/validation";
import mongoose from "mongoose";
import {
  AuthTokenModel,
  type AuthTokenType,
  SessionModel,
  UserModel,
} from "../../database/models/index.js";

export interface StoredUserRecord {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  capabilities: UserCapabilities;
  teacherStatus: TeacherCapabilityStatus;
  adminRole: AdminRole;
  adminPermissions: AdminPermission[];
  subscriptionTier?: AiPlanTier;
  customDailyAiLimit?: number | null;
  isEmailVerified: boolean;
  emailVerifiedAt: Date | null;
  status: AccountStatus;
  failedLoginAttempts: number;
  lockedUntil: Date | null;
  headline: string;
  bio: string;
  phone?: string;
  timezone: string;
  preferredLanguage: string;
  avatarUrl: string | null;
  avatarStorageKey?: string | null;
  themePreference?: ThemePreference;
  notificationPreferences?: UserNotificationPreferences;
  privacyPreferences?: UserPrivacyPreferences;
  mfaEnabled?: boolean;
  mfaSecretEncrypted?: string | null;
  mfaPendingSecretEncrypted?: string | null;
  mfaBackupCodesHash?: string[];
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface StoredSessionRecord {
  id: string;
  userId: string;
  familyId: string;
  refreshTokenHash: string;
  userAgent: string;
  ipAddress: string;
  lastUsedAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
  revokedReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface StoredAuthTokenRecord {
  id: string;
  userId: string;
  type: AuthTokenType;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

export function toPublicUserDto(user: StoredUserRecord): PublicUserDto {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    capabilities: { ...user.capabilities },
    teacherStatus: user.teacherStatus,
    adminRole: normalizeAdminRole(user.adminRole),
    adminPermissions: resolveAdminPermissions(user.adminRole, user.adminPermissions),
    subscriptionTier: user.subscriptionTier ?? "free",
    customDailyAiLimit: user.customDailyAiLimit ?? null,
    isEmailVerified: user.isEmailVerified,
    status: user.status,
    headline: user.headline,
    bio: user.bio,
    phone: user.phone ?? "",
    timezone: user.timezone,
    preferredLanguage: user.preferredLanguage,
    avatarUrl: user.avatarUrl,
    themePreference: user.themePreference ?? "system",
    notificationPreferences: user.notificationPreferences ?? {
      emailAnnouncements: true,
      courseUpdates: true,
      securityAlerts: true,
    },
    privacyPreferences: user.privacyPreferences ?? {
      showProfileInCourses: true,
      showAchievementsPublicly: true,
      allowDirectMessages: true,
    },
    mfaEnabled: Boolean(user.mfaEnabled),
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

export function toSessionDto(
  session: StoredSessionRecord,
  currentSessionId?: string,
): AuthSessionDto {
  return {
    id: session.id,
    userAgent: session.userAgent,
    ipAddress: session.ipAddress,
    createdAt: session.createdAt.toISOString(),
    lastUsedAt: session.lastUsedAt.toISOString(),
    expiresAt: session.expiresAt.toISOString(),
    isCurrent: currentSessionId === session.id,
  };
}

export interface IAuthRepository {
  createUser(input: {
    fullName: string;
    email: string;
    passwordHash: string;
    capabilities?: { learner: boolean; teacher: boolean };
    teacherStatus?: "none" | "pending" | "approved" | "rejected";
  }): Promise<StoredUserRecord>;
  findUserByEmail(email: string): Promise<StoredUserRecord | null>;
  findUserById(userId: string): Promise<StoredUserRecord | null>;
  recordFailedLogin(
    userId: string,
    failedAttempts: number,
    lockedUntil: Date | null,
  ): Promise<void>;
  recordSuccessfulLogin(userId: string, loggedInAt: Date): Promise<StoredUserRecord | null>;
  markEmailVerified(userId: string, verifiedAt: Date): Promise<StoredUserRecord | null>;
  updatePasswordHash(userId: string, passwordHash: string): Promise<void>;
  updateUserProfile(userId: string, patch: UpdateProfileInput): Promise<StoredUserRecord | null>;
  updateUserAvatar(
    userId: string,
    avatarUrl: string | null,
    avatarStorageKey: string | null,
  ): Promise<StoredUserRecord | null>;
  updateUserSubscriptionTier(userId: string, tier: AiPlanTier): Promise<void>;
  setPendingMfaSecret(userId: string, pendingSecretEncrypted: string): Promise<void>;
  enableMfa(
    userId: string,
    secretEncrypted: string,
    backupCodesHash: string[],
  ): Promise<StoredUserRecord | null>;
  disableMfa(userId: string): Promise<StoredUserRecord | null>;
  consumeMfaBackupCode(userId: string, backupCodeHash: string): Promise<boolean>;

  allocateSessionId(): string;
  createSession(input: {
    id: string;
    userId: string;
    familyId: string;
    refreshTokenHash: string;
    userAgent: string;
    ipAddress: string;
    expiresAt: Date;
  }): Promise<StoredSessionRecord>;
  findSessionById(sessionId: string): Promise<StoredSessionRecord | null>;
  rotateSessionRefreshToken(input: {
    sessionId: string;
    refreshTokenHash: string;
    expiresAt: Date;
    lastUsedAt: Date;
  }): Promise<StoredSessionRecord | null>;
  listActiveSessionsForUser(userId: string, now?: Date): Promise<StoredSessionRecord[]>;
  touchSessionLastUsed(sessionId: string, lastUsedAt?: Date): Promise<void>;
  revokeSession(sessionId: string, reason: string, revokedAt?: Date): Promise<void>;
  revokeSessionFamily(familyId: string, reason: string, revokedAt?: Date): Promise<void>;
  revokeAllUserSessions(
    userId: string,
    reason: string,
    exceptSessionId?: string,
    revokedAt?: Date,
  ): Promise<void>;

  createAuthToken(input: {
    userId: string;
    type: AuthTokenType;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<StoredAuthTokenRecord>;
  invalidateUnusedAuthTokens(userId: string, type: AuthTokenType, usedAt?: Date): Promise<void>;
  findAuthTokenByHash(
    tokenHash: string,
    type: AuthTokenType,
  ): Promise<StoredAuthTokenRecord | null>;
  markAuthTokenUsed(tokenId: string, usedAt?: Date): Promise<void>;
}

function mapMongoUser(doc: {
  _id: mongoose.Types.ObjectId;
  fullName: string;
  email: string;
  passwordHash?: string;
  capabilities: UserCapabilities;
  teacherStatus: TeacherCapabilityStatus;
  adminRole: AdminRole | "owner";
  adminPermissions?: AdminPermission[];
  subscriptionTier?: AiPlanTier;
  customDailyAiLimit?: number | null;
  isEmailVerified: boolean;
  emailVerifiedAt: Date | null;
  status: AccountStatus;
  failedLoginAttempts?: number;
  lockedUntil?: Date | null;
  headline: string;
  bio: string;
  phone?: string;
  timezone: string;
  preferredLanguage: string;
  avatarUrl: string | null;
  avatarStorageKey?: string | null;
  themePreference?: ThemePreference;
  notificationPreferences?: UserNotificationPreferences;
  privacyPreferences?: UserPrivacyPreferences;
  mfaEnabled?: boolean;
  mfaSecretEncrypted?: string | null;
  mfaPendingSecretEncrypted?: string | null;
  mfaBackupCodesHash?: string[];
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): StoredUserRecord {
  return {
    id: doc._id.toString(),
    fullName: doc.fullName,
    email: doc.email,
    passwordHash: doc.passwordHash ?? "",
    capabilities: {
      learner: doc.capabilities.learner,
      teacher: doc.capabilities.teacher,
    },
    teacherStatus: doc.teacherStatus,
    adminRole: normalizeAdminRole(doc.adminRole),
    adminPermissions: resolveAdminPermissions(doc.adminRole, doc.adminPermissions),
    subscriptionTier: doc.subscriptionTier ?? "free",
    customDailyAiLimit: doc.customDailyAiLimit ?? null,
    isEmailVerified: doc.isEmailVerified,
    emailVerifiedAt: doc.emailVerifiedAt,
    status: doc.status,
    failedLoginAttempts: doc.failedLoginAttempts ?? 0,
    lockedUntil: doc.lockedUntil ?? null,
    headline: doc.headline,
    bio: doc.bio,
    phone: doc.phone ?? "",
    timezone: doc.timezone,
    preferredLanguage: doc.preferredLanguage,
    avatarUrl: doc.avatarUrl,
    avatarStorageKey: doc.avatarStorageKey ?? null,
    themePreference: doc.themePreference ?? "system",
    notificationPreferences: doc.notificationPreferences
      ? {
          emailAnnouncements: doc.notificationPreferences.emailAnnouncements ?? true,
          courseUpdates: doc.notificationPreferences.courseUpdates ?? true,
          securityAlerts: doc.notificationPreferences.securityAlerts ?? true,
        }
      : { emailAnnouncements: true, courseUpdates: true, securityAlerts: true },
    privacyPreferences: doc.privacyPreferences
      ? {
          showProfileInCourses: doc.privacyPreferences.showProfileInCourses ?? true,
          showAchievementsPublicly: doc.privacyPreferences.showAchievementsPublicly ?? true,
          allowDirectMessages: doc.privacyPreferences.allowDirectMessages ?? true,
        }
      : { showProfileInCourses: true, showAchievementsPublicly: true, allowDirectMessages: true },
    mfaEnabled: Boolean(doc.mfaEnabled),
    mfaSecretEncrypted: doc.mfaSecretEncrypted ?? null,
    mfaPendingSecretEncrypted: doc.mfaPendingSecretEncrypted ?? null,
    mfaBackupCodesHash: doc.mfaBackupCodesHash ?? [],
    lastLoginAt: doc.lastLoginAt,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function mapMongoSession(doc: {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  familyId: string;
  refreshTokenHash?: string;
  userAgent: string;
  ipAddress: string;
  lastUsedAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
  revokedReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}): StoredSessionRecord {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    familyId: doc.familyId,
    refreshTokenHash: doc.refreshTokenHash ?? "",
    userAgent: doc.userAgent,
    ipAddress: doc.ipAddress,
    lastUsedAt: doc.lastUsedAt,
    expiresAt: doc.expiresAt,
    revokedAt: doc.revokedAt,
    revokedReason: doc.revokedReason,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export class MongoAuthRepository implements IAuthRepository {
  public async createUser(input: {
    fullName: string;
    email: string;
    passwordHash: string;
    capabilities?: { learner: boolean; teacher: boolean };
    teacherStatus?: "none" | "pending" | "approved" | "rejected";
  }): Promise<StoredUserRecord> {
    const created = await UserModel.create({
      fullName: input.fullName,
      email: input.email.toLowerCase(),
      passwordHash: input.passwordHash,
      capabilities: input.capabilities ?? { learner: true, teacher: false },
      teacherStatus: input.teacherStatus ?? "none",
      adminRole: "none",
      adminPermissions: [],
      subscriptionTier: "free",
      customDailyAiLimit: null,
      isEmailVerified: false,
      status: "active",
    });

    return mapMongoUser(created.toObject());
  }

  public async findUserByEmail(email: string): Promise<StoredUserRecord | null> {
    const doc = await UserModel.findOne({ email: email.toLowerCase() })
      .select(
        "+passwordHash +failedLoginAttempts +lockedUntil +mfaSecretEncrypted +mfaPendingSecretEncrypted +mfaBackupCodesHash",
      )
      .lean();
    return doc ? mapMongoUser(doc) : null;
  }

  public async findUserById(userId: string): Promise<StoredUserRecord | null> {
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return null;
    }
    const doc = await UserModel.findById(userId)
      .select(
        "+passwordHash +failedLoginAttempts +lockedUntil +mfaSecretEncrypted +mfaPendingSecretEncrypted +mfaBackupCodesHash",
      )
      .lean();
    return doc ? mapMongoUser(doc) : null;
  }

  public async recordFailedLogin(
    userId: string,
    failedAttempts: number,
    lockedUntil: Date | null,
  ): Promise<void> {
    await UserModel.updateOne(
      { _id: userId },
      { $set: { failedLoginAttempts: failedAttempts, lockedUntil } },
    );
  }

  public async recordSuccessfulLogin(
    userId: string,
    loggedInAt: Date,
  ): Promise<StoredUserRecord | null> {
    const updated = await UserModel.findByIdAndUpdate(
      userId,
      { $set: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: loggedInAt } },
      { new: true },
    ).lean();
    return updated ? mapMongoUser(updated) : null;
  }

  public async markEmailVerified(
    userId: string,
    verifiedAt: Date,
  ): Promise<StoredUserRecord | null> {
    const updated = await UserModel.findByIdAndUpdate(
      userId,
      { $set: { isEmailVerified: true, emailVerifiedAt: verifiedAt } },
      { new: true },
    ).lean();
    return updated ? mapMongoUser(updated) : null;
  }

  public async updatePasswordHash(userId: string, passwordHash: string): Promise<void> {
    await UserModel.updateOne(
      { _id: userId },
      { $set: { passwordHash, failedLoginAttempts: 0, lockedUntil: null } },
    );
  }

  public async updateUserProfile(
    userId: string,
    patch: UpdateProfileInput,
  ): Promise<StoredUserRecord | null> {
    const updateFields: Record<string, unknown> = {};
    if (patch.fullName !== undefined) updateFields.fullName = patch.fullName;
    if (patch.headline !== undefined) updateFields.headline = patch.headline;
    if (patch.bio !== undefined) updateFields.bio = patch.bio;
    if (patch.phone !== undefined) updateFields.phone = patch.phone;
    if (patch.timezone !== undefined) updateFields.timezone = patch.timezone;
    if (patch.preferredLanguage !== undefined) {
      updateFields.preferredLanguage = patch.preferredLanguage;
    }
    if (patch.themePreference !== undefined) {
      updateFields.themePreference = patch.themePreference;
    }
    if (patch.notificationPreferences !== undefined) {
      if (patch.notificationPreferences.emailAnnouncements !== undefined) {
        updateFields["notificationPreferences.emailAnnouncements"] =
          patch.notificationPreferences.emailAnnouncements;
      }
      if (patch.notificationPreferences.courseUpdates !== undefined) {
        updateFields["notificationPreferences.courseUpdates"] =
          patch.notificationPreferences.courseUpdates;
      }
      if (patch.notificationPreferences.securityAlerts !== undefined) {
        updateFields["notificationPreferences.securityAlerts"] =
          patch.notificationPreferences.securityAlerts;
      }
    }
    if (patch.privacyPreferences !== undefined) {
      if (patch.privacyPreferences.showProfileInCourses !== undefined) {
        updateFields["privacyPreferences.showProfileInCourses"] =
          patch.privacyPreferences.showProfileInCourses;
      }
      if (patch.privacyPreferences.showAchievementsPublicly !== undefined) {
        updateFields["privacyPreferences.showAchievementsPublicly"] =
          patch.privacyPreferences.showAchievementsPublicly;
      }
      if (patch.privacyPreferences.allowDirectMessages !== undefined) {
        updateFields["privacyPreferences.allowDirectMessages"] =
          patch.privacyPreferences.allowDirectMessages;
      }
    }
    if (patch.avatarUrl !== undefined) {
      updateFields.avatarUrl = patch.avatarUrl === "" ? null : patch.avatarUrl;
      if (patch.avatarUrl === "" || patch.avatarUrl === null) {
        updateFields.avatarStorageKey = null;
      }
    }

    const updated = await UserModel.findByIdAndUpdate(
      userId,
      { $set: updateFields },
      { new: true, runValidators: true },
    ).lean();
    return updated ? mapMongoUser(updated) : null;
  }

  public async updateUserAvatar(
    userId: string,
    avatarUrl: string | null,
    avatarStorageKey: string | null,
  ): Promise<StoredUserRecord | null> {
    if (!mongoose.Types.ObjectId.isValid(userId)) return null;
    const updated = await UserModel.findByIdAndUpdate(
      userId,
      { $set: { avatarUrl, avatarStorageKey } },
      { new: true },
    ).lean();
    return updated ? mapMongoUser(updated) : null;
  }

  public async updateUserSubscriptionTier(userId: string, tier: AiPlanTier): Promise<void> {
    if (!mongoose.Types.ObjectId.isValid(userId)) return;
    await UserModel.updateOne({ _id: userId }, { $set: { subscriptionTier: tier } });
  }

  public async setPendingMfaSecret(userId: string, pendingSecretEncrypted: string): Promise<void> {
    await UserModel.updateOne(
      { _id: userId },
      { $set: { mfaPendingSecretEncrypted: pendingSecretEncrypted } },
    );
  }

  public async enableMfa(
    userId: string,
    secretEncrypted: string,
    backupCodesHash: string[],
  ): Promise<StoredUserRecord | null> {
    const updated = await UserModel.findByIdAndUpdate(
      userId,
      {
        $set: {
          mfaEnabled: true,
          mfaSecretEncrypted: secretEncrypted,
          mfaPendingSecretEncrypted: null,
          mfaBackupCodesHash: backupCodesHash,
        },
      },
      { new: true },
    ).lean();
    return updated ? mapMongoUser(updated) : null;
  }

  public async disableMfa(userId: string): Promise<StoredUserRecord | null> {
    const updated = await UserModel.findByIdAndUpdate(
      userId,
      {
        $set: {
          mfaEnabled: false,
          mfaSecretEncrypted: null,
          mfaPendingSecretEncrypted: null,
          mfaBackupCodesHash: [],
        },
      },
      { new: true },
    ).lean();
    return updated ? mapMongoUser(updated) : null;
  }

  public async consumeMfaBackupCode(userId: string, backupCodeHash: string): Promise<boolean> {
    const res = await UserModel.updateOne(
      { _id: userId, mfaBackupCodesHash: backupCodeHash },
      { $pull: { mfaBackupCodesHash: backupCodeHash } },
    );
    return res.modifiedCount > 0;
  }

  public allocateSessionId(): string {
    return new mongoose.Types.ObjectId().toString();
  }

  public async createSession(input: {
    id: string;
    userId: string;
    familyId: string;
    refreshTokenHash: string;
    userAgent: string;
    ipAddress: string;
    expiresAt: Date;
  }): Promise<StoredSessionRecord> {
    const created = await SessionModel.create({
      _id: new mongoose.Types.ObjectId(input.id),
      userId: new mongoose.Types.ObjectId(input.userId),
      familyId: input.familyId,
      refreshTokenHash: input.refreshTokenHash,
      userAgent: input.userAgent.slice(0, 512),
      ipAddress: input.ipAddress.slice(0, 128),
      expiresAt: input.expiresAt,
      lastUsedAt: new Date(),
    });
    return mapMongoSession(created.toObject());
  }

  public async findSessionById(sessionId: string): Promise<StoredSessionRecord | null> {
    if (!mongoose.Types.ObjectId.isValid(sessionId)) {
      return null;
    }
    const doc = await SessionModel.findById(sessionId).select("+refreshTokenHash").lean();
    return doc ? mapMongoSession(doc) : null;
  }

  public async rotateSessionRefreshToken(input: {
    sessionId: string;
    refreshTokenHash: string;
    expiresAt: Date;
    lastUsedAt: Date;
  }): Promise<StoredSessionRecord | null> {
    const updated = await SessionModel.findByIdAndUpdate(
      input.sessionId,
      {
        $set: {
          refreshTokenHash: input.refreshTokenHash,
          expiresAt: input.expiresAt,
          lastUsedAt: input.lastUsedAt,
        },
      },
      { new: true },
    )
      .select("+refreshTokenHash")
      .lean();
    return updated ? mapMongoSession(updated) : null;
  }

  public async listActiveSessionsForUser(
    userId: string,
    now = new Date(),
  ): Promise<StoredSessionRecord[]> {
    const docs = await SessionModel.find({
      userId,
      revokedAt: null,
      expiresAt: { $gt: now },
    })
      .sort({ lastUsedAt: -1 })
      .lean();
    return docs.map(mapMongoSession);
  }

  public async revokeSession(
    sessionId: string,
    reason: string,
    revokedAt = new Date(),
  ): Promise<void> {
    if (!mongoose.Types.ObjectId.isValid(sessionId)) {
      return;
    }
    await SessionModel.updateOne(
      { _id: sessionId, revokedAt: null },
      { $set: { revokedAt, revokedReason: reason } },
    );
  }

  public async revokeSessionFamily(
    familyId: string,
    reason: string,
    revokedAt = new Date(),
  ): Promise<void> {
    await SessionModel.updateMany(
      { familyId, revokedAt: null },
      { $set: { revokedAt, revokedReason: reason } },
    );
  }

  public async revokeAllUserSessions(
    userId: string,
    reason: string,
    exceptSessionId?: string,
    revokedAt = new Date(),
  ): Promise<void> {
    const filter: Record<string, unknown> = { userId, revokedAt: null };
    if (exceptSessionId && mongoose.Types.ObjectId.isValid(exceptSessionId)) {
      filter._id = { $ne: new mongoose.Types.ObjectId(exceptSessionId) };
    }
    await SessionModel.updateMany(filter, { $set: { revokedAt, revokedReason: reason } });
  }

  public async touchSessionLastUsed(sessionId: string, lastUsedAt = new Date()): Promise<void> {
    if (!mongoose.Types.ObjectId.isValid(sessionId)) return;
    await SessionModel.updateOne({ _id: sessionId, revokedAt: null }, { $set: { lastUsedAt } });
  }

  public async createAuthToken(input: {
    userId: string;
    type: AuthTokenType;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<StoredAuthTokenRecord> {
    const created = await AuthTokenModel.create({
      userId: new mongoose.Types.ObjectId(input.userId),
      type: input.type,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
    });
    return {
      id: created._id.toString(),
      userId: created.userId.toString(),
      type: created.type,
      tokenHash: created.tokenHash,
      expiresAt: created.expiresAt,
      usedAt: created.usedAt,
      createdAt: created.createdAt,
    };
  }

  public async invalidateUnusedAuthTokens(
    userId: string,
    type: AuthTokenType,
    usedAt = new Date(),
  ): Promise<void> {
    await AuthTokenModel.updateMany({ userId, type, usedAt: null }, { $set: { usedAt } });
  }

  public async findAuthTokenByHash(
    tokenHash: string,
    type: AuthTokenType,
  ): Promise<StoredAuthTokenRecord | null> {
    const doc = await AuthTokenModel.findOne({ tokenHash, type }).lean();
    if (!doc) return null;
    return {
      id: doc._id.toString(),
      userId: doc.userId.toString(),
      type: doc.type,
      tokenHash: doc.tokenHash,
      expiresAt: doc.expiresAt,
      usedAt: doc.usedAt,
      createdAt: doc.createdAt,
    };
  }

  public async markAuthTokenUsed(tokenId: string, usedAt = new Date()): Promise<void> {
    await AuthTokenModel.updateOne({ _id: tokenId }, { $set: { usedAt } });
  }
}

/**
 * Deterministic in-memory repository for unit and Supertest API tests when external DB is not attached.
 */
export class InMemoryAuthRepository implements IAuthRepository {
  public readonly users = new Map<string, StoredUserRecord>();
  public readonly sessions = new Map<string, StoredSessionRecord>();
  public readonly tokens = new Map<string, StoredAuthTokenRecord>();

  public async createUser(input: {
    fullName: string;
    email: string;
    passwordHash: string;
    capabilities?: { learner: boolean; teacher: boolean };
    teacherStatus?: "none" | "pending" | "approved" | "rejected";
  }): Promise<StoredUserRecord> {
    const normalizedEmail = input.email.toLowerCase();
    for (const existing of this.users.values()) {
      if (existing.email === normalizedEmail) {
        const dupError = new Error("Duplicate email") as Error & { code?: number };
        dupError.code = 11000;
        throw dupError;
      }
    }

    const now = new Date();
    const record: StoredUserRecord = {
      id: new mongoose.Types.ObjectId().toString(),
      fullName: input.fullName,
      email: normalizedEmail,
      passwordHash: input.passwordHash,
      capabilities: input.capabilities ?? { learner: true, teacher: false },
      teacherStatus: input.teacherStatus ?? "none",
      adminRole: "none",
      adminPermissions: [],
      subscriptionTier: "free",
      customDailyAiLimit: null,
      isEmailVerified: false,
      emailVerifiedAt: null,
      status: "active",
      failedLoginAttempts: 0,
      lockedUntil: null,
      headline: "",
      bio: "",
      phone: "",
      timezone: "UTC",
      preferredLanguage: "en",
      avatarUrl: null,
      avatarStorageKey: null,
      themePreference: "system",
      notificationPreferences: {
        emailAnnouncements: true,
        courseUpdates: true,
        securityAlerts: true,
      },
      privacyPreferences: {
        showProfileInCourses: true,
        showAchievementsPublicly: true,
        allowDirectMessages: true,
      },
      mfaEnabled: false,
      mfaSecretEncrypted: null,
      mfaPendingSecretEncrypted: null,
      mfaBackupCodesHash: [],
      lastLoginAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.users.set(record.id, record);
    return { ...record, capabilities: { ...record.capabilities } };
  }

  public async findUserByEmail(email: string): Promise<StoredUserRecord | null> {
    const normalized = email.toLowerCase();
    for (const user of this.users.values()) {
      if (user.email === normalized) {
        return { ...user, capabilities: { ...user.capabilities } };
      }
    }
    return null;
  }

  public async findUserById(userId: string): Promise<StoredUserRecord | null> {
    const user = this.users.get(userId);
    return user ? { ...user, capabilities: { ...user.capabilities } } : null;
  }

  public async recordFailedLogin(
    userId: string,
    failedAttempts: number,
    lockedUntil: Date | null,
  ): Promise<void> {
    const user = this.users.get(userId);
    if (!user) return;
    user.failedLoginAttempts = failedAttempts;
    user.lockedUntil = lockedUntil;
    user.updatedAt = new Date();
  }

  public async recordSuccessfulLogin(
    userId: string,
    loggedInAt: Date,
  ): Promise<StoredUserRecord | null> {
    const user = this.users.get(userId);
    if (!user) return null;
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    user.lastLoginAt = loggedInAt;
    user.updatedAt = new Date();
    return { ...user, capabilities: { ...user.capabilities } };
  }

  public async markEmailVerified(
    userId: string,
    verifiedAt: Date,
  ): Promise<StoredUserRecord | null> {
    const user = this.users.get(userId);
    if (!user) return null;
    user.isEmailVerified = true;
    user.emailVerifiedAt = verifiedAt;
    user.updatedAt = new Date();
    return { ...user, capabilities: { ...user.capabilities } };
  }

  public async updatePasswordHash(userId: string, passwordHash: string): Promise<void> {
    const user = this.users.get(userId);
    if (!user) return;
    user.passwordHash = passwordHash;
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    user.updatedAt = new Date();
  }

  public async updateUserProfile(
    userId: string,
    patch: UpdateProfileInput,
  ): Promise<StoredUserRecord | null> {
    const user = this.users.get(userId);
    if (!user) return null;
    if (patch.fullName !== undefined) user.fullName = patch.fullName;
    if (patch.headline !== undefined) user.headline = patch.headline;
    if (patch.bio !== undefined) user.bio = patch.bio;
    if (patch.phone !== undefined) user.phone = patch.phone;
    if (patch.timezone !== undefined) user.timezone = patch.timezone;
    if (patch.preferredLanguage !== undefined) user.preferredLanguage = patch.preferredLanguage;
    if (patch.themePreference !== undefined) user.themePreference = patch.themePreference;
    if (patch.notificationPreferences !== undefined) {
      user.notificationPreferences = {
        emailAnnouncements:
          patch.notificationPreferences.emailAnnouncements ??
          user.notificationPreferences?.emailAnnouncements ??
          true,
        courseUpdates:
          patch.notificationPreferences.courseUpdates ??
          user.notificationPreferences?.courseUpdates ??
          true,
        securityAlerts:
          patch.notificationPreferences.securityAlerts ??
          user.notificationPreferences?.securityAlerts ??
          true,
      };
    }
    if (patch.privacyPreferences !== undefined) {
      user.privacyPreferences = {
        showProfileInCourses:
          patch.privacyPreferences.showProfileInCourses ??
          user.privacyPreferences?.showProfileInCourses ??
          true,
        showAchievementsPublicly:
          patch.privacyPreferences.showAchievementsPublicly ??
          user.privacyPreferences?.showAchievementsPublicly ??
          true,
        allowDirectMessages:
          patch.privacyPreferences.allowDirectMessages ??
          user.privacyPreferences?.allowDirectMessages ??
          true,
      };
    }
    if (patch.avatarUrl !== undefined) {
      user.avatarUrl = patch.avatarUrl === "" ? null : patch.avatarUrl;
      if (patch.avatarUrl === "" || patch.avatarUrl === null) {
        user.avatarStorageKey = null;
      }
    }
    user.updatedAt = new Date();
    return { ...user, capabilities: { ...user.capabilities } };
  }

  public async updateUserAvatar(
    userId: string,
    avatarUrl: string | null,
    avatarStorageKey: string | null,
  ): Promise<StoredUserRecord | null> {
    const user = this.users.get(userId);
    if (!user) return null;
    user.avatarUrl = avatarUrl;
    user.avatarStorageKey = avatarStorageKey;
    user.updatedAt = new Date();
    return { ...user, capabilities: { ...user.capabilities } };
  }

  public async updateUserSubscriptionTier(userId: string, tier: AiPlanTier): Promise<void> {
    const user = this.users.get(userId);
    if (!user) return;
    user.subscriptionTier = tier;
    user.updatedAt = new Date();
  }

  public async setPendingMfaSecret(userId: string, pendingSecretEncrypted: string): Promise<void> {
    const user = this.users.get(userId);
    if (!user) return;
    user.mfaPendingSecretEncrypted = pendingSecretEncrypted;
    user.updatedAt = new Date();
  }

  public async enableMfa(
    userId: string,
    secretEncrypted: string,
    backupCodesHash: string[],
  ): Promise<StoredUserRecord | null> {
    const user = this.users.get(userId);
    if (!user) return null;
    user.mfaEnabled = true;
    user.mfaSecretEncrypted = secretEncrypted;
    user.mfaPendingSecretEncrypted = null;
    user.mfaBackupCodesHash = [...backupCodesHash];
    user.updatedAt = new Date();
    return { ...user, capabilities: { ...user.capabilities } };
  }

  public async disableMfa(userId: string): Promise<StoredUserRecord | null> {
    const user = this.users.get(userId);
    if (!user) return null;
    user.mfaEnabled = false;
    user.mfaSecretEncrypted = null;
    user.mfaPendingSecretEncrypted = null;
    user.mfaBackupCodesHash = [];
    user.updatedAt = new Date();
    return { ...user, capabilities: { ...user.capabilities } };
  }

  public async consumeMfaBackupCode(userId: string, backupCodeHash: string): Promise<boolean> {
    const user = this.users.get(userId);
    if (!user || !user.mfaBackupCodesHash) return false;
    const idx = user.mfaBackupCodesHash.indexOf(backupCodeHash);
    if (idx === -1) return false;
    user.mfaBackupCodesHash = user.mfaBackupCodesHash.filter((_, i) => i !== idx);
    user.updatedAt = new Date();
    return true;
  }

  public allocateSessionId(): string {
    return new mongoose.Types.ObjectId().toString();
  }

  public async createSession(input: {
    id: string;
    userId: string;
    familyId: string;
    refreshTokenHash: string;
    userAgent: string;
    ipAddress: string;
    expiresAt: Date;
  }): Promise<StoredSessionRecord> {
    const now = new Date();
    const record: StoredSessionRecord = {
      id: input.id,
      userId: input.userId,
      familyId: input.familyId,
      refreshTokenHash: input.refreshTokenHash,
      userAgent: input.userAgent.slice(0, 512),
      ipAddress: input.ipAddress.slice(0, 128),
      lastUsedAt: now,
      expiresAt: input.expiresAt,
      revokedAt: null,
      revokedReason: null,
      createdAt: now,
      updatedAt: now,
    };
    this.sessions.set(record.id, record);
    return { ...record };
  }

  public async findSessionById(sessionId: string): Promise<StoredSessionRecord | null> {
    const session = this.sessions.get(sessionId);
    return session ? { ...session } : null;
  }

  public async rotateSessionRefreshToken(input: {
    sessionId: string;
    refreshTokenHash: string;
    expiresAt: Date;
    lastUsedAt: Date;
  }): Promise<StoredSessionRecord | null> {
    const session = this.sessions.get(input.sessionId);
    if (!session) return null;
    session.refreshTokenHash = input.refreshTokenHash;
    session.expiresAt = input.expiresAt;
    session.lastUsedAt = input.lastUsedAt;
    session.updatedAt = new Date();
    return { ...session };
  }

  public async listActiveSessionsForUser(
    userId: string,
    now = new Date(),
  ): Promise<StoredSessionRecord[]> {
    return [...this.sessions.values()]
      .filter((s) => s.userId === userId && s.revokedAt === null && s.expiresAt > now)
      .sort((a, b) => b.lastUsedAt.getTime() - a.lastUsedAt.getTime())
      .map((s) => ({ ...s }));
  }

  public async touchSessionLastUsed(sessionId: string, lastUsedAt = new Date()): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (session && session.revokedAt === null) {
      session.lastUsedAt = lastUsedAt;
      session.updatedAt = new Date();
    }
  }

  public async revokeSession(
    sessionId: string,
    reason: string,
    revokedAt = new Date(),
  ): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (session && session.revokedAt === null) {
      session.revokedAt = revokedAt;
      session.revokedReason = reason;
    }
  }

  public async revokeSessionFamily(
    familyId: string,
    reason: string,
    revokedAt = new Date(),
  ): Promise<void> {
    for (const session of this.sessions.values()) {
      if (session.familyId === familyId && session.revokedAt === null) {
        session.revokedAt = revokedAt;
        session.revokedReason = reason;
      }
    }
  }

  public async revokeAllUserSessions(
    userId: string,
    reason: string,
    exceptSessionId?: string,
    revokedAt = new Date(),
  ): Promise<void> {
    for (const session of this.sessions.values()) {
      if (
        session.userId === userId &&
        session.revokedAt === null &&
        session.id !== exceptSessionId
      ) {
        session.revokedAt = revokedAt;
        session.revokedReason = reason;
      }
    }
  }

  public async createAuthToken(input: {
    userId: string;
    type: AuthTokenType;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<StoredAuthTokenRecord> {
    const record: StoredAuthTokenRecord = {
      id: crypto.randomUUID(),
      userId: input.userId,
      type: input.type,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      usedAt: null,
      createdAt: new Date(),
    };
    this.tokens.set(record.id, record);
    return { ...record };
  }

  public async invalidateUnusedAuthTokens(
    userId: string,
    type: AuthTokenType,
    usedAt = new Date(),
  ): Promise<void> {
    for (const token of this.tokens.values()) {
      if (token.userId === userId && token.type === type && token.usedAt === null) {
        token.usedAt = usedAt;
      }
    }
  }

  public async findAuthTokenByHash(
    tokenHash: string,
    type: AuthTokenType,
  ): Promise<StoredAuthTokenRecord | null> {
    for (const token of this.tokens.values()) {
      if (token.tokenHash === tokenHash && token.type === type) {
        return { ...token };
      }
    }
    return null;
  }

  public async markAuthTokenUsed(tokenId: string, usedAt = new Date()): Promise<void> {
    const token = this.tokens.get(tokenId);
    if (token) {
      token.usedAt = usedAt;
    }
  }
}
