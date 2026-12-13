import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { createAuthRateLimiter } from "../middleware/rateLimiter.js";
import type {
  AuthNotificationSender,
  AuthTokenDispatchPayload,
} from "../modules/auth/auth.mailer.js";
import { InMemoryAuthRepository } from "../modules/auth/auth.repository.js";
import { InMemoryTeacherRepository } from "../modules/teachers/teacher.repository.js";
import { REFRESH_COOKIE_NAME } from "../utils/cookies.js";
import { InMemoryDocumentStorage } from "../utils/documentStorage.js";
import { signAccessToken, signRefreshToken } from "../utils/tokens.js";
import { generateTotpCode } from "../utils/totp.js";

class CapturingNotifier implements AuthNotificationSender {
  public verifications: AuthTokenDispatchPayload[] = [];
  public resets: AuthTokenDispatchPayload[] = [];

  public async sendEmailVerification(payload: AuthTokenDispatchPayload): Promise<void> {
    this.verifications.push(payload);
  }

  public async sendPasswordReset(payload: AuthTokenDispatchPayload): Promise<void> {
    this.resets.push(payload);
  }
}

function setupTestHarness(authRateMax?: number) {
  const repo = new InMemoryAuthRepository();
  const teacherRepository = new InMemoryTeacherRepository(repo);
  const notifier = new CapturingNotifier();
  const app = createApp({
    authRepository: repo,
    teacherRepository,
    authNotifier: notifier,
    courseMediaStorage: new InMemoryDocumentStorage(),
    ...(authRateMax ? { authLimiter: createAuthRateLimiter(authRateMax) } : {}),
  });
  return { app, repo, notifier };
}

function extractRefreshCookie(setCookieHeader: string[] | string | undefined): string {
  const list = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : setCookieHeader
      ? [setCookieHeader]
      : [];
  const found = list.find((c) => c.startsWith(`${REFRESH_COOKIE_NAME}=`));
  if (!found) {
    throw new Error("Refresh cookie not found in Set-Cookie header");
  }
  return found;
}

describe("M2 Authentication, Sessions, RBAC & Profile API", () => {
  it("registers a user securely, hashes password with Argon2id, rejects duplicates & privilege escalation", async () => {
    const { app, repo, notifier } = setupTestHarness();

    // Privilege escalation payload rejected
    const escalatedRes = await request(app).post("/api/v1/auth/register").send({
      fullName: "Hacker",
      email: "hacker@example.com",
      password: "StrongPassword1!",
      adminRole: "super_admin",
    });
    expect(escalatedRes.status).toBe(400);
    expect(escalatedRes.body.error.code).toBe("VALIDATION_ERROR");

    // Weak password rejected
    const weakRes = await request(app).post("/api/v1/auth/register").send({
      fullName: "Amina Rahman",
      email: "amina@example.com",
      password: "weak",
    });
    expect(weakRes.status).toBe(400);

    // Valid registration
    const res = await request(app).post("/api/v1/auth/register").send({
      fullName: "Amina Rahman",
      email: "AMINA@Example.com",
      password: "StrongPassword1!",
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.user.email).toBe("amina@example.com");
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.user.capabilities).toEqual({ learner: true, teacher: false });
    expect(res.body.data.user.adminRole).toBe("none");
    expect(res.body.data.user.isEmailVerified).toBe(false);

    const cookie = extractRefreshCookie(res.headers["set-cookie"]);
    expect(cookie).toContain("HttpOnly");
    expect(notifier.verifications).toHaveLength(1);

    const storedUser = await repo.findUserByEmail("amina@example.com");
    expect(storedUser?.passwordHash.startsWith("$argon2id$")).toBe(true);

    // Duplicate registration blocked
    const dupRes = await request(app).post("/api/v1/auth/register").send({
      fullName: "Amina Two",
      email: "amina@example.com",
      password: "StrongPassword1!",
    });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe("EMAIL_ALREADY_EXISTS");
  });

  it("verifies email once and blocks invalid/reused verification tokens", async () => {
    const { app, notifier } = setupTestHarness();

    await request(app).post("/api/v1/auth/register").send({
      fullName: "Amina Rahman",
      email: "amina@example.com",
      password: "StrongPassword1!",
    });

    const rawToken = notifier.verifications[0]!.rawToken;

    const verifyRes = await request(app).post("/api/v1/auth/verify-email").send({
      token: rawToken,
    });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.verified).toBe(true);
    expect(verifyRes.body.data.user.isEmailVerified).toBe(true);

    // Reusing token fails
    const reuseRes = await request(app).post("/api/v1/auth/verify-email").send({
      token: rawToken,
    });
    expect(reuseRes.status).toBe(400);
  });

  it("handles login, invalid credentials, and brute-force account lockout", async () => {
    const { app } = setupTestHarness();

    await request(app).post("/api/v1/auth/register").send({
      fullName: "Amina Rahman",
      email: "amina@example.com",
      password: "StrongPassword1!",
    });

    // Unknown user
    const unknownRes = await request(app).post("/api/v1/auth/login").send({
      email: "nobody@example.com",
      password: "StrongPassword1!",
    });
    expect(unknownRes.status).toBe(401);
    expect(unknownRes.body.error.code).toBe("INVALID_CREDENTIALS");

    // 5 failed attempts -> account locked
    for (let i = 0; i < 5; i++) {
      const badRes = await request(app).post("/api/v1/auth/login").send({
        email: "amina@example.com",
        password: "WrongPassword1!",
      });
      expect(badRes.status).toBe(401);
    }

    const lockedRes = await request(app).post("/api/v1/auth/login").send({
      email: "amina@example.com",
      password: "StrongPassword1!",
    });
    expect(lockedRes.status).toBe(429);
    expect(lockedRes.body.error.code).toBe("ACCOUNT_LOCKED");
  });

  it("rotates refresh tokens, detects token reuse, and revokes access on logout", async () => {
    const { app } = setupTestHarness();

    const regRes = await request(app).post("/api/v1/auth/register").send({
      fullName: "Amina Rahman",
      email: "amina@example.com",
      password: "StrongPassword1!",
    });

    const firstAccessToken = regRes.body.data.accessToken as string;
    const firstCookie = extractRefreshCookie(regRes.headers["set-cookie"]);

    // Wait 1.1s so JWT iat/exp differ cleanly when signing rotated token
    await new Promise((r) => setTimeout(r, 1100));

    // Refresh succeeds and rotates cookie
    const refreshRes = await request(app).post("/api/v1/auth/refresh").set("Cookie", firstCookie);
    expect(refreshRes.status).toBe(200);
    const secondAccessToken = refreshRes.body.data.accessToken as string;
    const secondCookie = extractRefreshCookie(refreshRes.headers["set-cookie"]);
    expect(secondCookie).not.toBe(firstCookie);

    // Reusing old refresh token triggers reuse detection & revokes session family
    const reuseRes = await request(app).post("/api/v1/auth/refresh").set("Cookie", firstCookie);
    expect(reuseRes.status).toBe(401);
    expect(reuseRes.body.error.code).toBe("REFRESH_TOKEN_REUSE_DETECTED");

    // Even the newer token in the compromised family is now revoked
    const blockedAfterReuse = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", secondCookie);
    expect(blockedAfterReuse.status).toBe(401);

    // Original access token is also rejected because session is revoked
    const meBlocked = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${firstAccessToken}`);
    expect(meBlocked.status).toBe(401);
    expect(meBlocked.body.error.code).toBe("SESSION_REVOKED");

    // Re-login and test normal logout revocation
    const loginRes = await request(app).post("/api/v1/auth/login").send({
      email: "amina@example.com",
      password: "StrongPassword1!",
    });
    expect(loginRes.status).toBe(200);
    const activeToken = loginRes.body.data.accessToken as string;
    const activeCookie = extractRefreshCookie(loginRes.headers["set-cookie"]);

    const logoutRes = await request(app)
      .post("/api/v1/auth/logout")
      .set("Authorization", `Bearer ${activeToken}`)
      .set("Cookie", activeCookie);
    expect(logoutRes.status).toBe(200);

    const meAfterLogout = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${activeToken}`);
    expect(meAfterLogout.status).toBe(401);

    expect(secondAccessToken).toBeTruthy();
  });

  it("rejects expired access and refresh tokens cleanly", async () => {
    const { app, repo } = setupTestHarness();

    const regRes = await request(app).post("/api/v1/auth/register").send({
      fullName: "Amina Rahman",
      email: "amina@example.com",
      password: "StrongPassword1!",
    });
    const userId = regRes.body.data.user.id as string;
    const sessions = await repo.listActiveSessionsForUser(userId);
    const session = sessions[0]!;

    const expiredAccess = signAccessToken(
      {
        sub: userId,
        sid: session.id,
        capabilities: { learner: true, teacher: false },
        adminRole: "none",
        isEmailVerified: false,
      },
      "-10s",
    );

    const meRes = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${expiredAccess.token}`);
    expect(meRes.status).toBe(401);
    expect(meRes.body.error.code).toBe("TOKEN_EXPIRED");

    const expiredRefresh = signRefreshToken(
      {
        sub: userId,
        sid: session.id,
        familyId: session.familyId,
      },
      "-10s",
    );

    const refreshRes = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", `${REFRESH_COOKIE_NAME}=${expiredRefresh.token}`);
    expect(refreshRes.status).toBe(401);
    expect(refreshRes.body.error.code).toBe("REFRESH_TOKEN_EXPIRED");
  });

  it("completes password reset flow, revokes prior sessions, and prevents enumeration", async () => {
    const { app, notifier } = setupTestHarness();

    const regRes = await request(app).post("/api/v1/auth/register").send({
      fullName: "Amina Rahman",
      email: "amina@example.com",
      password: "StrongPassword1!",
    });
    const preResetAccessToken = regRes.body.data.accessToken as string;

    // Non-existent email returns same generic 200
    const unknownForgot = await request(app).post("/api/v1/auth/forgot-password").send({
      email: "missing@example.com",
    });
    expect(unknownForgot.status).toBe(200);
    expect(notifier.resets).toHaveLength(0);

    // Real user triggers reset token
    const forgotRes = await request(app).post("/api/v1/auth/forgot-password").send({
      email: "amina@example.com",
    });
    expect(forgotRes.status).toBe(200);
    expect(notifier.resets).toHaveLength(1);

    const resetToken = notifier.resets[0]!.rawToken;
    const resetRes = await request(app).post("/api/v1/auth/reset-password").send({
      token: resetToken,
      newPassword: "NewStrongPassword2!",
    });
    expect(resetRes.status).toBe(200);

    // Prior session invalidated
    const oldSessionMe = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${preResetAccessToken}`);
    expect(oldSessionMe.status).toBe(401);

    // Old password rejected, new password succeeds
    const oldLogin = await request(app).post("/api/v1/auth/login").send({
      email: "amina@example.com",
      password: "StrongPassword1!",
    });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app).post("/api/v1/auth/login").send({
      email: "amina@example.com",
      password: "NewStrongPassword2!",
    });
    expect(newLogin.status).toBe(200);

    // Reset token cannot be reused
    const reuseReset = await request(app).post("/api/v1/auth/reset-password").send({
      token: resetToken,
      newPassword: "AnotherStrongPassword3!",
    });
    expect(reuseReset.status).toBe(400);
  });

  it("enforces RBAC capability/admin separation and safe profile updates", async () => {
    const { app, repo } = setupTestHarness();

    const regRes = await request(app).post("/api/v1/auth/register").send({
      fullName: "Amina Rahman",
      email: "amina@example.com",
      password: "StrongPassword1!",
    });
    const learnerToken = regRes.body.data.accessToken as string;
    const userId = regRes.body.data.user.id as string;

    // Learner cannot access teacher or admin routes
    const teacherDenied = await request(app)
      .get("/api/v1/users/teacher-check")
      .set("Authorization", `Bearer ${learnerToken}`);
    expect(teacherDenied.status).toBe(403);
    expect(teacherDenied.body.error.code).toBe("FORBIDDEN_CAPABILITY");

    const adminDenied = await request(app)
      .get("/api/v1/users/admin-check")
      .set("Authorization", `Bearer ${learnerToken}`);
    expect(adminDenied.status).toBe(403);
    expect(adminDenied.body.error.code).toBe("ADMIN_REQUIRED");

    // Profile update rejects privilege escalation fields
    const escalatePatch = await request(app)
      .patch("/api/v1/users/me")
      .set("Authorization", `Bearer ${learnerToken}`)
      .send({ adminRole: "admin" });
    expect(escalatePatch.status).toBe(400);

    // Allowed profile update succeeds
    const validPatch = await request(app)
      .patch("/api/v1/users/me")
      .set("Authorization", `Bearer ${learnerToken}`)
      .send({
        fullName: "Amina S. Rahman",
        headline: "Full-Stack Developer",
        bio: "Learning distributed systems.",
      });
    expect(validPatch.status).toBe(200);
    expect(validPatch.body.data.user.fullName).toBe("Amina S. Rahman");
    expect(validPatch.body.data.user.headline).toBe("Full-Stack Developer");

    // Simulate out-of-band approved teacher capability + separate admin user
    const userRecord = repo.users.get(userId)!;
    userRecord.capabilities.teacher = true;
    userRecord.teacherStatus = "approved";

    const teacherAllowed = await request(app)
      .get("/api/v1/users/teacher-check")
      .set("Authorization", `Bearer ${learnerToken}`);
    expect(teacherAllowed.status).toBe(200);
    expect(teacherAllowed.body.data.authorized).toBe(true);

    // Still not admin!
    const stillNotAdmin = await request(app)
      .get("/api/v1/users/admin-check")
      .set("Authorization", `Bearer ${learnerToken}`);
    expect(stillNotAdmin.status).toBe(403);

    // Grant admin role out-of-band and verify admin route
    userRecord.adminRole = "admin";
    const adminAllowed = await request(app)
      .get("/api/v1/users/admin-check")
      .set("Authorization", `Bearer ${learnerToken}`);
    expect(adminAllowed.status).toBe(200);
    expect(adminAllowed.body.data.adminRole).toBe("admin");
  });

  it("enforces auth endpoint rate limiting against brute-force requests", async () => {
    const { app } = setupTestHarness(3);
    const appWithIp = express();
    appWithIp.use(app);

    for (let i = 0; i < 3; i++) {
      const res = await request(appWithIp).post("/api/v1/auth/login").send({
        email: "amina@example.com",
        password: "WrongPassword1!",
      });
      expect(res.status).toBe(401);
    }

    const blocked = await request(appWithIp).post("/api/v1/auth/login").send({
      email: "amina@example.com",
      password: "WrongPassword1!",
    });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe("RATE_LIMIT_EXCEEDED");
  });

  it("supports phone, timezone, language, theme, avatar upload/remove, session others revocation, and accurate MFA backup codes", async () => {
    const { app } = setupTestHarness();

    const regRes = await request(app).post("/api/v1/auth/register").send({
      fullName: "Amina Rahman",
      email: "amina-prefs@example.com",
      password: "StrongPassword1!",
    });
    expect(regRes.status).toBe(201);
    const token1 = regRes.body.data.accessToken as string;

    // 1. Update regional, language, theme, notification preferences & phone
    const badTz = await request(app)
      .patch("/api/v1/users/me")
      .set("Authorization", `Bearer ${token1}`)
      .send({ timezone: "Mars/Olympus_Mons" });
    expect(badTz.status).toBe(400);

    const prefsRes = await request(app)
      .patch("/api/v1/users/me")
      .set("Authorization", `Bearer ${token1}`)
      .send({
        phone: "+91 98765 43210",
        timezone: "Asia/Kolkata",
        preferredLanguage: "hi",
        themePreference: "dark",
        notificationPreferences: { emailAnnouncements: false, securityAlerts: true },
      });
    expect(prefsRes.status).toBe(200);
    expect(prefsRes.body.data.user.phone).toBe("+91 98765 43210");
    expect(prefsRes.body.data.user.timezone).toBe("Asia/Kolkata");
    expect(prefsRes.body.data.user.preferredLanguage).toBe("hi");
    expect(prefsRes.body.data.user.themePreference).toBe("dark");
    expect(prefsRes.body.data.user.notificationPreferences.emailAnnouncements).toBe(false);

    // 2. Upload real PNG avatar, verify served bytes, reject fake bytes, and remove
    const validPng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44,
      0x52,
    ]);
    const badUpload = await request(app)
      .post("/api/v1/users/me/avatar")
      .set("Authorization", `Bearer ${token1}`)
      .attach("avatar", Buffer.from("not-an-image-payload"), {
        filename: "fake.png",
        contentType: "image/png",
      });
    expect(badUpload.status).toBe(400);

    const uploadRes = await request(app)
      .post("/api/v1/users/me/avatar")
      .set("Authorization", `Bearer ${token1}`)
      .attach("avatar", validPng, { filename: "avatar.png", contentType: "image/png" });
    expect(uploadRes.status).toBe(200);
    const avatarUrl = uploadRes.body.data.user.avatarUrl as string;
    expect(avatarUrl).toMatch(/^\/api\/v1\/users\/avatars\/.+\.png$/);

    const fetchedAvatar = await request(app).get(avatarUrl);
    expect(fetchedAvatar.status).toBe(200);
    expect(fetchedAvatar.headers["content-type"]).toContain("image/png");

    const removedAvatar = await request(app)
      .delete("/api/v1/users/me/avatar")
      .set("Authorization", `Bearer ${token1}`);
    expect(removedAvatar.status).toBe(200);
    expect(removedAvatar.body.data.user.avatarUrl).toBeNull();

    // 3. Create 2nd session & verify DELETE /auth/sessions/others keeps current while revoking session 1
    const login2 = await request(app)
      .post("/api/v1/auth/login")
      .set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36")
      .send({
        email: "amina-prefs@example.com",
        password: "StrongPassword1!",
      });
    expect(login2.status).toBe(200);
    const token2 = login2.body.data.accessToken as string;

    const listBefore = await request(app)
      .get("/api/v1/auth/sessions")
      .set("Authorization", `Bearer ${token2}`);
    expect(listBefore.status).toBe(200);
    expect(listBefore.body.data.sessions).toHaveLength(2);

    const revokeOthers = await request(app)
      .delete("/api/v1/auth/sessions/others")
      .set("Authorization", `Bearer ${token2}`);
    expect(revokeOthers.status).toBe(200);

    const listAfter = await request(app)
      .get("/api/v1/auth/sessions")
      .set("Authorization", `Bearer ${token2}`);
    expect(listAfter.status).toBe(200);
    expect(listAfter.body.data.sessions).toHaveLength(1);
    expect(listAfter.body.data.sessions[0].isCurrent).toBe(true);

    const revokedToken1Check = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${token1}`);
    expect(revokedToken1Check.status).toBe(401);

    // 4. MFA setup emits no fake backup codes; enableMfa issues working single-use backup code
    const setupRes = await request(app)
      .post("/api/v1/auth/mfa/setup")
      .set("Authorization", `Bearer ${token2}`);
    expect(setupRes.status).toBe(200);
    expect(setupRes.body.data.backupCodes).toEqual([]);
    const secret = setupRes.body.data.secret as string;

    const enableRes = await request(app)
      .post("/api/v1/auth/mfa/enable")
      .set("Authorization", `Bearer ${token2}`)
      .send({ code: generateTotpCode(secret) });
    expect(enableRes.status).toBe(200);
    const issuedBackupCodes = enableRes.body.data.backupCodes as string[];
    expect(issuedBackupCodes.length).toBeGreaterThan(0);

    const backupLogin = await request(app).post("/api/v1/auth/login").send({
      email: "amina-prefs@example.com",
      password: "StrongPassword1!",
      totpCode: issuedBackupCodes[0],
    });
    expect(backupLogin.status).toBe(200);
    expect(backupLogin.body.data.accessToken).toBeTruthy();
  });

  it("allows direct teacher signup when role=teacher while keeping adminRole strict", async () => {
    const { app } = setupTestHarness();

    const teacherReg = await request(app).post("/api/v1/auth/register").send({
      fullName: "Prof. Priya Nair",
      email: "priya.teacher@example.com",
      password: "StrongPassword1!",
      role: "teacher",
    });

    expect(teacherReg.status).toBe(201);
    expect(teacherReg.body.data.user.capabilities).toEqual({ learner: true, teacher: true });
    expect(teacherReg.body.data.user.teacherStatus).toBe("approved");
    expect(teacherReg.body.data.user.adminRole).toBe("none");

    const token = teacherReg.body.data.accessToken as string;
    const profileRes = await request(app)
      .get("/api/v1/teachers/me/profile")
      .set("Authorization", `Bearer ${token}`);
    expect(profileRes.status).toBe(200);
    expect(profileRes.body.data.teacherProfile.displayName).toBe("Prof. Priya Nair");
  }, 15_000);
});
