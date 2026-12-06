import {
  type AccountCapability,
  isOwnerAdminRole,
  isPrivilegedAdminRole,
} from "@skillsphere/shared-types";
import type { NextFunction, Request, Response } from "express";
import type { IAuthRepository } from "../modules/auth/auth.repository.js";
import { AppError } from "../utils/appError.js";
import { recordAuditEvent } from "../utils/securityAudit.js";
import { verifyAccessToken } from "../utils/tokens.js";

async function resolveBearerAuth(authRepo: IAuthRepository, req: Request) {
  const authHeader = req.header("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new AppError("Authentication required", 401, "UNAUTHORIZED");
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    throw new AppError("Authentication required", 401, "UNAUTHORIZED");
  }

  const claims = verifyAccessToken(token);
  const session = await authRepo.findSessionById(claims.sid);
  if (!session || session.userId !== claims.sub || session.revokedAt !== null) {
    throw new AppError("Session has been revoked", 401, "SESSION_REVOKED");
  }

  if (session.expiresAt <= new Date()) {
    throw new AppError("Session has expired", 401, "SESSION_EXPIRED");
  }

  const user = await authRepo.findUserById(claims.sub);
  if (!user) {
    throw new AppError("Account no longer exists", 401, "UNAUTHORIZED");
  }

  if (user.status !== "active") {
    throw new AppError("Account is not active", 403, "ACCOUNT_INACTIVE");
  }

  const now = new Date();
  if (now.getTime() - session.lastUsedAt.getTime() > 60_000) {
    void authRepo.touchSessionLastUsed(session.id, now).catch(() => {});
  }

  return {
    userId: user.id,
    sessionId: session.id,
    capabilities: { ...user.capabilities },
    adminRole: user.adminRole,
    isEmailVerified: user.isEmailVerified,
  };
}

export function createAuthMiddleware(authRepo: IAuthRepository) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      req.auth = await resolveBearerAuth(authRepo, req);
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function createOptionalAuthMiddleware(authRepo: IAuthRepository) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const authHeader = req.header("authorization");
    if (!authHeader) {
      next();
      return;
    }
    try {
      req.auth = await resolveBearerAuth(authRepo, req);
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function requireCapability(capability: AccountCapability) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new AppError("Authentication required", 401, "UNAUTHORIZED"));
      return;
    }

    if (!req.auth.capabilities[capability]) {
      next(
        new AppError(
          `Missing required '${capability}' account capability`,
          403,
          "FORBIDDEN_CAPABILITY",
        ),
      );
      return;
    }

    next();
  };
}

export function requireAdmin() {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new AppError("Authentication required", 401, "UNAUTHORIZED"));
      return;
    }

    if (!isPrivilegedAdminRole(req.auth.adminRole)) {
      void recordAuditEvent({
        actorId: req.auth.userId,
        actorRole: req.auth.adminRole,
        action: "security.unauthorized_admin_attempt",
        targetType: "route",
        targetId: `${req.method} ${req.originalUrl}`,
        status: "denied",
        ipAddress: req.ip ?? null,
        userAgent: req.header("user-agent") ?? null,
      });
      next(new AppError("Administrator privileges required", 403, "ADMIN_REQUIRED"));
      return;
    }

    next();
  };
}

export function requireOwner() {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new AppError("Authentication required", 401, "UNAUTHORIZED"));
      return;
    }

    if (!isOwnerAdminRole(req.auth.adminRole)) {
      void recordAuditEvent({
        actorId: req.auth.userId,
        actorRole: req.auth.adminRole,
        action: "security.unauthorized_owner_attempt",
        targetType: "route",
        targetId: `${req.method} ${req.originalUrl}`,
        status: "denied",
        ipAddress: req.ip ?? null,
        userAgent: req.header("user-agent") ?? null,
      });
      next(new AppError("Platform Owner privileges required", 403, "OWNER_REQUIRED"));
      return;
    }

    next();
  };
}

export function requireVerifiedEmail() {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new AppError("Authentication required", 401, "UNAUTHORIZED"));
      return;
    }

    if (!req.auth.isEmailVerified) {
      next(new AppError("Email verification is required", 403, "EMAIL_NOT_VERIFIED"));
      return;
    }

    next();
  };
}
