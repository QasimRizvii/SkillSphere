import {
  ALL_ADMIN_PERMISSIONS,
  isSuperAdminRole,
  normalizeAdminRole,
  resolveAdminPermissions,
  type AdminAiOverviewDto,
  type AdminAuditLogDto,
  type AdminBroadcastNotificationSummaryDto,
  type AdminCertificateSummaryDto,
  type AdminOverviewDto,
  type AdminRole,
  type AdminSystemHealthDto,
  type AdminTeacherDirectoryItemDto,
  type AdminUserDetailDto,
  type AdminUserSummaryDto,
  type AssignmentDto,
  type CertificateVerificationDto,
  type ContactSubmissionDto,
  type CouponDto,
  type CourseDetailDto,
  type CourseSummaryDto,
  type FeatureFlagDto,
  type FeatureFlagKey,
  type InstitutionalInquiryDto,
  type MarketingCampaignDto,
  type PaginatedResult,
  type PlatformCmsStateDto,
  type PlatformSettingsDto,
  type PublicPlatformConfigDto,
  type TeacherAssessmentDto,
} from "@skillsphere/shared-types";
import type {
  AdminCourseActionInput,
  AdminCoursesQuery,
  BroadcastNotificationInput,
  CreateAdminAccountInput,
  CreateContactSubmissionInput,
  CreateCouponInput,
  CreateCourseInput,
  CreateMarketingCampaignInput,
  UpdateCertificateStatusInput,
  UpdateContactSubmissionInput,
  UpdateCouponInput,
  UpdateCourseCurriculumInput,
  UpdateCourseDiscountInput,
  UpdateCourseInput,
  UpdateFeatureFlagInput,
  UpdateInstitutionalInquiryInput,
  UpdateMarketingCampaignInput,
  UpdatePlatformCmsInput,
  UpdatePlatformSettingsInput,
  UpdateTeacherCommissionInput,
  UpdateUserAiQuotaInput,
  UpdateUserEnrollmentStatusInput,
  UpdateUserRoleInput,
  UpdateUserStatusInput,
  UpsertAssessmentInput,
  UpsertAssignmentInput,
} from "@skillsphere/validation";
import mongoose from "mongoose";
import { AppError } from "../../utils/appError.js";
import {
  type DocumentStorageProvider,
  inferThumbnailMimeType,
  validateUploadedCourseMedia,
  validateUploadedCourseThumbnail,
} from "../../utils/documentStorage.js";
import type { NotificationDispatcher } from "../../utils/notificationDispatcher.js";
import { hashPassword } from "../../utils/password.js";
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
  normalizeCurriculumSections,
  slugifyText,
  toCourseDetailDto,
} from "../courses/course.repository.js";
import {
  type ILearningRepository,
  toAssignmentDto,
  toTeacherAssessmentDto,
} from "../learning/learning.repository.js";
import type { AdminRepository } from "./admin.repository.js";

export class AdminService {
  constructor(
    private readonly adminRepo: AdminRepository,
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
    const [settings, cmsState, featureFlags, stats] = await Promise.all([
      this.adminRepo.getSettings(),
      this.adminRepo.getCmsState(),
      this.adminRepo.getPublicFeatureFlags(),
      this.adminRepo.getPublicStats(),
    ]);
    return {
      settings,
      cms: cmsState.published,
      featureFlags,
      stats,
    };
  }

  public async submitContact(
    input: CreateContactSubmissionInput,
    meta?: { ipAddress?: string; userAgent?: string },
  ): Promise<ContactSubmissionDto> {
    const created = await this.adminRepo.createContactSubmission(input);
    await recordAuditEvent({
      actorEmail: input.email,
      action: "contact.submitted",
      targetType: "contactSubmission",
      targetId: created.id,
      status: "success",
      ipAddress: meta?.ipAddress ?? null,
      userAgent: meta?.userAgent ?? null,
      metadata: { category: created.category },
    });
    await this.notifications.notifyAdmins({
      type: "support",
      title: `New contact inquiry: ${created.subject}`,
      body: `${created.fullName} (${created.category}) sent a contact message.`,
      link: "/admin",
    });
    return created;
  }

  public async getOverview(rangeDays = 30): Promise<AdminOverviewDto> {
    return this.adminRepo.getOverview(rangeDays);
  }

  public async listCourses(query: AdminCoursesQuery): Promise<PaginatedResult<CourseSummaryDto>> {
    return this.courseRepo.listAdminCourses(query);
  }

  public async getCourseDetail(courseId: string): Promise<CourseDetailDto> {
    const course = await this.courseRepo.findCourseById(courseId);
    if (!course) {
      throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    }
    return this.buildCourseDetail(course);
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
      action: "admin.course_created",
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
      if (!cat) {
        throw new AppError("Selected course category does not exist", 404, "CATEGORY_NOT_FOUND");
      }
    }
    const updated = await this.courseRepo.updateCourseMetadata(courseId, input);
    if (!updated) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    await recordAuditEvent({
      actorId,
      action: "admin.course_updated",
      targetType: "course",
      targetId: courseId,
      metadata: { title: updated.title },
    });
    return this.buildCourseDetail(updated);
  }

  public async updateCourseDiscountDirect(
    actorId: string,
    courseId: string,
    input: UpdateCourseDiscountInput,
  ): Promise<CourseDetailDto> {
    const course = await this.courseRepo.findCourseById(courseId);
    if (!course) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    if (course.pricing.isFree && input.discountPercent > 0) {
      throw new AppError("Cannot apply a discount to a free course", 400, "COURSE_IS_FREE");
    }
    await this.adminRepo.updateCourseDiscount(courseId, input.discountPercent);
    await recordAuditEvent({
      actorId,
      action: "admin.course_discount_updated",
      targetType: "course",
      targetId: courseId,
      metadata: { discountPercent: input.discountPercent },
    });
    return this.getCourseDetail(courseId);
  }

  public async updateCurriculumDirect(
    actorId: string,
    courseId: string,
    input: UpdateCourseCurriculumInput,
  ): Promise<CourseDetailDto> {
    const existing = await this.courseRepo.findCourseById(courseId);
    if (!existing) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");

    const sections = normalizeCurriculumSections(input.sections);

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
      action: "admin.course_curriculum_updated",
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
    if (existing.thumbnailStorageKey) {
      await this.mediaStorage.deleteDocument(existing.thumbnailStorageKey);
    }
    const updated = await this.courseRepo.updateCourseMetadata(courseId, {
      thumbnailStorageKey: savedStorageKey,
    });
    if (!updated) {
      await this.mediaStorage.deleteDocument(savedStorageKey);
      throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    }
    await recordAuditEvent({
      actorId,
      action: "admin.course_thumbnail_uploaded",
      targetType: "course",
      targetId: courseId,
    });
    return this.buildCourseDetail(updated);
  }

  public async getThumbnailDirect(courseId: string): Promise<{ buffer: Buffer; mimeType: string }> {
    const existing = await this.courseRepo.findCourseById(courseId);
    if (!existing || !existing.thumbnailStorageKey) {
      throw new AppError("Course thumbnail not found", 404, "THUMBNAIL_NOT_FOUND");
    }
    const mimeType = inferThumbnailMimeType(existing.thumbnailStorageKey);
    if (!mimeType) {
      throw new AppError("Invalid thumbnail format", 404, "THUMBNAIL_NOT_FOUND");
    }
    const buffer = await this.mediaStorage.readDocument(existing.thumbnailStorageKey);
    return { buffer, mimeType };
  }

  public async removeThumbnailDirect(actorId: string, courseId: string): Promise<CourseDetailDto> {
    const existing = await this.courseRepo.findCourseById(courseId);
    if (!existing) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    if (existing.thumbnailStorageKey) {
      await this.mediaStorage.deleteDocument(existing.thumbnailStorageKey);
    }
    const updated = await this.courseRepo.updateCourseMetadata(courseId, {
      thumbnailStorageKey: null,
    });
    if (!updated) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    await recordAuditEvent({
      actorId,
      action: "admin.course_thumbnail_removed",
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
      action: "admin.course_lesson_media_uploaded",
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
      action: "admin.course_assessment_updated",
      targetType: "course",
      targetId: courseId,
      metadata: { lessonId },
    });
    return toTeacherAssessmentDto(saved);
  }

  public async getAssignmentDirect(courseId: string, lessonId: string): Promise<AssignmentDto> {
    const assignment = await this.learningRepo.findAssignmentByLessonId(courseId, lessonId);
    if (!assignment) {
      throw new AppError("Assignment not found for this lesson", 404, "ASSIGNMENT_NOT_FOUND");
    }
    return toAssignmentDto(assignment);
  }

  public async upsertAssignmentDirect(
    actorId: string,
    courseId: string,
    lessonId: string,
    input: UpsertAssignmentInput,
  ): Promise<AssignmentDto> {
    const course = await this.courseRepo.findCourseById(courseId);
    if (!course) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    let sectionId: string | null = null;
    for (const sec of course.sections) {
      const les = sec.lessons.find((l) => l.lessonId === lessonId);
      if (les) {
        if (les.type !== "assignment") {
          throw new AppError(
            "Assignments can only be configured for assignment-type lessons",
            400,
            "INVALID_LESSON_TYPE",
          );
        }
        sectionId = sec.sectionId;
        break;
      }
    }
    if (!sectionId) throw new AppError("Lesson not found in course", 404, "LESSON_NOT_FOUND");
    const saved = await this.learningRepo.upsertAssignment({
      courseId,
      sectionId,
      lessonId,
      data: input,
    });
    await recordAuditEvent({
      actorId,
      action: "admin.course_assignment_updated",
      targetType: "course",
      targetId: courseId,
      metadata: { lessonId },
    });
    return toAssignmentDto(saved);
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
      moderationNotes: "Published directly via Admin Portal.",
    });
    if (!updated) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    await recordAuditEvent({
      actorId,
      action: "admin.course_published",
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
      moderationNotes: notes?.trim() || "Moved back to draft by Admin.",
    });
    if (!updated) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    await recordAuditEvent({
      actorId,
      action: "admin.course_unpublished",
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
      moderationNotes: notes?.trim() || "Archived by Admin.",
    });
    if (!updated) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    await recordAuditEvent({
      actorId,
      action: "admin.course_archived",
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
      moderationNotes: notes?.trim() || "Restored to draft by Admin.",
    });
    if (!updated) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    await recordAuditEvent({
      actorId,
      action: "admin.course_restored_draft",
      targetType: "course",
      targetId: courseId,
    });
    return this.buildCourseDetail(updated);
  }

  public async deleteCourseDirect(actorId: string, courseId: string): Promise<void> {
    const course = await this.courseRepo.findCourseById(courseId);
    if (!course) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    const enrollments = await this.adminRepo.findCourseEnrollmentsCount(courseId);
    if (enrollments > 0) {
      throw new AppError(
        "Cannot delete a course that has enrolled learners. Archive it instead to preserve student records.",
        409,
        "COURSE_HAS_ENROLLMENTS",
      );
    }
    await this.adminRepo.deleteCourseById(courseId);
    await recordAuditEvent({
      actorId,
      action: "admin.course_deleted",
      targetType: "course",
      targetId: courseId,
      metadata: { title: course.title },
    });
  }

  public async listUsers(query: {
    q: string;
    role: "all" | "student" | "teacher" | "admin" | "super_admin";
    status: "all" | "active" | "suspended";
    page: number;
    limit: number;
  }): Promise<PaginatedResult<AdminUserSummaryDto>> {
    return this.adminRepo.listUsers(query);
  }

  public async getUserDetail(userId: string): Promise<AdminUserDetailDto> {
    const detail = await this.adminRepo.getUserDetail(userId);
    if (!detail) throw new AppError("User not found", 404, "USER_NOT_FOUND");
    return detail;
  }

  public async updateUserStatus(
    actorId: string,
    actorRole: AdminRole,
    targetUserId: string,
    input: UpdateUserStatusInput,
  ): Promise<AdminUserDetailDto> {
    const target = await this.authRepo.findUserById(targetUserId);
    if (!target) throw new AppError("User not found", 404, "USER_NOT_FOUND");

    if (isSuperAdminRole(target.adminRole) && !isSuperAdminRole(actorRole)) {
      throw new AppError(
        "Only a Super Admin can modify a Super Admin account",
        403,
        "SUPER_ADMIN_REQUIRED",
      );
    }
    if (target.id === actorId && input.status === "suspended") {
      throw new AppError(
        "You cannot suspend your own currently signed-in account",
        400,
        "SELF_ACTION_BLOCKED",
      );
    }

    await this.adminRepo.updateUserStatus(target.id, input.status);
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

    await this.notifications.notifyAdmins({
      type: "security",
      title: `Account ${input.status}: ${target.fullName}`,
      body: input.reason || `User ${target.email} status updated to ${input.status}.`,
      link: "/admin",
    });

    return this.getUserDetail(target.id);
  }

  public async updateUserRole(
    actorId: string,
    actorRole: AdminRole,
    targetUserId: string,
    input: UpdateUserRoleInput,
  ): Promise<AdminUserDetailDto> {
    const target = await this.authRepo.findUserById(targetUserId);
    if (!target) throw new AppError("User not found", 404, "USER_NOT_FOUND");

    const targetIsSuper = isSuperAdminRole(target.adminRole);
    const nextIsSuper = isSuperAdminRole(input.adminRole);

    if ((targetIsSuper || nextIsSuper) && !isSuperAdminRole(actorRole)) {
      throw new AppError(
        "Only a Super Admin can grant or modify Super Admin privileges",
        403,
        "SUPER_ADMIN_REQUIRED",
      );
    }

    if (targetIsSuper && !nextIsSuper) {
      if (target.id === actorId) {
        throw new AppError(
          "You cannot demote your own Super Admin account",
          400,
          "SELF_ACTION_BLOCKED",
        );
      }
      const superAdminCount = await this.adminRepo.countActiveSuperAdmins();
      if (superAdminCount <= 1) {
        throw new AppError(
          "Cannot remove the last active Super Admin account",
          409,
          "LAST_SUPER_ADMIN_PROTECTED",
        );
      }
    }

    const normalizedPermissions =
      input.adminRole === "super_admin"
        ? [...ALL_ADMIN_PERMISSIONS]
        : input.adminRole === "admin"
          ? resolveAdminPermissions(
              "admin",
              input.adminPermissions ??
                (target.adminPermissions.length > 0 ? target.adminPermissions : ["analytics:read"]),
            )
          : [];

    await this.adminRepo.updateUserRole(
      target.id,
      input.adminRole,
      normalizedPermissions,
      input.teacherApproved,
    );
    await recordAuditEvent({
      actorId,
      actorRole,
      action: "user.role_updated",
      targetType: "user",
      targetId: target.id,
      metadata: {
        email: target.email,
        adminRole: input.adminRole,
        permissionsCount: normalizedPermissions.length,
        teacherApproved: input.teacherApproved,
      },
    });
    return this.getUserDetail(target.id);
  }

  public async createAdminAccount(
    actorId: string,
    actorRole: AdminRole,
    input: CreateAdminAccountInput,
  ): Promise<AdminUserDetailDto> {
    if (input.adminRole === "super_admin" && !isSuperAdminRole(actorRole)) {
      throw new AppError(
        "Only an existing Super Admin can create another Super Admin account",
        403,
        "SUPER_ADMIN_REQUIRED",
      );
    }
    const existing = await this.authRepo.findUserByEmail(input.email);
    if (existing) {
      throw new AppError("An account with this email already exists", 409, "EMAIL_EXISTS");
    }
    const passwordHash = await hashPassword(input.password);
    const created = await this.adminRepo.createAdminAccount({
      fullName: input.fullName,
      email: input.email.toLowerCase(),
      passwordHash,
      adminRole: input.adminRole,
      adminPermissions: resolveAdminPermissions(input.adminRole, input.adminPermissions),
    });

    await recordAuditEvent({
      actorId,
      actorRole,
      action: "admin.account_created",
      targetType: "user",
      targetId: created.id,
      metadata: {
        email: created.email,
        adminRole: created.adminRole,
        permissions: created.adminPermissions,
      },
    });
    return this.getUserDetail(created.id);
  }

  public async updateUserAiQuotaDirect(
    actorId: string,
    actorRole: AdminRole,
    targetUserId: string,
    input: UpdateUserAiQuotaInput,
  ): Promise<AdminUserDetailDto> {
    const updated = await this.adminRepo.updateUserAiQuota(targetUserId, input.customDailyAiLimit);
    if (!updated) throw new AppError("User not found", 404, "USER_NOT_FOUND");
    await recordAuditEvent({
      actorId,
      actorRole,
      action: "admin.user_ai_quota_updated",
      targetType: "user",
      targetId: targetUserId,
      metadata: { email: updated.email, customDailyAiLimit: input.customDailyAiLimit },
    });
    return this.getUserDetail(targetUserId);
  }

  public async deleteUserAccountDirect(
    actorId: string,
    actorRole: AdminRole,
    targetUserId: string,
  ): Promise<void> {
    const target = await this.authRepo.findUserById(targetUserId);
    if (!target) throw new AppError("User not found", 404, "USER_NOT_FOUND");
    if (target.id === actorId) {
      throw new AppError("You cannot delete your own account", 400, "SELF_ACTION_BLOCKED");
    }
    if (isSuperAdminRole(target.adminRole)) {
      throw new AppError(
        "Super Admin accounts cannot be deleted. Demote or suspend only after transferring ownership.",
        409,
        "SUPER_ADMIN_PROTECTED",
      );
    }
    if (normalizeAdminRole(target.adminRole) === "admin" && !isSuperAdminRole(actorRole)) {
      throw new AppError(
        "Only a Super Admin can delete an Administrator account",
        403,
        "SUPER_ADMIN_REQUIRED",
      );
    }
    await this.adminRepo.deleteUserAccount(target.id);
    await recordAuditEvent({
      actorId,
      actorRole,
      action: "user.deleted",
      targetType: "user",
      targetId: target.id,
      metadata: { email: target.email, fullName: target.fullName },
    });
  }

  public async revokeUserSessionDirect(
    actorId: string,
    actorRole: AdminRole,
    targetUserId: string,
    sessionId: string,
  ): Promise<AdminUserDetailDto> {
    const target = await this.authRepo.findUserById(targetUserId);
    if (!target) throw new AppError("User not found", 404, "USER_NOT_FOUND");
    const session = await this.authRepo.findSessionById(sessionId);
    if (!session || session.userId !== target.id) {
      throw new AppError("Session not found for this user", 404, "SESSION_NOT_FOUND");
    }
    await this.authRepo.revokeSession(sessionId, "revoked_by_admin");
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
  ): Promise<AdminUserDetailDto> {
    const target = await this.authRepo.findUserById(targetUserId);
    if (!target) throw new AppError("User not found", 404, "USER_NOT_FOUND");
    await this.authRepo.revokeAllUserSessions(target.id, "all_sessions_revoked_by_admin");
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
  ): Promise<AdminUserDetailDto> {
    const target = await this.authRepo.findUserById(targetUserId);
    if (!target) throw new AppError("User not found", 404, "USER_NOT_FOUND");
    const ok = await this.adminRepo.updateUserEnrollmentStatus(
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

  public async listTeachersDirectory(): Promise<AdminTeacherDirectoryItemDto[]> {
    return this.adminRepo.listTeachersDirectory();
  }

  public async updateTeacherCommission(
    actorId: string,
    actorRole: AdminRole,
    profileId: string,
    input: UpdateTeacherCommissionInput,
  ): Promise<AdminTeacherDirectoryItemDto[]> {
    const ok = await this.adminRepo.updateTeacherCommission(
      profileId,
      input.customCommissionPercent,
    );
    if (!ok) throw new AppError("Teacher profile not found", 404, "TEACHER_PROFILE_NOT_FOUND");
    await recordAuditEvent({
      actorId,
      actorRole,
      action: "admin.teacher_commission_updated",
      targetType: "teacherProfile",
      targetId: profileId,
      metadata: { customCommissionPercent: input.customCommissionPercent },
    });
    return this.adminRepo.listTeachersDirectory();
  }

  public async listFeatureFlags(): Promise<FeatureFlagDto[]> {
    return this.adminRepo.listFeatureFlags();
  }

  public async updateFeatureFlag(
    actorId: string,
    actorRole: AdminRole,
    key: FeatureFlagKey,
    input: UpdateFeatureFlagInput,
  ): Promise<FeatureFlagDto> {
    const actor = await this.authRepo.findUserById(actorId);
    const updated = await this.adminRepo.updateFeatureFlag(key, input, actor?.email ?? null);
    if (!updated) throw new AppError("Feature flag not found", 404, "FEATURE_FLAG_NOT_FOUND");
    await recordAuditEvent({
      actorId,
      actorRole,
      action: "admin.feature_flag_updated",
      targetType: "featureFlag",
      targetId: key,
      metadata: {
        enabled: updated.enabled,
        rolloutPercent: updated.rolloutPercent,
        allowedRoles: updated.allowedRoles,
      },
    });
    return updated;
  }

  public async getAiOverview(): Promise<AdminAiOverviewDto> {
    return this.adminRepo.getAiOverview();
  }

  public async listCoupons(): Promise<CouponDto[]> {
    return this.adminRepo.listCoupons();
  }

  public async createCoupon(
    actorId: string,
    actorRole: AdminRole,
    input: CreateCouponInput,
  ): Promise<CouponDto> {
    const actor = await this.authRepo.findUserById(actorId);
    try {
      const created = await this.adminRepo.createCoupon(input, actor?.email ?? null);
      await recordAuditEvent({
        actorId,
        actorRole,
        action: "admin.coupon_created",
        targetType: "coupon",
        targetId: created.id,
        metadata: { code: created.code, discountType: created.discountType },
      });
      return created;
    } catch (err) {
      if (
        (err instanceof Error && err.message === "DUPLICATE_COUPON") ||
        (typeof err === "object" &&
          err !== null &&
          "code" in err &&
          (err as { code?: number }).code === 11000)
      ) {
        throw new AppError("A coupon with this code already exists", 409, "COUPON_EXISTS");
      }
      throw err;
    }
  }

  public async updateCoupon(
    actorId: string,
    actorRole: AdminRole,
    couponId: string,
    input: UpdateCouponInput,
  ): Promise<CouponDto> {
    const updated = await this.adminRepo.updateCoupon(couponId, input);
    if (!updated) throw new AppError("Coupon not found", 404, "COUPON_NOT_FOUND");
    await recordAuditEvent({
      actorId,
      actorRole,
      action: "admin.coupon_updated",
      targetType: "coupon",
      targetId: couponId,
      metadata: { code: updated.code, isActive: updated.isActive },
    });
    return updated;
  }

  public async deleteCoupon(
    actorId: string,
    actorRole: AdminRole,
    couponId: string,
  ): Promise<void> {
    const ok = await this.adminRepo.deleteCoupon(couponId);
    if (!ok) throw new AppError("Coupon not found", 404, "COUPON_NOT_FOUND");
    await recordAuditEvent({
      actorId,
      actorRole,
      action: "admin.coupon_deleted",
      targetType: "coupon",
      targetId: couponId,
    });
  }

  public async listMarketingCampaigns(): Promise<MarketingCampaignDto[]> {
    return this.adminRepo.listMarketingCampaigns();
  }

  public async createMarketingCampaign(
    actorId: string,
    actorRole: AdminRole,
    input: CreateMarketingCampaignInput,
  ): Promise<MarketingCampaignDto> {
    const created = await this.adminRepo.createMarketingCampaign(input);
    await recordAuditEvent({
      actorId,
      actorRole,
      action: "admin.marketing_campaign_created",
      targetType: "marketingCampaign",
      targetId: created.id,
      metadata: { name: created.name, channel: created.channel, status: created.status },
    });
    return created;
  }

  public async updateMarketingCampaign(
    actorId: string,
    actorRole: AdminRole,
    campaignId: string,
    input: UpdateMarketingCampaignInput,
  ): Promise<MarketingCampaignDto> {
    const updated = await this.adminRepo.updateMarketingCampaign(campaignId, input);
    if (!updated) throw new AppError("Marketing campaign not found", 404, "CAMPAIGN_NOT_FOUND");
    await recordAuditEvent({
      actorId,
      actorRole,
      action: "admin.marketing_campaign_updated",
      targetType: "marketingCampaign",
      targetId: campaignId,
      metadata: { status: updated.status },
    });
    return updated;
  }

  public async deleteMarketingCampaign(
    actorId: string,
    actorRole: AdminRole,
    campaignId: string,
  ): Promise<void> {
    const ok = await this.adminRepo.deleteMarketingCampaign(campaignId);
    if (!ok) throw new AppError("Marketing campaign not found", 404, "CAMPAIGN_NOT_FOUND");
    await recordAuditEvent({
      actorId,
      actorRole,
      action: "admin.marketing_campaign_deleted",
      targetType: "marketingCampaign",
      targetId: campaignId,
    });
  }

  public async broadcastNotification(
    actorId: string,
    input: BroadcastNotificationInput,
  ): Promise<AdminBroadcastNotificationSummaryDto> {
    const actor = await this.authRepo.findUserById(actorId);
    const recipientIds = await this.adminRepo.listBroadcastRecipientIds(input.target, input.userId);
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
    const broadcastId = new mongoose.Types.ObjectId().toString();
    await recordAuditEvent({
      actorId,
      actorEmail: actor?.email ?? null,
      actorRole: actor?.adminRole ?? "admin",
      action: "notification.broadcast",
      targetType: "notification",
      targetId: broadcastId,
      metadata: {
        target: input.target,
        recipientsCount: recipientIds.length,
        title: input.title,
        body: input.body,
        link,
      },
    });
    return {
      id: broadcastId,
      title: input.title,
      body: input.body,
      target: input.target,
      recipientsCount: recipientIds.length,
      link,
      createdByEmail: actor?.email ?? null,
      createdAt: new Date().toISOString(),
    };
  }

  public async listRecentBroadcasts(): Promise<AdminBroadcastNotificationSummaryDto[]> {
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
      target: (log.metadata.target as AdminBroadcastNotificationSummaryDto["target"]) ?? "all",
      recipientsCount: Number(log.metadata.recipientsCount ?? 0),
      link: String(log.metadata.link ?? "/dashboard"),
      createdByEmail: log.actorEmail,
      createdAt: log.createdAt,
    }));
  }

  public async listCertificates(q?: string): Promise<AdminCertificateSummaryDto[]> {
    return this.adminRepo.listCertificates(q);
  }

  public async updateCertificateStatus(
    actorId: string,
    actorRole: AdminRole,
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
      actorRole,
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
    return this.adminRepo.listContactSubmissions();
  }

  public async updateContactSubmission(
    actorId: string,
    id: string,
    input: UpdateContactSubmissionInput,
  ): Promise<ContactSubmissionDto> {
    const updated = await this.adminRepo.updateContactSubmission(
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
    return this.adminRepo.listInstitutionalInquiries();
  }

  public async updateInstitutionalInquiry(
    actorId: string,
    id: string,
    input: UpdateInstitutionalInquiryInput,
  ): Promise<InstitutionalInquiryDto> {
    const updated = await this.adminRepo.updateInstitutionalInquiryStatus(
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
    return this.adminRepo.getCmsState();
  }

  public async updateCmsDraft(
    actorId: string,
    input: UpdatePlatformCmsInput,
  ): Promise<PlatformCmsStateDto> {
    const updated = await this.adminRepo.updateCmsDraft(input);
    await recordAuditEvent({
      actorId,
      action: "cms.draft_saved",
      targetType: "platformContent",
      targetId: "default",
    });
    return updated;
  }

  public async publishCms(actorId: string, actorRole: AdminRole): Promise<PlatformCmsStateDto> {
    const updated = await this.adminRepo.publishCms();
    await recordAuditEvent({
      actorId,
      actorRole,
      action: "cms.published",
      targetType: "platformContent",
      targetId: "default",
    });
    return updated;
  }

  public async getSettings(): Promise<PlatformSettingsDto> {
    return this.adminRepo.getSettings();
  }

  public async updateSettings(
    actorId: string,
    actorRole: AdminRole,
    input: UpdatePlatformSettingsInput,
  ): Promise<PlatformSettingsDto> {
    const updated = await this.adminRepo.updateSettings(input);
    await recordAuditEvent({
      actorId,
      actorRole,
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
  }): Promise<PaginatedResult<AdminAuditLogDto>> {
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

  public async getSystemHealth(): Promise<AdminSystemHealthDto> {
    return this.adminRepo.getSystemHealth();
  }
}

export type { AdminCourseActionInput };
