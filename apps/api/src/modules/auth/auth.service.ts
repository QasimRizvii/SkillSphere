import crypto from "node:crypto";
import {
  isPrivilegedAdminRole,
  type AuthSessionDto,
  type AuthSessionPayload,
  type MfaLoginChallengePayload,
  type MfaSetupPayload,
  type PlatformSettingsDto,
  type PublicUserDto,
} from "@skillsphere/shared-types";
import type {
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  UpdateProfileInput,
} from "@skillsphere/validation";
import { AppError } from "../../utils/appError.js";
import {
  InMemoryDocumentStorage,
  inferThumbnailMimeType,
  validateUploadedCourseThumbnail,
  type DocumentStorageProvider,
} from "../../utils/documentStorage.js";
import { recordAuditEvent } from "../../utils/securityAudit.js";
import {
  buildOtpAuthUri,
  decryptMfaSecret,
  encryptMfaSecret,
  generateMfaBackupCodes,
  generateTotpSecret,
  hashMfaBackupCode,
  verifyTotpCode,
} from "../../utils/totp.js";
import { hashPassword, verifyPassword } from "../../utils/password.js";
import {
  generateOpaqueToken,
  hashTokenSecret,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "../../utils/tokens.js";
import type { AuthNotificationSender } from "./auth.mailer.js";
import {
  type IAuthRepository,
  type StoredUserRecord,
  toPublicUserDto,
  toSessionDto,
} from "./auth.repository.js";

const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const ACCOUNT_LOCKOUT_MS = 15 * 60 * 1000;
const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;

// Precomputed dummy Argon2id hash used when email is not found to reduce login timing differences.
const DUMMY_PASSWORD_HASH =
  "$argon2id$v=19$m=65536,t=3,p=1$c2tpbGxzcGhlcmVkdW1teQ$7sR4N7W0z3k3yQ6X5T2e8uG8lU8Q4kM1pT2rV4sY6w0";

export interface RequestMetadata {
  userAgent: string;
  ipAddress: string;
}

export interface IssuedAuthResult {
  sessionPayload: AuthSessionPayload;
  refreshToken: string;
  refreshExpiresAt: Date;
}

export class AuthService {
  private platformSettingsProvider?: () => Promise<PlatformSettingsDto>;
  private readonly avatarStorage: DocumentStorageProvider;

  constructor(
    private readonly repo: IAuthRepository,
    private readonly notifier: AuthNotificationSender,
    avatarStorage?: DocumentStorageProvider,
  ) {
    this.avatarStorage = avatarStorage ?? new InMemoryDocumentStorage();
  }

  public setPlatformSettingsProvider(provider: () => Promise<PlatformSettingsDto>): void {
    this.platformSettingsProvider = provider;
  }

  private async issueSessionTokens(
    user: StoredUserRecord,
    meta: RequestMetadata,
  ): Promise<IssuedAuthResult> {
    const sessionId = this.repo.allocateSessionId();
    const familyId = crypto.randomUUID();
    const refresh = signRefreshToken({
      sub: user.id,
      sid: sessionId,
      familyId,
    });

    await this.repo.createSession({
      id: sessionId,
      userId: user.id,
      familyId,
      refreshTokenHash: hashTokenSecret(refresh.token),
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
      expiresAt: refresh.expiresAt,
    });

    const access = signAccessToken({
      sub: user.id,
      sid: sessionId,
      capabilities: { ...user.capabilities },
      adminRole: user.adminRole,
      adminPermissions: user.adminPermissions,
      isEmailVerified: user.isEmailVerified,
    });

    return {
      sessionPayload: {
        accessToken: access.token,
        expiresInSeconds: access.expiresInSeconds,
        user: toPublicUserDto(user),
      },
      refreshToken: refresh.token,
      refreshExpiresAt: refresh.expiresAt,
    };
  }

  private async dispatchEmailVerification(user: StoredUserRecord): Promise<void> {
    await this.repo.invalidateUnusedAuthTokens(user.id, "email_verification");
    const rawToken = generateOpaqueToken();
    const expiresAt = new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS);

    await this.repo.createAuthToken({
      userId: user.id,
      type: "email_verification",
      tokenHash: hashTokenSecret(rawToken),
      expiresAt,
    });

    await this.notifier.sendEmailVerification({
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      rawToken,
      expiresAt,
    });
  }

  public async register(input: RegisterInput, meta: RequestMetadata): Promise<IssuedAuthResult> {
    if (this.platformSettingsProvider) {
      const settings = await this.platformSettingsProvider();
      if (!settings.allowRegistration) {
        throw new AppError(
          "New user registration is temporarily disabled by platform administration.",
          403,
          "REGISTRATION_DISABLED",
        );
      }
    }

    const existing = await this.repo.findUserByEmail(input.email);
    if (existing) {
      throw new AppError("An account with this email already exists", 409, "EMAIL_ALREADY_EXISTS");
    }

    const passwordHash = await hashPassword(input.password);
    let created: StoredUserRecord;
    try {
      const isTeacherSignup = input.role === "teacher";
      created = await this.repo.createUser({
        fullName: input.fullName,
        email: input.email,
        passwordHash,
        ...(isTeacherSignup
          ? {
              capabilities: { learner: true, teacher: true },
              teacherStatus: "approved" as const,
            }
          : {}),
      });
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error as { code?: number }).code === 11000
      ) {
        throw new AppError(
          "An account with this email already exists",
          409,
          "EMAIL_ALREADY_EXISTS",
        );
      }
      throw error;
    }

    await this.dispatchEmailVerification(created);
    return this.issueSessionTokens(created, meta);
  }

  public async login(
    input: LoginInput,
    meta: RequestMetadata,
  ): Promise<IssuedAuthResult | MfaLoginChallengePayload> {
    const user = await this.repo.findUserByEmail(input.email);
    if (!user) {
      await verifyPassword(DUMMY_PASSWORD_HASH, input.password);
      void recordAuditEvent({
        actorEmail: input.email,
        action: "auth.login_failed",
        targetType: "auth",
        targetId: input.email,
        status: "failure",
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { reason: "unknown_email" },
      });
      throw new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");
    }

    if (user.status !== "active") {
      void recordAuditEvent({
        actorId: user.id,
        actorEmail: user.email,
        actorRole: user.adminRole,
        action: "auth.login_blocked_inactive",
        targetType: "user",
        targetId: user.id,
        status: "denied",
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new AppError("This account is not active", 403, "ACCOUNT_INACTIVE");
    }

    const now = new Date();
    if (user.lockedUntil && user.lockedUntil > now) {
      throw new AppError(
        "Account temporarily locked due to multiple failed login attempts. Try again later.",
        429,
        "ACCOUNT_LOCKED",
      );
    }

    const passwordMatches = await verifyPassword(user.passwordHash, input.password);
    if (!passwordMatches) {
      const nextAttempts = user.failedLoginAttempts + 1;
      const lockUntil =
        nextAttempts >= MAX_FAILED_LOGIN_ATTEMPTS
          ? new Date(Date.now() + ACCOUNT_LOCKOUT_MS)
          : null;
      await this.repo.recordFailedLogin(user.id, nextAttempts, lockUntil);
      void recordAuditEvent({
        actorId: user.id,
        actorEmail: user.email,
        actorRole: user.adminRole,
        action: "auth.login_failed",
        targetType: "auth",
        targetId: user.email,
        status: "failure",
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { reason: "invalid_password", attempt: nextAttempts },
      });
      throw new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");
    }

    if (user.mfaEnabled && user.mfaSecretEncrypted) {
      if (!input.totpCode) {
        return {
          mfaRequired: true,
          email: user.email,
          message: "Enter your 6-digit authenticator code or backup code to complete sign in.",
        };
      }

      const decryptedSecret = decryptMfaSecret(user.mfaSecretEncrypted);
      const validTotp = verifyTotpCode(decryptedSecret, input.totpCode);
      let validBackup = false;
      if (!validTotp) {
        validBackup = await this.repo.consumeMfaBackupCode(
          user.id,
          hashMfaBackupCode(input.totpCode),
        );
      }

      if (!validTotp && !validBackup) {
        const nextAttempts = user.failedLoginAttempts + 1;
        const lockUntil =
          nextAttempts >= MAX_FAILED_LOGIN_ATTEMPTS
            ? new Date(Date.now() + ACCOUNT_LOCKOUT_MS)
            : null;
        await this.repo.recordFailedLogin(user.id, nextAttempts, lockUntil);
        void recordAuditEvent({
          actorId: user.id,
          actorEmail: user.email,
          actorRole: user.adminRole,
          action: "auth.mfa_failed",
          targetType: "auth",
          targetId: user.email,
          status: "failure",
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        });
        throw new AppError("Invalid two-factor authentication code", 401, "INVALID_MFA_CODE");
      }
    }

    const updatedUser = (await this.repo.recordSuccessfulLogin(user.id, now)) ?? user;
    if (isPrivilegedAdminRole(updatedUser.adminRole)) {
      void recordAuditEvent({
        actorId: updatedUser.id,
        actorEmail: updatedUser.email,
        actorRole: updatedUser.adminRole,
        action: "admin.login",
        targetType: "session",
        targetId: updatedUser.email,
        status: "success",
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
    }
    return this.issueSessionTokens(updatedUser, meta);
  }

  public async refreshSession(rawRefreshToken: string | undefined): Promise<IssuedAuthResult> {
    if (!rawRefreshToken) {
      throw new AppError("Refresh token is missing", 401, "REFRESH_TOKEN_MISSING");
    }

    const claims = verifyRefreshToken(rawRefreshToken);
    const session = await this.repo.findSessionById(claims.sid);

    if (!session || session.userId !== claims.sub) {
      throw new AppError("Invalid refresh session", 401, "INVALID_REFRESH_TOKEN");
    }

    const now = new Date();
    const presentedHash = hashTokenSecret(rawRefreshToken);

    // Detect token reuse or already-revoked family and invalidate the whole session family.
    if (session.revokedAt !== null || session.refreshTokenHash !== presentedHash) {
      await this.repo.revokeSessionFamily(session.familyId, "refresh_token_reuse_detected", now);
      throw new AppError(
        "Refresh token is invalid or has already been rotated",
        401,
        "REFRESH_TOKEN_REUSE_DETECTED",
      );
    }

    if (session.expiresAt <= now) {
      await this.repo.revokeSession(session.id, "session_expired", now);
      throw new AppError("Refresh session has expired", 401, "REFRESH_TOKEN_EXPIRED");
    }

    const user = await this.repo.findUserById(claims.sub);
    if (!user || user.status !== "active") {
      await this.repo.revokeSession(session.id, "account_unavailable", now);
      throw new AppError("Account is unavailable", 401, "UNAUTHORIZED");
    }

    const nextRefresh = signRefreshToken({
      sub: user.id,
      sid: session.id,
      familyId: session.familyId,
    });

    await this.repo.rotateSessionRefreshToken({
      sessionId: session.id,
      refreshTokenHash: hashTokenSecret(nextRefresh.token),
      expiresAt: nextRefresh.expiresAt,
      lastUsedAt: now,
    });

    const access = signAccessToken({
      sub: user.id,
      sid: session.id,
      capabilities: { ...user.capabilities },
      adminRole: user.adminRole,
      adminPermissions: user.adminPermissions,
      isEmailVerified: user.isEmailVerified,
    });

    return {
      sessionPayload: {
        accessToken: access.token,
        expiresInSeconds: access.expiresInSeconds,
        user: toPublicUserDto(user),
      },
      refreshToken: nextRefresh.token,
      refreshExpiresAt: nextRefresh.expiresAt,
    };
  }

  public async logout(options: { sessionId?: string; rawRefreshToken?: string }): Promise<void> {
    if (options.sessionId) {
      await this.repo.revokeSession(options.sessionId, "user_logout");
      return;
    }

    if (options.rawRefreshToken) {
      try {
        const claims = verifyRefreshToken(options.rawRefreshToken);
        await this.repo.revokeSession(claims.sid, "user_logout");
      } catch {
        // Always clear cookie idempotently even if cookie token is expired/malformed.
      }
    }
  }

  public async logoutAll(userId: string): Promise<void> {
    await this.repo.revokeAllUserSessions(userId, "user_logout_all");
  }

  public async listSessions(userId: string, currentSessionId: string): Promise<AuthSessionDto[]> {
    const sessions = await this.repo.listActiveSessionsForUser(userId);
    return sessions.map((session) => toSessionDto(session, currentSessionId));
  }

  public async revokeOwnedSession(userId: string, targetSessionId: string): Promise<void> {
    const session = await this.repo.findSessionById(targetSessionId);
    if (!session || session.userId !== userId) {
      throw new AppError("Session not found", 404, "SESSION_NOT_FOUND");
    }
    await this.repo.revokeSession(session.id, "user_revoked_session");
  }

  public async revokeOtherSessions(userId: string, currentSessionId: string): Promise<void> {
    await this.repo.revokeAllUserSessions(userId, "user_revoked_other_sessions", currentSessionId);
  }

  public async verifyEmail(rawToken: string): Promise<PublicUserDto> {
    const tokenHash = hashTokenSecret(rawToken);
    const tokenRecord = await this.repo.findAuthTokenByHash(tokenHash, "email_verification");
    const now = new Date();

    if (!tokenRecord || tokenRecord.usedAt !== null || tokenRecord.expiresAt <= now) {
      throw new AppError("Email verification token is invalid or expired", 400, "INVALID_TOKEN");
    }

    const updatedUser = await this.repo.markEmailVerified(tokenRecord.userId, now);
    if (!updatedUser) {
      throw new AppError("User account not found", 404, "USER_NOT_FOUND");
    }

    await this.repo.markAuthTokenUsed(tokenRecord.id, now);
    return toPublicUserDto(updatedUser);
  }

  public async resendVerification(email: string): Promise<void> {
    const user = await this.repo.findUserByEmail(email);
    if (!user || user.status !== "active" || user.isEmailVerified) {
      return;
    }
    await this.dispatchEmailVerification(user);
  }

  public async requestPasswordReset(email: string): Promise<void> {
    const user = await this.repo.findUserByEmail(email);
    if (!user || user.status !== "active") {
      return;
    }

    await this.repo.invalidateUnusedAuthTokens(user.id, "password_reset");
    const rawToken = generateOpaqueToken();
    const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);

    await this.repo.createAuthToken({
      userId: user.id,
      type: "password_reset",
      tokenHash: hashTokenSecret(rawToken),
      expiresAt,
    });

    await this.notifier.sendPasswordReset({
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      rawToken,
      expiresAt,
    });
  }

  public async resetPassword(input: ResetPasswordInput): Promise<void> {
    const tokenHash = hashTokenSecret(input.token);
    const tokenRecord = await this.repo.findAuthTokenByHash(tokenHash, "password_reset");
    const now = new Date();

    if (!tokenRecord || tokenRecord.usedAt !== null || tokenRecord.expiresAt <= now) {
      throw new AppError("Password reset token is invalid or expired", 400, "INVALID_TOKEN");
    }

    const newHash = await hashPassword(input.newPassword);
    await this.repo.updatePasswordHash(tokenRecord.userId, newHash);
    await this.repo.markAuthTokenUsed(tokenRecord.id, now);
    await this.repo.revokeAllUserSessions(tokenRecord.userId, "password_reset", undefined, now);
  }

  public async getCurrentUser(userId: string): Promise<PublicUserDto> {
    const user = await this.repo.findUserById(userId);
    if (!user) {
      throw new AppError("User account not found", 404, "USER_NOT_FOUND");
    }
    return toPublicUserDto(user);
  }

  public async updateProfile(userId: string, patch: UpdateProfileInput): Promise<PublicUserDto> {
    const updated = await this.repo.updateUserProfile(userId, patch);
    if (!updated) {
      throw new AppError("User account not found", 404, "USER_NOT_FOUND");
    }
    return toPublicUserDto(updated);
  }

  public async uploadAvatar(
    userId: string,
    file: Express.Multer.File | undefined,
  ): Promise<PublicUserDto> {
    if (!file) {
      throw new AppError("Avatar image file is required", 400, "FILE_REQUIRED");
    }
    const existing = await this.repo.findUserById(userId);
    if (!existing) {
      throw new AppError("User account not found", 404, "USER_NOT_FOUND");
    }

    const validated = validateUploadedCourseThumbnail(file);
    const storageKey = await this.avatarStorage.saveDocument({
      buffer: file.buffer,
      extension: validated.extension,
    });

    if (existing.avatarStorageKey) {
      await this.avatarStorage.deleteDocument(existing.avatarStorageKey);
    }

    const avatarUrl = `/api/v1/users/avatars/${storageKey}`;
    const updated = await this.repo.updateUserAvatar(userId, avatarUrl, storageKey);
    if (!updated) {
      await this.avatarStorage.deleteDocument(storageKey);
      throw new AppError("User account not found", 404, "USER_NOT_FOUND");
    }
    return toPublicUserDto(updated);
  }

  public async removeAvatar(userId: string): Promise<PublicUserDto> {
    const existing = await this.repo.findUserById(userId);
    if (!existing) {
      throw new AppError("User account not found", 404, "USER_NOT_FOUND");
    }
    if (existing.avatarStorageKey) {
      await this.avatarStorage.deleteDocument(existing.avatarStorageKey);
    }
    const updated = await this.repo.updateUserAvatar(userId, null, null);
    if (!updated) {
      throw new AppError("User account not found", 404, "USER_NOT_FOUND");
    }
    return toPublicUserDto(updated);
  }

  public async getAvatarFile(storageKey: string): Promise<{ buffer: Buffer; mimeType: string }> {
    const mimeType = inferThumbnailMimeType(storageKey);
    if (!mimeType) {
      throw new AppError("Avatar file format not supported", 400, "INVALID_FILE_TYPE");
    }
    const buffer = await this.avatarStorage.readDocument(storageKey);
    return { buffer, mimeType };
  }

  public async changePassword(
    userId: string,
    currentSessionId: string,
    input: ChangePasswordInput,
  ): Promise<void> {
    const user = await this.repo.findUserById(userId);
    if (!user) {
      throw new AppError("User account not found", 404, "USER_NOT_FOUND");
    }

    const matches = await verifyPassword(user.passwordHash, input.currentPassword);
    if (!matches) {
      throw new AppError("Current password is incorrect", 401, "INVALID_CREDENTIALS");
    }

    const newHash = await hashPassword(input.newPassword);
    await this.repo.updatePasswordHash(userId, newHash);
    await this.repo.revokeAllUserSessions(userId, "password_changed", currentSessionId);
  }

  public async setupMfa(userId: string): Promise<MfaSetupPayload> {
    const user = await this.repo.findUserById(userId);
    if (!user) {
      throw new AppError("User account not found", 404, "USER_NOT_FOUND");
    }

    const secret = generateTotpSecret();
    await this.repo.setPendingMfaSecret(user.id, encryptMfaSecret(secret));

    return {
      secret,
      otpauthUri: buildOtpAuthUri(user.email, secret),
      backupCodes: [],
    };
  }

  public async enableMfa(
    userId: string,
    code: string,
  ): Promise<{
    user: PublicUserDto;
    backupCodes: string[];
  }> {
    const user = await this.repo.findUserById(userId);
    if (!user) {
      throw new AppError("User account not found", 404, "USER_NOT_FOUND");
    }
    if (!user.mfaPendingSecretEncrypted) {
      throw new AppError(
        "No pending two-factor setup found. Start MFA setup first.",
        400,
        "MFA_SETUP_REQUIRED",
      );
    }

    const pendingSecret = decryptMfaSecret(user.mfaPendingSecretEncrypted);
    if (!verifyTotpCode(pendingSecret, code)) {
      throw new AppError(
        "Invalid verification code. Check your authenticator clock and retry.",
        400,
        "INVALID_MFA_CODE",
      );
    }

    const { plainCodes, hashedCodes } = generateMfaBackupCodes(8);
    const updated = await this.repo.enableMfa(
      user.id,
      encryptMfaSecret(pendingSecret),
      hashedCodes,
    );
    if (!updated) {
      throw new AppError("User account not found", 404, "USER_NOT_FOUND");
    }

    void recordAuditEvent({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.adminRole,
      action: "auth.mfa_enabled",
      targetType: "user",
      targetId: user.id,
      status: "success",
    });

    return { user: toPublicUserDto(updated), backupCodes: plainCodes };
  }

  public async disableMfa(
    userId: string,
    currentPassword: string,
    code: string,
  ): Promise<PublicUserDto> {
    const user = await this.repo.findUserById(userId);
    if (!user) {
      throw new AppError("User account not found", 404, "USER_NOT_FOUND");
    }
    if (!user.mfaEnabled || !user.mfaSecretEncrypted) {
      throw new AppError("Two-factor authentication is not enabled", 400, "MFA_NOT_ENABLED");
    }

    const passwordMatches = await verifyPassword(user.passwordHash, currentPassword);
    if (!passwordMatches) {
      throw new AppError("Current password is incorrect", 401, "INVALID_CREDENTIALS");
    }

    const decryptedSecret = decryptMfaSecret(user.mfaSecretEncrypted);
    const validTotp = verifyTotpCode(decryptedSecret, code);
    const validBackup = validTotp
      ? false
      : await this.repo.consumeMfaBackupCode(user.id, hashMfaBackupCode(code));
    if (!validTotp && !validBackup) {
      throw new AppError("Invalid authenticator or backup code", 401, "INVALID_MFA_CODE");
    }

    const updated = await this.repo.disableMfa(user.id);
    if (!updated) {
      throw new AppError("User account not found", 404, "USER_NOT_FOUND");
    }

    void recordAuditEvent({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.adminRole,
      action: "auth.mfa_disabled",
      targetType: "user",
      targetId: user.id,
      status: "success",
    });

    return toPublicUserDto(updated);
  }
}
