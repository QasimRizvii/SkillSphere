import crypto from "node:crypto";
import type { AdminPermission, AdminRole, UserCapabilities } from "@skillsphere/shared-types";
import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env.js";
import { AppError } from "./appError.js";

export interface AccessTokenClaims {
  sub: string;
  sid: string;
  capabilities: UserCapabilities;
  adminRole: AdminRole;
  adminPermissions?: AdminPermission[];
  isEmailVerified: boolean;
  tokenType: "access";
  jti: string;
}

export interface RefreshTokenClaims {
  sub: string;
  sid: string;
  familyId: string;
  tokenType: "refresh";
  jti: string;
}

function parseDurationToSeconds(duration: string, fallbackSeconds: number): number {
  const match = /^(\d+)([smhd])$/.exec(duration.trim());
  if (!match) {
    return fallbackSeconds;
  }
  const amount = Number(match[1]);
  const unit = match[2];
  switch (unit) {
    case "s":
      return amount;
    case "m":
      return amount * 60;
    case "h":
      return amount * 3600;
    case "d":
      return amount * 86400;
    default:
      return fallbackSeconds;
  }
}

export function getAccessTokenTtlSeconds(): number {
  return parseDurationToSeconds(env.JWT_ACCESS_EXPIRES_IN, 900);
}

export function getRefreshTokenTtlSeconds(): number {
  return parseDurationToSeconds(env.JWT_REFRESH_EXPIRES_IN, 7 * 86400);
}

export function signAccessToken(
  input: Omit<AccessTokenClaims, "tokenType" | "jti">,
  expiresIn: SignOptions["expiresIn"] = env.JWT_ACCESS_EXPIRES_IN as SignOptions["expiresIn"],
): { token: string; expiresInSeconds: number; jti: string } {
  const jti = crypto.randomUUID();
  const payload: AccessTokenClaims = {
    ...input,
    tokenType: "access",
    jti,
  };

  const token = jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    algorithm: "HS256",
    expiresIn,
    issuer: "skillsphere-api",
    audience: "skillsphere-web",
  });

  return {
    token,
    expiresInSeconds: getAccessTokenTtlSeconds(),
    jti,
  };
}

export function verifyAccessToken(token: string): AccessTokenClaims {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      algorithms: ["HS256"],
      issuer: "skillsphere-api",
      audience: "skillsphere-web",
    });

    if (typeof decoded !== "object" || decoded === null || decoded.tokenType !== "access") {
      throw new AppError("Invalid access token", 401, "INVALID_TOKEN");
    }

    return decoded as AccessTokenClaims;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    if (error instanceof jwt.TokenExpiredError) {
      throw new AppError("Access token has expired", 401, "TOKEN_EXPIRED");
    }
    throw new AppError("Invalid access token", 401, "INVALID_TOKEN");
  }
}

export function signRefreshToken(
  input: Omit<RefreshTokenClaims, "tokenType" | "jti">,
  expiresIn: SignOptions["expiresIn"] = env.JWT_REFRESH_EXPIRES_IN as SignOptions["expiresIn"],
): { token: string; jti: string; expiresAt: Date } {
  const jti = crypto.randomUUID();
  const payload: RefreshTokenClaims = {
    ...input,
    tokenType: "refresh",
    jti,
  };

  const token = jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    algorithm: "HS256",
    expiresIn,
    issuer: "skillsphere-api",
    audience: "skillsphere-web",
  });

  const expiresAt = new Date(Date.now() + getRefreshTokenTtlSeconds() * 1000);
  return { token, jti, expiresAt };
}

export function verifyRefreshToken(token: string): RefreshTokenClaims {
  try {
    const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET, {
      algorithms: ["HS256"],
      issuer: "skillsphere-api",
      audience: "skillsphere-web",
    });

    if (typeof decoded !== "object" || decoded === null || decoded.tokenType !== "refresh") {
      throw new AppError("Invalid refresh token", 401, "INVALID_REFRESH_TOKEN");
    }

    return decoded as RefreshTokenClaims;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    if (error instanceof jwt.TokenExpiredError) {
      throw new AppError("Refresh token has expired", 401, "REFRESH_TOKEN_EXPIRED");
    }
    throw new AppError("Invalid refresh token", 401, "INVALID_REFRESH_TOKEN");
  }
}

export function generateOpaqueToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashTokenSecret(rawToken: string): string {
  return crypto.createHmac("sha256", env.SESSION_SECRET).update(rawToken).digest("hex");
}
