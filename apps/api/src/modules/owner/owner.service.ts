import {
  isOwnerAdminRole,
  type AdminRole,
  type CertificateVerificationDto,
  type ContactSubmissionDto,
  type CourseDetailDto,
  type CourseSummaryDto,
  type InstitutionalInquiryDto,
  type OwnerAuditLogDto,
  type OwnerBroadcastNotificationSummaryDto,
  type OwnerCertificateSummaryDto,
  type OwnerOverviewDto,
  type OwnerUserDetailDto,
  type OwnerUserSummaryDto,
  type PaginatedResult,
  type PlatformCmsStateDto,
  type PlatformSettingsDto,
  type PublicPlatformConfigDto,
  type TeacherAssessmentDto,
} from "@skillsphere/shared-types";
import type {
  AdminCoursesQuery,
  BroadcastNotificationInput,
  CreateContactSubmissionInput,
  CreateCourseInput,
  UpdateCertificateStatusInput,
  UpdateContactSubmissionInput,
  UpdateCourseCurriculumInput,
  UpdateCourseInput,
  UpdateInstitutionalInquiryInput,
  UpdatePlatformCmsInput,
  UpdatePlatformSettingsInput,
  UpdateUserEnrollmentStatusInput,
  UpdateUserRoleInput,
  UpdateUserStatusInput,
  UpsertAssessmentInput,
} from "@skillsphere/validation";
import { AppError } from "../../utils/appError.js";
import {
  type DocumentStorageProvider,
  validateUploadedCourseMedia,
  validateUploadedCourseThumbnail,
} from "../../utils/documentStorage.js";
import type { NotificationDispatcher } from "../../utils/notificationDispatcher.js";
import {
  queryAuditLogs,
  recordAuditEvent,
  type AuditEventStatus,
} from "../../utils/securityAudit.js";
import type { IAuthRepository } from "../auth/auth.repository.js";
import {
  type ICourseRepository,
  type StoredCourseRecord,
  computeCurriculumMetrics,
  slugifyText,
  toCourseDetailDto,
} from "../courses/course.repository.js";
import mongoose from "mongoose";
import {
  type ILearningRepository,
  toTeacherAssessmentDto,
} from "../learning/learning.repository.js";
import type { OwnerRepository } from "./owner.repository.js";

export class OwnerService {
  constructor(
    private readonly ownerRepo: OwnerRepository,
    private readonly authRepo: IAuthRepository,
    private readonly courseRepo: ICourseRepository,
    private readonly learningRepo: ILearningRepository,
    private readonly mediaStorage: DocumentStorageProvider,
    private readonly notifications: NotificationDispatcher,
  ) {}

  private async buildCourseDetail(course: StoredCourseRecord): Promise<CourseDetailDto> {
    const reviewSummary = await this.courseRepo.getCourseReviewSummary(
      course.id,
      course.ratingAverage,
      course.ratingCount,
    );
    return toCourseDetailDto(course, reviewSummary, { publicView: false });
  }

  private async ensureUniqueCourseSlug(baseTitle: string): Promise<string> {
    const base = slugifyText(baseTitle) || "course";
    let candidate = base;
    let suffix = 1;
    while (await this.courseRepo.findCourseBySlugOrId(candidate)) {
      suffix += 1;
      candidate = `${base}-${suffix}`;
    }
    return candidate;
  }

  public async getPublicPlatformConfig(): Promise<PublicPlatformConfigDto> {
    const [settings, cmsState] = await Promise.all([
      this.ownerRepo.getSettings(),
      this.ownerRepo.getCmsState(),
    ]);
    return {
      settings,
      cms: cmsState.published,
    };
  }

  public async submitContact(
    input: CreateContactSubmissionInput,
    meta: { ipAddress?: string; userAgent?: string },
  ): Promise<ContactSubmissionDto> {
    const saved = await this.ownerRepo.createContactSubmission(input);
    await recordAuditEvent({
      actorEmail: input.email,
      action: "contact.submitted",
      targetType: "contactSubmission",
      targetId: saved.id,
      status: "success",
      ipAddress: meta.ipAddress ?? null,
      userAgent: meta.userAgent ?? null,
      metadata: { category: input.category },
    });
    await this.notifications.notifyAdminsAndOwners({
      type: "support",
      title: `New support message from ${input.fullName}`,
      body: `${input.category}: ${input.message.slice(0, 140)}`,
      link: "/owner",
    });
    return saved;
  }

  public async getOverview(): Promise<OwnerOverviewDto> {
    return this.ownerRepo.getOverview();
  }

  public async listCourses(query: AdminCoursesQuery): Promise<PaginatedResult<CourseSummaryDto>> {
    return this.courseRepo.listAdminCourses(query);
  }

  public async getCourseDetail(courseId: string): Promise<CourseDetailDto> {
    const course = await this.courseRepo.findCourseById(courseId);
    if (!course) {
      throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    }
    const reviewSummary = await this.courseRepo.getCourseReviewSummary(
      course.id,
      course.ratingAverage,
      course.ratingCount,
    );
    return toCourseDetailDto(course, reviewSummary, { publicView: false });
  }

  public async createCourseDirect(
    actorId: string,
    input: CreateCourseInput,
  ): Promise<CourseDetailDto> {
    const category = await this.courseRepo.findCategoryById(input.categoryId);
    if (!category) {
      throw new AppError("Selected course category does not exist", 404, "CATEGORY_NOT_FOUND");
    }
    const slug = await this.ensureUniqueCourseSlug(input.title);
    const created = await this.courseRepo.createCourse({
      teacherId: actorId,
      teacherProfileId: null,
      slug,
      data: input,
    });
    await recordAuditEvent({
      actorId,
      action: "owner.course_created",
      targetType: "course",
      targetId: created.id,
      metadata: { title: created.title },
    });
    return this.buildCourseDetail(created);
  }

  public async updateCourseDirect(
    actorId: string,
    courseId: string,
    input: UpdateCourseInput,
  ): Promise<CourseDetailDto> {
    const existing = await this.courseRepo.findCourseById(courseId);
    if (!existing) {
      throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    }
    if (input.categoryId) {
      const cat = await this.courseRepo.findCategoryById(input.categoryId);
      if (!cat)
        throw new AppError("Selected course category does not exist", 404, "CATEGORY_NOT_FOUND");
    }
    const updated = await this.courseRepo.updateCourseMetadata(courseId, input);
    if (!updated) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    await recordAuditEvent({
      actorId,
      action: "owner.course_updated",
      targetType: "course",
      targetId: courseId,
      metadata: { title: updated.title },
    });
    return this.buildCourseDetail(updated);
  }

  public async updateCurriculumDirect(
    actorId: string,
    courseId: string,
    input: UpdateCourseCurriculumInput,
  ): Promise<CourseDetailDto> {
    const existing = await this.courseRepo.findCourseById(courseId);
    if (!existing) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");

    const cryptoMod = await import("node:crypto");
    const sections = [...input.sections]
      .sort((a, b) => a.order - b.order)
      .map((section, sIdx) => ({
        sectionId: section.sectionId ?? cryptoMod.randomUUID(),
        title: section.title,
        description: section.description ?? "",
        order: sIdx,
        lessons: [...section.lessons]
          .sort((a, b) => a.order - b.order)
          .map((lesson, lIdx) => ({
            lessonId: lesson.lessonId ?? cryptoMod.randomUUID(),
            title: lesson.title,
            description: lesson.description ?? "",
            type: lesson.type,
            durationMinutes: lesson.durationMinutes,
            isFreePreview: lesson.isFreePreview,
            isMandatory: lesson.isMandatory ?? true,
            mediaAssetKey: lesson.mediaAssetKey ?? null,
            order: lIdx,
          })),
      }));

    const metrics = computeCurriculumMetrics(sections);
    const updated = await this.courseRepo.updateCourseCurriculum(
      courseId,
      sections,
      metrics.totalDurationMinutes,
      metrics.totalLessons,
    );
    if (!updated) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");

    await recordAuditEvent({
      actorId,
      action: "owner.course_curriculum_updated",
      targetType: "course",
      targetId: courseId,
      metadata: { totalLessons: metrics.totalLessons },
    });
    return this.buildCourseDetail(updated);
  }

  public async uploadThumbnailDirect(
    actorId: string,
    courseId: string,
    file: Express.Multer.File,
  ): Promise<CourseDetailDto> {
    const existing = await this.courseRepo.findCourseById(courseId);
    if (!existing) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    const validated = validateUploadedCourseThumbnail(file);
    const savedStorageKey = await this.mediaStorage.saveDocument({
      buffer: file.buffer,
      extension: validated.extension,
    });
    const updated = await this.courseRepo.updateCourseMetadata(courseId, {
      thumbnailStorageKey: savedStorageKey,
    });
    if (!updated) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    await recordAuditEvent({
      actorId,
      action: "owner.course_thumbnail_uploaded",
      targetType: "course",
      targetId: courseId,
    });
    return this.buildCourseDetail(updated);
  }

  public async uploadLessonMediaDirect(
    actorId: string,
    courseId: string,
    lessonId: string,
    file: Express.Multer.File,
  ): Promise<CourseDetailDto> {
    const existing = await this.courseRepo.findCourseById(courseId);
    if (!existing) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    const found = existing.sections.some((s) => s.lessons.some((l) => l.lessonId === lessonId));
    if (!found) throw new AppError("Lesson not found in course", 404, "LESSON_NOT_FOUND");

    const validated = validateUploadedCourseMedia(file);
    const savedStorageKey = await this.mediaStorage.saveDocument({
      buffer: file.buffer,
      extension: validated.extension,
    });
    const updated = await this.courseRepo.updateCourseLessonMediaKey(
      courseId,
      lessonId,
      savedStorageKey,
    );
    if (!updated) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    await recordAuditEvent({
      actorId,
      action: "owner.course_lesson_media_uploaded",
      targetType: "course",
      targetId: courseId,
      metadata: { lessonId, mimeType: validated.detectedMimeType },
    });
    return this.buildCourseDetail(updated);
  }

  public async getAssessmentDirect(
    courseId: string,
    lessonId: string,
  ): Promise<TeacherAssessmentDto> {
    const assessment = await this.learningRepo.findAssessmentByLessonId(courseId, lessonId);
    if (!assessment) {
      throw new AppError("Assessment not found for this lesson", 404, "ASSESSMENT_NOT_FOUND");
    }
    return toTeacherAssessmentDto(assessment);
  }

  public async upsertAssessmentDirect(
    actorId: string,
    courseId: string,
    lessonId: string,
    input: UpsertAssessmentInput,
  ): Promise<TeacherAssessmentDto> {
    const course = await this.courseRepo.findCourseById(courseId);
    if (!course) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    let sectionId: string | null = null;
    for (const sec of course.sections) {
      const les = sec.lessons.find((l) => l.lessonId === lessonId);
      if (les) {
        if (les.type !== "quiz") {
          throw new AppError(
            "Assessments can only be attached to quiz-type lessons",
            400,
            "INVALID_LESSON_TYPE",
          );
        }
        sectionId = sec.sectionId;
        break;
      }
    }
    if (!sectionId) throw new AppError("Lesson not found in course", 404, "LESSON_NOT_FOUND");
    const saved = await this.learningRepo.upsertAssessment({
      courseId,
      sectionId,
      lessonId,
      data: input,
    });
    await recordAuditEvent({
      actorId,
      action: "owner.course_assessment_updated",
      targetType: "course",
      targetId: courseId,
      metadata: { lessonId },
    });
    return toTeacherAssessmentDto(saved);
  }

  public async publishCourseDirect(actorId: string, courseId: string): Promise<CourseDetailDto> {
    const course = await this.courseRepo.findCourseById(courseId);
    if (!course) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    if (course.sections.length === 0 || course.totalLessons === 0) {
      throw new AppError(
        "Add at least 1 module and 1 lesson before publishing",
        400,
        "COURSE_INCOMPLETE",
      );
    }
    const updated = await this.courseRepo.updateCourseStatus({
      courseId,
      status: "published",
      moderatedBy: actorId,
      moderatedAt: new Date(),
      publishedAt: course.publishedAt ?? new Date(),
      moderationNotes: "Published directly via Owner Control Center.",
    });
    if (!updated) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    await recordAuditEvent({
      actorId,
      action: "owner.course_published",
      targetType: "course",
      targetId: courseId,
    });
    if (updated.teacherId !== actorId) {
      await this.notifications.notifyUsers([
        {
          userId: updated.teacherId,
          type: "moderation",
          title: `Course published: ${updated.title}`,
          body: "Your course has been published on SkillSphere.",
          link: `/courses/${updated.slug}`,
        },
      ]);
    }
    return this.buildCourseDetail(updated);
  }

  public async unpublishCourseDirect(
    actorId: string,
    courseId: string,
    notes?: string,
  ): Promise<CourseDetailDto> {
    const course = await this.courseRepo.findCourseById(courseId);
    if (!course) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    const updated = await this.courseRepo.updateCourseStatus({
      courseId,
      status: "draft",
      moderatedBy: actorId,
      moderatedAt: new Date(),
      moderationNotes: notes?.trim() || "Moved back to draft by Owner.",
    });
    if (!updated) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    await recordAuditEvent({
      actorId,
      action: "owner.course_unpublished",
      targetType: "course",
      targetId: courseId,
    });
    return this.buildCourseDetail(updated);
  }

  public async archiveCourseDirect(
    actorId: string,
    courseId: string,
    notes?: string,
  ): Promise<CourseDetailDto> {
    const course = await this.courseRepo.findCourseById(courseId);
    if (!course) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    const updated = await this.courseRepo.updateCourseStatus({
      courseId,
      status: "archived",
      moderatedBy: actorId,
      moderatedAt: new Date(),
      moderationNotes: notes?.trim() || "Archived by Owner.",
    });
    if (!updated) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    await recordAuditEvent({
      actorId,
      action: "owner.course_archived",
      targetType: "course",
      targetId: courseId,
    });
    return this.buildCourseDetail(updated);
  }

  public async restoreCourseToDraftDirect(
    actorId: string,
    courseId: string,
    notes?: string,
  ): Promise<CourseDetailDto> {
    const course = await this.courseRepo.findCourseById(courseId);
    if (!course) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    const updated = await this.courseRepo.updateCourseStatus({
      courseId,
      status: "draft",
      moderatedBy: actorId,
      moderatedAt: new Date(),
      moderationNotes: notes?.trim() || "Restored to draft by Owner.",
    });
    if (!updated) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    await recordAuditEvent({
      actorId,
      action: "owner.course_restored_draft",
      targetType: "course",
      targetId: courseId,
    });
    return this.buildCourseDetail(updated);
  }

  public async deleteCourseDirect(actorId: string, courseId: string): Promise<void> {
    const course = await this.courseRepo.findCourseById(courseId);
    if (!course) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    const enrollments = await this.ownerRepo.findCourseEnrollmentsCount(courseId);
    if (enrollments > 0) {
      throw new AppError(
        "Cannot delete a course that has enrolled learners. Archive it instead to preserve student records.",
        409,
        "COURSE_HAS_ENROLLMENTS",
      );
    }
    await this.ownerRepo.deleteCourseById(courseId);
    await recordAuditEvent({
      actorId,
      action: "owner.course_deleted",
      targetType: "course",
      targetId: courseId,
      metadata: { title: course.title },
    });
  }

  public async listUsers(query: {
    q: string;
    role: "all" | "student" | "teacher" | "admin" | "owner";
    status: "all" | "active" | "suspended";
    page: number;
    limit: number;
  }): Promise<PaginatedResult<OwnerUserSummaryDto>> {
    return this.ownerRepo.listUsers(query);
  }

  public async getUserDetail(userId: string): Promise<OwnerUserDetailDto> {
    const detail = await this.ownerRepo.getUserDetail(userId);
    if (!detail) throw new AppError("User not found", 404, "USER_NOT_FOUND");
    return detail;
  }

  public async updateUserStatus(
    actorId: string,
    actorRole: AdminRole,
    targetUserId: string,
    input: UpdateUserStatusInput,
  ): Promise<OwnerUserDetailDto> {
    const target = await this.authRepo.findUserById(targetUserId);
    if (!target) throw new AppError("User not found", 404, "USER_NOT_FOUND");

    if (isOwnerAdminRole(target.adminRole) && !isOwnerAdminRole(actorRole)) {
      throw new AppError(
        "Only a Platform Owner can modify an Owner account",
        403,
        "OWNER_REQUIRED",
      );
    }
    if (target.id === actorId && input.status === "suspended") {
      throw new AppError(
        "You cannot suspend your own currently signed-in account",
        400,
        "SELF_ACTION_BLOCKED",
      );
    }

    await this.ownerRepo.updateUserStatus(target.id, input.status);
    if (input.status === "suspended") {
      await this.authRepo.revokeAllUserSessions(target.id, "account_suspended");
    }

    await recordAuditEvent({
      actorId,
      actorRole,
      action: input.status === "suspended" ? "user.suspended" : "user.restored",
      targetType: "user",
      targetId: target.id,
      metadata: { email: target.email, reason: input.reason ?? "" },
    });

    await this.notifications.notifyAdminsAndOwners({
      type: "security",
      title: `Account ${input.status}: ${target.fullName}`,
      body: input.reason || `User ${target.email} status updated to ${input.status}.`,
      link: "/owner",
    });

    return this.getUserDetail(target.id);
  }

  public async updateUserRole(
    actorId: string,
    targetUserId: string,
    input: UpdateUserRoleInput,
  ): Promise<OwnerUserDetailDto> {
    const target = await this.authRepo.findUserById(targetUserId);
    if (!target) throw new AppError("User not found", 404, "USER_NOT_FOUND");

    if (isOwnerAdminRole(target.adminRole) && input.adminRole !== "owner") {
      const ownerCount = await this.ownerRepo.countActiveOwners();
      if (ownerCount <= 1) {
        throw new AppError(
          "Cannot remove the last active Platform Owner account",
          409,
          "LAST_OWNER_PROTECTED",
        );
      }
    }

    await this.ownerRepo.updateUserRole(target.id, input.adminRole, input.teacherApproved);
    await recordAuditEvent({
      actorId,
      actorRole: "owner",
      action: "user.role_updated",
      targetType: "user",
      targetId: target.id,
      metadata: {
        email: target.email,
        adminRole: input.adminRole,
        teacherApproved: input.teacherApproved,
      },
    });
    return this.getUserDetail(target.id);
  }

  public async revokeUserSessionDirect(
    actorId: string,
    actorRole: AdminRole,
    targetUserId: string,
    sessionId: string,
  ): Promise<OwnerUserDetailDto> {
    const target = await this.authRepo.findUserById(targetUserId);
    if (!target) throw new AppError("User not found", 404, "USER_NOT_FOUND");
    const session = await this.authRepo.findSessionById(sessionId);
    if (!session || session.userId !== target.id) {
      throw new AppError("Session not found for this user", 404, "SESSION_NOT_FOUND");
    }
    await this.authRepo.revokeSession(sessionId, "revoked_by_owner");
    await recordAuditEvent({
      actorId,
      actorRole,
      action: "user.session_revoked",
      targetType: "user",
      targetId: target.id,
      metadata: { sessionId, email: target.email },
    });
    return this.getUserDetail(target.id);
  }

  public async revokeAllUserSessionsDirect(
    actorId: string,
    actorRole: AdminRole,
    targetUserId: string,
  ): Promise<OwnerUserDetailDto> {
    const target = await this.authRepo.findUserById(targetUserId);
    if (!target) throw new AppError("User not found", 404, "USER_NOT_FOUND");
    await this.authRepo.revokeAllUserSessions(target.id, "all_sessions_revoked_by_owner");
    await recordAuditEvent({
      actorId,
      actorRole,
      action: "user.all_sessions_revoked",
      targetType: "user",
      targetId: target.id,
      metadata: { email: target.email },
    });
    return this.getUserDetail(target.id);
  }

  public async updateUserEnrollmentStatusDirect(
    actorId: string,
    actorRole: AdminRole,
    targetUserId: string,
    enrollmentId: string,
    input: UpdateUserEnrollmentStatusInput,
  ): Promise<OwnerUserDetailDto> {
    const target = await this.authRepo.findUserById(targetUserId);
    if (!target) throw new AppError("User not found", 404, "USER_NOT_FOUND");
    const ok = await this.ownerRepo.updateUserEnrollmentStatus(
      target.id,
      enrollmentId,
      input.status,
    );
    if (!ok) {
      throw new AppError("Enrollment not found for this user", 404, "ENROLLMENT_NOT_FOUND");
    }
    await recordAuditEvent({
      actorId,
      actorRole,
      action: input.status === "revoked" ? "user.enrollment_revoked" : "user.enrollment_restored",
      targetType: "user",
      targetId: target.id,
      metadata: { enrollmentId, status: input.status, reason: input.reason ?? "" },
    });
    return this.getUserDetail(target.id);
  }

  public async broadcastNotification(
    actorId: string,
    input: BroadcastNotificationInput,
  ): Promise<OwnerBroadcastNotificationSummaryDto> {
    const actor = await this.authRepo.findUserById(actorId);
    const recipientIds = await this.ownerRepo.listBroadcastRecipientIds(input.target, input.userId);
    if (recipientIds.length === 0) {
      throw new AppError(
        "No matching active recipients found for this broadcast target",
        404,
        "NO_RECIPIENTS_FOUND",
      );
    }
    const link = input.link && input.link.trim() ? input.link.trim() : "/dashboard";
    await this.notifications.notifyUsers(
      recipientIds.map((userId) => ({
        userId,
        type: "announcement",
        title: input.title,
        body: input.body,
        link,
      })),
    );
    const id = new mongoose.Types.ObjectId().toString();
    await recordAuditEvent({
      actorId,
      actorEmail: actor?.email ?? null,
      actorRole: actor?.adminRole ?? "owner",
      action: "notification.broadcast",
      targetType: "notification",
      targetId: id,
      metadata: {
        title: input.title,
        body: input.body,
        target: input.target,
        recipientsCount: recipientIds.length,
        link,
      },
    });
    return {
      id,
      title: input.title,
      body: input.body,
      target: input.target,
      recipientsCount: recipientIds.length,
      link,
      createdByEmail: actor?.email ?? null,
      createdAt: new Date().toISOString(),
    };
  }

  public async listRecentBroadcasts(): Promise<OwnerBroadcastNotificationSummaryDto[]> {
    const logs = await queryAuditLogs({
      action: "notification.broadcast",
      targetType: "notification",
      page: 1,
      limit: 20,
    });
    return logs.items.map((log) => ({
      id: log.targetId || log.id,
      title: String(log.metadata.title ?? "Platform Notification"),
      body: String(log.metadata.body ?? ""),
      target: (log.metadata.target as OwnerBroadcastNotificationSummaryDto["target"]) ?? "all",
      recipientsCount: Number(log.metadata.recipientsCount ?? 0),
      link: String(log.metadata.link ?? "/dashboard"),
      createdByEmail: log.actorEmail,
      createdAt: log.createdAt,
    }));
  }

  public async listCertificates(q?: string): Promise<OwnerCertificateSummaryDto[]> {
    return this.ownerRepo.listCertificates(q);
  }

  public async updateCertificateStatus(
    actorId: string,
    certificateNumber: string,
    input: UpdateCertificateStatusInput,
  ): Promise<CertificateVerificationDto> {
    const existing = await this.learningRepo.findCertificateByNumber(certificateNumber);
    if (!existing) throw new AppError("Certificate not found", 404, "CERTIFICATE_NOT_FOUND");

    const updated = await this.learningRepo.setCertificateValidity(
      existing.id,
      input.isValid,
      input.reason ?? null,
    );
    if (!updated) throw new AppError("Certificate not found", 404, "CERTIFICATE_NOT_FOUND");

    await recordAuditEvent({
      actorId,
      actorRole: "owner",
      action: input.isValid ? "certificate.restored" : "certificate.revoked",
      targetType: "certificate",
      targetId: existing.certificateNumber,
      metadata: { userId: existing.userId, reason: input.reason ?? "" },
    });

    await this.notifications.notifyUsers([
      {
        userId: existing.userId,
        type: "certificate",
        title: input.isValid
          ? `Certificate restored: ${existing.courseTitleSnapshot}`
          : `Certificate revoked: ${existing.courseTitleSnapshot}`,
        body:
          input.reason ||
          (input.isValid
            ? `Your certificate ${existing.certificateNumber} is valid again.`
            : `Certificate ${existing.certificateNumber} has been revoked by platform administration.`),
        link: `/certificates/${existing.certificateNumber}`,
      },
    ]);

    return {
      certificateNumber: updated.certificateNumber,
      learnerNameSnapshot: updated.learnerNameSnapshot,
      courseTitleSnapshot: updated.courseTitleSnapshot,
      instructorNameSnapshot: updated.instructorNameSnapshot,
      issuedAt: updated.issuedAt.toISOString(),
      isValid: updated.isValid,
      revokedAt: updated.revokedAt ? updated.revokedAt.toISOString() : null,
      revocationReason: updated.revocationReason ?? null,
    };
  }

  public async listContactSubmissions(): Promise<ContactSubmissionDto[]> {
    return this.ownerRepo.listContactSubmissions();
  }

  public async updateContactSubmission(
    actorId: string,
    id: string,
    input: UpdateContactSubmissionInput,
  ): Promise<ContactSubmissionDto> {
    const updated = await this.ownerRepo.updateContactSubmission(
      id,
      input.status,
      input.resolutionNotes,
      actorId,
    );
    if (!updated) throw new AppError("Contact inquiry not found", 404, "NOT_FOUND");
    await recordAuditEvent({
      actorId,
      action: "contact.updated",
      targetType: "contactSubmission",
      targetId: id,
      metadata: { status: input.status },
    });
    return updated;
  }

  public async listInstitutionalInquiries(): Promise<InstitutionalInquiryDto[]> {
    return this.ownerRepo.listInstitutionalInquiries();
  }

  public async updateInstitutionalInquiry(
    actorId: string,
    id: string,
    input: UpdateInstitutionalInquiryInput,
  ): Promise<InstitutionalInquiryDto> {
    const updated = await this.ownerRepo.updateInstitutionalInquiryStatus(
      id,
      input.status,
      input.adminNotes,
    );
    if (!updated) throw new AppError("Institutional inquiry not found", 404, "NOT_FOUND");
    await recordAuditEvent({
      actorId,
      action: "institutional_inquiry.updated",
      targetType: "institutionalInquiry",
      targetId: id,
      metadata: { status: input.status, hasAdminNotes: Boolean(input.adminNotes) },
    });
    return updated;
  }

  public async getCmsState(): Promise<PlatformCmsStateDto> {
    return this.ownerRepo.getCmsState();
  }

  public async updateCmsDraft(
    actorId: string,
    input: UpdatePlatformCmsInput,
  ): Promise<PlatformCmsStateDto> {
    const updated = await this.ownerRepo.updateCmsDraft(input);
    await recordAuditEvent({
      actorId,
      action: "cms.draft_saved",
      targetType: "platformContent",
      targetId: "default",
    });
    return updated;
  }

  public async publishCms(actorId: string): Promise<PlatformCmsStateDto> {
    const updated = await this.ownerRepo.publishCms();
    await recordAuditEvent({
      actorId,
      actorRole: "owner",
      action: "cms.published",
      targetType: "platformContent",
      targetId: "default",
    });
    return updated;
  }

  public async getSettings(): Promise<PlatformSettingsDto> {
    return this.ownerRepo.getSettings();
  }

  public async updateSettings(
    actorId: string,
    input: UpdatePlatformSettingsInput,
  ): Promise<PlatformSettingsDto> {
    const updated = await this.ownerRepo.updateSettings(input);
    await recordAuditEvent({
      actorId,
      actorRole: "owner",
      action: "settings.updated",
      targetType: "platformSettings",
      targetId: "default",
      metadata: {
        maintenanceMode: input.maintenanceMode,
        allowRegistration: input.allowRegistration,
        allowTeacherApplications: input.allowTeacherApplications,
        freeDailyAiLimit: input.freeDailyAiLimit,
        proDailyAiLimit: input.proDailyAiLimit,
      },
    });
    return updated;
  }

  public async listAuditLogs(query: {
    action?: string;
    status?: "all" | AuditEventStatus;
    targetType?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResult<OwnerAuditLogDto>> {
    const res = await queryAuditLogs({
      action: query.action || undefined,
      status: query.status && query.status !== "all" ? query.status : undefined,
      targetType: query.targetType || undefined,
      page: query.page,
      limit: query.limit,
    });
    const totalPages = Math.max(1, Math.ceil(res.total / res.limit));
    return {
      items: res.items,
      pagination: {
        page: res.page,
        limit: res.limit,
        totalItems: res.total,
        totalPages,
        hasNextPage: res.page < totalPages,
        hasPreviousPage: res.page > 1,
      },
    };
  }
}
