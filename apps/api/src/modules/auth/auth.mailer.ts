import type { TeacherApplicationStatus } from "@skillsphere/shared-types";
import { logger } from "../../config/logger.js";

export interface AuthTokenDispatchPayload {
  userId: string;
  email: string;
  fullName: string;
  rawToken: string;
  expiresAt: Date;
}

export interface TeacherApplicationStatusNotification {
  userId: string;
  applicationId: string;
  email: string;
  fullName: string;
  status: TeacherApplicationStatus;
  notes?: string;
}

export interface AuthNotificationSender {
  sendEmailVerification(payload: AuthTokenDispatchPayload): Promise<void>;
  sendPasswordReset(payload: AuthTokenDispatchPayload): Promise<void>;
  sendTeacherApplicationStatus?(payload: TeacherApplicationStatusNotification): Promise<void>;
}

/**
 * Default notification adapter: logs safe delivery metadata only (never logs raw tokens).
 * Ready to be swapped for an SMTP/transactional email provider in production.
 */
export class LoggingAuthNotificationSender implements AuthNotificationSender {
  public async sendEmailVerification(payload: AuthTokenDispatchPayload): Promise<void> {
    logger.info(
      {
        event: "auth.email_verification_dispatched",
        userId: payload.userId,
        emailDomain: payload.email.split("@")[1] ?? "unknown",
        expiresAt: payload.expiresAt.toISOString(),
      },
      "Email verification dispatched",
    );
  }

  public async sendPasswordReset(payload: AuthTokenDispatchPayload): Promise<void> {
    logger.info(
      {
        event: "auth.password_reset_dispatched",
        userId: payload.userId,
        emailDomain: payload.email.split("@")[1] ?? "unknown",
        expiresAt: payload.expiresAt.toISOString(),
      },
      "Password reset dispatched",
    );
  }

  public async sendTeacherApplicationStatus(
    payload: TeacherApplicationStatusNotification,
  ): Promise<void> {
    logger.info(
      {
        event: "teacher_application.status_notification",
        userId: payload.userId,
        applicationId: payload.applicationId,
        status: payload.status,
      },
      "Teacher application status notification dispatched",
    );
  }
}
