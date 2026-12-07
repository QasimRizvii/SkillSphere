import type { AdminPermission, AdminRole, UserCapabilities } from "@skillsphere/shared-types";
import "express";

export interface AuthRequestContext {
  userId: string;
  sessionId: string;
  capabilities: UserCapabilities;
  adminRole: AdminRole;
  adminPermissions: AdminPermission[];
  isEmailVerified: boolean;
}

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      auth?: AuthRequestContext;
    }
  }
}
