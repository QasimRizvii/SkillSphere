import crypto from "node:crypto";
import {
  type AdminRole,
  isPrivilegedAdminRole,
  type PaginatedResult,
  type PlatformSettingsDto,
  type TeacherApplicationDto,
  type TeacherApplicationMePayload,
  type TeacherProfileDto,
  type VerificationDocumentType,
} from "@skillsphere/shared-types";
import type {
  AdminReviewActionInput,
  AdminTeacherApplicationsQuery,
  UpsertTeacherApplicationInput,
} from "@skillsphere/validation";
import { AppError } from "../../utils/appError.js";
import {
  type DocumentStorageProvider,
  MAX_DOCUMENTS_PER_APPLICATION,
  validateUploadedDocument,
} from "../../utils/documentStorage.js";
import type { AuthNotificationSender } from "../auth/auth.mailer.js";
import type { IAuthRepository } from "../auth/auth.repository.js";
import type { NotificationDispatcher } from "../../utils/notificationDispatcher.js";
import {
  type ITeacherRepository,
  toTeacherApplicationDto,
  toTeacherProfileDto,
} from "./teacher.repository.js";

const EDITABLE_STATUSES = new Set(["draft", "changes_requested"]);
const REVIEWABLE_STATUSES = new Set(["submitted", "under_review", "changes_requested"]);

export class TeacherService {
  private platformSettingsProvider?: () => Promise<PlatformSettingsDto>;
  private notifications?: NotificationDispatcher;

  constructor(
    private readonly teacherRepo: ITeacherRepository,
    private readonly authRepo: IAuthRepository,
    private readonly storage: DocumentStorageProvider,
    private readonly notifier: AuthNotificationSender,
  ) {}

  public setRuntimeIntegrations(opts: {
    platformSettingsProvider?: () => Promise<PlatformSettingsDto>;
    notifications?: NotificationDispatcher;
  }): void {
    this.platformSettingsProvider = opts.platformSettingsProvider;
    this.notifications = opts.notifications;
  }

  private async requireVerifiedLearner(userId: string) {
    const user = await this.authRepo.findUserById(userId);
    if (!user) {
      throw new AppError("User account not found", 404, "USER_NOT_FOUND");
    }
    if (!user.capabilities.learner) {
      throw new AppError("Learner capability is required to apply", 403, "FORBIDDEN_CAPABILITY");
    }
    if (!user.isEmailVerified) {
      throw new AppError(
        "Please verify your email address before creating or submitting a teacher application",
        403,
        "EMAIL_NOT_VERIFIED",
      );
    }
    return user;
  }

  public async getMyApplication(userId: string): Promise<TeacherApplicationMePayload> {
    const [application, profile] = await Promise.all([
      this.teacherRepo.findApplicationByUserId(userId),
      this.teacherRepo.findTeacherProfileByUserId(userId),
    ]);

    return {
      application: application ? toTeacherApplicationDto(application) : null,
      teacherProfile: profile ? toTeacherProfileDto(profile) : null,
    };
  }

  public async upsertMyApplication(
    userId: string,
    input: UpsertTeacherApplicationInput,
  ): Promise<TeacherApplicationDto> {
    await this.requireVerifiedLearner(userId);

    const existing = await this.teacherRepo.findApplicationByUserId(userId);
    const now = new Date();

    if (!existing) {
      const created = await this.teacherRepo.createApplication(userId, input, {
        action: "created",
        actorId: userId,
        note: "Draft teacher application created",
        createdAt: now,
      });

      await this.teacherRepo.createAuditLog({
        actorId: userId,
        action: "teacher_application.created",
        targetType: "teacherApplication",
        targetId: created.id,
        metadata: { status: created.status },
      });

      return toTeacherApplicationDto(created);
    }

    if (!EDITABLE_STATUSES.has(existing.status)) {
      throw new AppError(
        `Application cannot be edited while status is '${existing.status}'`,
        409,
        "APPLICATION_LOCKED",
      );
    }

    const updated = await this.teacherRepo.updateApplication(existing.id, input, {
      action: "updated",
      actorId: userId,
      note: "Teacher application details updated",
      createdAt: now,
    });

    if (!updated) {
      throw new AppError("Teacher application not found", 404, "APPLICATION_NOT_FOUND");
    }

    await this.teacherRepo.createAuditLog({
      actorId: userId,
      action: "teacher_application.updated",
      targetType: "teacherApplication",
      targetId: updated.id,
      metadata: { status: updated.status },
    });

    return toTeacherApplicationDto(updated);
  }

  public async uploadDocument(
    userId: string,
    file: Express.Multer.File | undefined,
    documentType: VerificationDocumentType,
  ): Promise<TeacherApplicationDto> {
    await this.requireVerifiedLearner(userId);

    if (!file) {
      throw new AppError("Verification document file is required", 400, "FILE_REQUIRED");
    }

    const existing = await this.teacherRepo.findApplicationByUserId(userId);
    if (!existing) {
      throw new AppError(
        "Save your application draft before uploading verification documents",
        400,
        "APPLICATION_DRAFT_REQUIRED",
      );
    }

    if (!EDITABLE_STATUSES.has(existing.status)) {
      throw new AppError(
        `Documents cannot be uploaded while application status is '${existing.status}'`,
        409,
        "APPLICATION_LOCKED",
      );
    }

    if (existing.documents.length >= MAX_DOCUMENTS_PER_APPLICATION) {
      throw new AppError(
        `Maximum of ${MAX_DOCUMENTS_PER_APPLICATION} verification documents allowed`,
        400,
        "MAX_DOCUMENTS_EXCEEDED",
      );
    }

    const validated = validateUploadedDocument(file);
    const storageKey = await this.storage.saveDocument({
      buffer: file.buffer,
      extension: validated.extension,
    });

    const documentId = crypto.randomUUID();
    const now = new Date();
    const updated = await this.teacherRepo.addDocument(
      existing.id,
      {
        documentId,
        originalName: validated.sanitizedOriginalName,
        mimeType: validated.detectedMimeType,
        sizeBytes: file.size,
        storageKey,
        documentType,
        uploadedAt: now,
      },
      {
        action: "document_uploaded",
        actorId: userId,
        note: `Uploaded ${documentType}: ${validated.sanitizedOriginalName}`,
        createdAt: now,
      },
    );

    if (!updated) {
      await this.storage.deleteDocument(storageKey);
      throw new AppError("Teacher application not found", 404, "APPLICATION_NOT_FOUND");
    }

    await this.teacherRepo.createAuditLog({
      actorId: userId,
      action: "teacher_application.document_uploaded",
      targetType: "teacherApplication",
      targetId: updated.id,
      metadata: {
        documentId,
        documentType,
        mimeType: validated.detectedMimeType,
        sizeBytes: file.size,
      },
    });

    return toTeacherApplicationDto(updated);
  }

  public async removeDocument(userId: string, documentId: string): Promise<TeacherApplicationDto> {
    await this.requireVerifiedLearner(userId);

    const existing = await this.teacherRepo.findApplicationByUserId(userId);
    if (!existing) {
      throw new AppError("Teacher application not found", 404, "APPLICATION_NOT_FOUND");
    }

    if (!EDITABLE_STATUSES.has(existing.status)) {
      throw new AppError(
        `Documents cannot be removed while application status is '${existing.status}'`,
        409,
        "APPLICATION_LOCKED",
      );
    }

    const targetDoc = existing.documents.find((d) => d.documentId === documentId);
    if (!targetDoc) {
      throw new AppError("Verification document not found", 404, "DOCUMENT_NOT_FOUND");
    }

    const updated = await this.teacherRepo.removeDocument(existing.id, documentId, {
      action: "document_removed",
      actorId: userId,
      note: `Removed document: ${targetDoc.originalName}`,
      createdAt: new Date(),
    });

    await this.storage.deleteDocument(targetDoc.storageKey);

    await this.teacherRepo.createAuditLog({
      actorId: userId,
      action: "teacher_application.document_removed",
      targetType: "teacherApplication",
      targetId: existing.id,
      metadata: { documentId },
    });

    return toTeacherApplicationDto(updated ?? existing);
  }

  public async submitMyApplication(userId: string): Promise<TeacherApplicationDto> {
    if (this.platformSettingsProvider) {
      const settings = await this.platformSettingsProvider();
      if (!settings.allowTeacherApplications) {
        throw new AppError(
          "Educator applications are temporarily paused by platform administration.",
          403,
          "TEACHER_APPLICATIONS_DISABLED",
        );
      }
    }
    const user = await this.requireVerifiedLearner(userId);

    const existing = await this.teacherRepo.findApplicationByUserId(userId);
    if (!existing) {
      throw new AppError(
        "Save your application details before submitting",
        400,
        "APPLICATION_NOT_FOUND",
      );
    }

    if (!EDITABLE_STATUSES.has(existing.status)) {
      throw new AppError(
        `Application cannot be submitted from status '${existing.status}'`,
        409,
        "APPLICATION_LOCKED",
      );
    }

    if (existing.qualifications.length === 0 && existing.experience.length === 0) {
      throw new AppError(
        "Add at least one qualification or teaching experience entry before submitting",
        400,
        "INCOMPLETE_APPLICATION",
      );
    }

    if (existing.documents.length === 0) {
      throw new AppError(
        "Upload at least one verification document before submitting",
        400,
        "DOCUMENT_REQUIRED",
      );
    }

    const submittedAt = new Date();
    const submitted = await this.teacherRepo.submitApplication(existing.id, userId, submittedAt, {
      action: "submitted",
      actorId: userId,
      note: "Application submitted for administrative review",
      createdAt: submittedAt,
    });

    if (!submitted) {
      throw new AppError("Teacher application not found", 404, "APPLICATION_NOT_FOUND");
    }

    await this.teacherRepo.createAuditLog({
      actorId: userId,
      action: "teacher_application.submitted",
      targetType: "teacherApplication",
      targetId: submitted.id,
      metadata: { documentCount: submitted.documents.length },
    });

    await this.notifier.sendTeacherApplicationStatus?.({
      userId: user.id,
      applicationId: submitted.id,
      email: user.email,
      fullName: user.fullName,
      status: "submitted",
    });

    await this.notifications?.notifyAdminsAndOwners({
      type: "moderation",
      title: `New teacher application: ${user.fullName}`,
      body: "An educator onboarding application is ready for review.",
      link: "/owner",
    });

    return toTeacherApplicationDto(submitted);
  }

  public async downloadDocument(
    applicationId: string,
    documentId: string,
    actor: { userId: string; adminRole: AdminRole },
  ): Promise<{
    buffer: Buffer;
    mimeType: string;
    originalName: string;
  }> {
    const application = await this.teacherRepo.findApplicationById(applicationId);
    if (!application) {
      throw new AppError("Teacher application not found", 404, "APPLICATION_NOT_FOUND");
    }

    const isOwner = application.userId === actor.userId;
    const isAdmin = isPrivilegedAdminRole(actor.adminRole);
    if (!isOwner && !isAdmin) {
      throw new AppError("Not authorized to access this verification document", 403, "FORBIDDEN");
    }

    const doc = application.documents.find((item) => item.documentId === documentId);
    if (!doc) {
      throw new AppError("Verification document not found", 404, "DOCUMENT_NOT_FOUND");
    }

    const buffer = await this.storage.readDocument(doc.storageKey);
    return {
      buffer,
      mimeType: doc.mimeType,
      originalName: doc.originalName,
    };
  }

  public async listApplicationsAdmin(
    query: AdminTeacherApplicationsQuery,
  ): Promise<PaginatedResult<TeacherApplicationDto>> {
    return this.teacherRepo.listApplications(query);
  }

  public async getApplicationAdmin(applicationId: string): Promise<{
    application: TeacherApplicationDto;
    teacherProfile: TeacherProfileDto | null;
  }> {
    const application = await this.teacherRepo.findApplicationById(applicationId);
    if (!application) {
      throw new AppError("Teacher application not found", 404, "APPLICATION_NOT_FOUND");
    }

    const profile = await this.teacherRepo.findTeacherProfileByUserId(application.userId);
    return {
      application: toTeacherApplicationDto(application),
      teacherProfile: profile ? toTeacherProfileDto(profile) : null,
    };
  }

  public async reviewApplicationAdmin(
    applicationId: string,
    adminId: string,
    input: AdminReviewActionInput,
  ): Promise<{
    application: TeacherApplicationDto;
    teacherProfile: TeacherProfileDto | null;
  }> {
    const application = await this.teacherRepo.findApplicationById(applicationId);
    if (!application) {
      throw new AppError("Teacher application not found", 404, "APPLICATION_NOT_FOUND");
    }

    if (!REVIEWABLE_STATUSES.has(application.status)) {
      throw new AppError(
        `Application in status '${application.status}' cannot be reviewed`,
        409,
        "INVALID_APPLICATION_STATE",
      );
    }

    const applicant = await this.authRepo.findUserById(application.userId);
    if (!applicant) {
      throw new AppError("Applicant user account not found", 404, "USER_NOT_FOUND");
    }

    const now = new Date();
    let result: Awaited<ReturnType<ITeacherRepository["applyAdminDecision"]>> = null;

    if (input.action === "start_review") {
      if (application.status !== "submitted") {
        throw new AppError(
          "Only submitted applications can be moved to under_review",
          409,
          "INVALID_APPLICATION_STATE",
        );
      }

      result = await this.teacherRepo.applyAdminDecision({
        applicationId: application.id,
        userId: application.userId,
        adminId,
        nextStatus: "under_review",
        nextUserTeacherStatus: "pending",
        grantTeacherCapability: false,
        reviewNotes: input.notes || application.reviewNotes,
        rejectionReason: "",
        reviewedAt: null,
        historyEntry: {
          action: "start_review",
          actorId: adminId,
          note: input.notes || "Application moved to under review",
          createdAt: now,
        },
      });
    } else if (input.action === "approve") {
      const qualSummary = application.qualifications
        .map((q) => `${q.title} (${q.institution}, ${q.year})`)
        .join("; ");

      result = await this.teacherRepo.applyAdminDecision({
        applicationId: application.id,
        userId: application.userId,
        adminId,
        nextStatus: "approved",
        nextUserTeacherStatus: "approved",
        grantTeacherCapability: true,
        reviewNotes: input.notes || "Application approved",
        rejectionReason: "",
        reviewedAt: now,
        historyEntry: {
          action: "approve",
          actorId: adminId,
          note: input.notes || "Approved by administrator",
          createdAt: now,
        },
        teacherProfileInput: {
          displayName: applicant.fullName,
          headline: application.headline,
          bio: application.bio,
          expertiseAreas: application.expertiseAreas,
          languages: application.languages,
          qualificationsSummary: qualSummary,
          approvedAt: now,
        },
      });
    } else if (input.action === "request_changes") {
      result = await this.teacherRepo.applyAdminDecision({
        applicationId: application.id,
        userId: application.userId,
        adminId,
        nextStatus: "changes_requested",
        nextUserTeacherStatus: "changes_requested",
        grantTeacherCapability: false,
        reviewNotes: input.notes,
        rejectionReason: "",
        reviewedAt: now,
        historyEntry: {
          action: "request_changes",
          actorId: adminId,
          note: input.notes,
          createdAt: now,
        },
      });
    } else {
      result = await this.teacherRepo.applyAdminDecision({
        applicationId: application.id,
        userId: application.userId,
        adminId,
        nextStatus: "rejected",
        nextUserTeacherStatus: "rejected",
        grantTeacherCapability: false,
        reviewNotes: input.notes,
        rejectionReason: input.notes,
        reviewedAt: now,
        historyEntry: {
          action: "reject",
          actorId: adminId,
          note: input.notes,
          createdAt: now,
        },
      });
    }

    if (!result) {
      throw new AppError("Failed to persist application review", 500, "REVIEW_FAILED");
    }

    await this.teacherRepo.createAuditLog({
      actorId: adminId,
      action: `teacher_application.${input.action}`,
      targetType: "teacherApplication",
      targetId: result.application.id,
      metadata: {
        applicantUserId: result.application.userId,
        nextStatus: result.application.status,
      },
    });

    await this.notifier.sendTeacherApplicationStatus?.({
      userId: applicant.id,
      applicationId: result.application.id,
      email: applicant.email,
      fullName: applicant.fullName,
      status: result.application.status,
      notes: input.notes,
    });

    await this.notifications?.notifyUsers([
      {
        userId: applicant.id,
        type: "moderation",
        title: `Teacher application: ${result.application.status.replace("_", " ")}`,
        body:
          input.notes || `Your educator application status is now ${result.application.status}.`,
        link: "/teach/apply",
      },
    ]);

    return {
      application: toTeacherApplicationDto(result.application),
      teacherProfile: result.teacherProfile ? toTeacherProfileDto(result.teacherProfile) : null,
    };
  }

  public async getTeacherProfile(userId: string): Promise<TeacherProfileDto> {
    const profile = await this.teacherRepo.findTeacherProfileByUserId(userId);
    if (profile && profile.isVerifiedEducator) {
      return toTeacherProfileDto(profile);
    }

    const user = await this.authRepo.findUserById(userId);
    if (user && user.capabilities.teacher && user.teacherStatus === "approved") {
      return {
        id: user.id,
        userId: user.id,
        displayName: user.fullName,
        headline: user.headline || "SkillSphere Educator",
        bio: user.bio || "",
        expertiseAreas: [],
        languages: [user.preferredLanguage === "en" ? "English" : user.preferredLanguage],
        qualificationsSummary: "",
        isVerifiedEducator: true,
        customCommissionPercent: null,
        approvedAt: user.createdAt.toISOString(),
        createdAt: user.createdAt.toISOString(),
        updatedAt: user.updatedAt.toISOString(),
      };
    }

    throw new AppError("Verified educator profile not found", 404, "TEACHER_PROFILE_NOT_FOUND");
  }
}
