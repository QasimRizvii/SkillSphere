import crypto from "node:crypto";
import type {
  CategoryDto,
  CourseDetailDto,
  CourseReportDto,
  CourseSummaryDto,
  PaginatedResult,
} from "@skillsphere/shared-types";
import type {
  AdminCourseModerationInput,
  AdminCourseReportsQuery,
  AdminCoursesQuery,
  AdminCreateCategoryInput,
  AdminResolveCourseReportInput,
  AdminUpdateCategoryInput,
  CourseCatalogQuery,
  CreateCourseInput,
  CreateCourseReportInput,
  UpdateCourseCurriculumInput,
  UpdateCourseInput,
} from "@skillsphere/validation";
import { AppError } from "../../utils/appError.js";
import {
  type DocumentStorageProvider,
  inferThumbnailMimeType,
  validateUploadedCourseMedia,
  validateUploadedCourseThumbnail,
} from "../../utils/documentStorage.js";
import type { IAuthRepository } from "../auth/auth.repository.js";
import type { ITeacherRepository } from "../teachers/teacher.repository.js";
import type { NotificationDispatcher } from "../../utils/notificationDispatcher.js";
import {
  computeCurriculumMetrics,
  type ICourseRepository,
  normalizeCurriculumSections,
  slugifyText,
  toCategoryDto,
  toCourseDetailDto,
  toCourseReportDto,
  toCourseSummaryDto,
} from "./course.repository.js";

const EDITABLE_COURSE_STATUSES = new Set(["draft", "rejected"]);

export class CourseService {
  private notifications?: NotificationDispatcher;

  constructor(
    private readonly courseRepo: ICourseRepository,
    private readonly authRepo: IAuthRepository,
    private readonly teacherRepo: ITeacherRepository,
    private readonly mediaStorage: DocumentStorageProvider,
  ) {}

  public setNotifications(notifications: NotificationDispatcher): void {
    this.notifications = notifications;
  }

  private async requireApprovedTeacher(userId: string) {
    const user = await this.authRepo.findUserById(userId);
    if (!user) {
      throw new AppError("User account not found", 404, "USER_NOT_FOUND");
    }
    if (!user.capabilities.teacher || user.teacherStatus !== "approved") {
      throw new AppError(
        "Approved teacher capability is required to manage courses",
        403,
        "FORBIDDEN_CAPABILITY",
      );
    }
    const profile = await this.teacherRepo.findTeacherProfileByUserId(userId);
    return { user, teacherProfileId: profile?.id ?? null };
  }

  private async requireOwnedCourse(courseId: string, teacherId: string) {
    const course = await this.courseRepo.findCourseById(courseId);
    if (!course) {
      throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    }
    if (course.teacherId !== teacherId) {
      throw new AppError("You do not have permission to access this course", 403, "FORBIDDEN");
    }
    return course;
  }

  public async listPublicCategories(): Promise<CategoryDto[]> {
    const categories = await this.courseRepo.listCategories(true);
    return categories.map(toCategoryDto);
  }

  public async listAdminCategories(): Promise<CategoryDto[]> {
    const categories = await this.courseRepo.listCategories(false);
    return categories.map(toCategoryDto);
  }

  public async createCategoryAdmin(
    adminId: string,
    input: AdminCreateCategoryInput,
  ): Promise<CategoryDto> {
    const baseSlug = slugifyText(input.slug ?? input.name);
    if (!baseSlug) {
      throw new AppError("Unable to derive valid category slug", 400, "VALIDATION_ERROR");
    }

    const existingSlug = await this.courseRepo.findCategoryBySlug(baseSlug);
    if (existingSlug) {
      throw new AppError("A category with this slug already exists", 409, "CATEGORY_EXISTS");
    }

    if (input.parentId) {
      const parent = await this.courseRepo.findCategoryById(input.parentId);
      if (!parent) {
        throw new AppError("Parent category not found", 404, "CATEGORY_NOT_FOUND");
      }
      if (parent.parentId) {
        throw new AppError(
          "Subcategories cannot be nested more than two levels deep",
          400,
          "INVALID_PARENT_CATEGORY",
        );
      }
    }

    const created = await this.courseRepo.createCategory({
      ...input,
      slug: baseSlug,
    });

    await this.courseRepo.createAuditLog({
      actorId: adminId,
      action: "category.created",
      targetType: "category",
      targetId: created.id,
      metadata: { name: created.name, slug: created.slug, parentId: created.parentId },
    });

    return toCategoryDto(created);
  }

  public async updateCategoryAdmin(
    categoryId: string,
    adminId: string,
    input: AdminUpdateCategoryInput,
  ): Promise<CategoryDto> {
    const existing = await this.courseRepo.findCategoryById(categoryId);
    if (!existing) {
      throw new AppError("Category not found", 404, "CATEGORY_NOT_FOUND");
    }

    const nextSlug = input.slug ? slugifyText(input.slug) : undefined;
    if (nextSlug && nextSlug !== existing.slug) {
      const collision = await this.courseRepo.findCategoryBySlug(nextSlug);
      if (collision) {
        throw new AppError("Category slug is already in use", 409, "CATEGORY_EXISTS");
      }
    }

    if (Object.prototype.hasOwnProperty.call(input, "parentId") && input.parentId) {
      if (input.parentId === categoryId) {
        throw new AppError(
          "A category cannot be set as its own parent",
          400,
          "INVALID_PARENT_CATEGORY",
        );
      }
      const parent = await this.courseRepo.findCategoryById(input.parentId);
      if (!parent) {
        throw new AppError("Parent category not found", 404, "CATEGORY_NOT_FOUND");
      }
      if (parent.parentId) {
        throw new AppError(
          "Subcategories cannot be nested more than two levels deep",
          400,
          "INVALID_PARENT_CATEGORY",
        );
      }
    }

    const updated = await this.courseRepo.updateCategory(categoryId, {
      ...input,
      ...(nextSlug ? { slug: nextSlug } : {}),
    });

    if (!updated) {
      throw new AppError("Category not found", 404, "CATEGORY_NOT_FOUND");
    }

    await this.courseRepo.createAuditLog({
      actorId: adminId,
      action: "category.updated",
      targetType: "category",
      targetId: updated.id,
      metadata: { isActive: updated.isActive, name: updated.name, parentId: updated.parentId },
    });

    return toCategoryDto(updated);
  }

  public async deleteCategoryAdmin(
    categoryId: string,
    adminId: string,
    reassignToId?: string,
  ): Promise<{
    deletedId: string;
    reassignedCoursesCount: number;
    reassignedToId: string | null;
  }> {
    const existing = await this.courseRepo.findCategoryById(categoryId);
    if (!existing) {
      throw new AppError("Category not found", 404, "CATEGORY_NOT_FOUND");
    }

    const childCount = await this.courseRepo.countChildCategories(categoryId);
    if (childCount > 0) {
      throw new AppError(
        `This category has ${childCount} subcategory(ies). Reassign or remove subcategories first.`,
        409,
        "SUBCATEGORIES_EXIST",
      );
    }

    const counts = await this.courseRepo.countCoursesInCategory(categoryId);
    if (counts.total > 0 && !reassignToId) {
      const qualifier =
        counts.published > 0
          ? `${counts.published} published / ${counts.total} total course(s)`
          : `${counts.total} course(s)`;
      throw new AppError(
        `Cannot delete "${existing.name}" because it is assigned to ${qualifier}. Select another active category to reassign courses first.`,
        409,
        "CATEGORY_IN_USE",
      );
    }

    let validatedTargetId: string | undefined;
    if (reassignToId) {
      if (reassignToId === categoryId) {
        throw new AppError(
          "Reassignment target category must differ from the deleted category",
          400,
          "INVALID_REASSIGN_CATEGORY",
        );
      }
      const target = await this.courseRepo.findCategoryById(reassignToId);
      if (!target || !target.isActive) {
        throw new AppError(
          "Reassignment target category is invalid or inactive",
          400,
          "INVALID_REASSIGN_CATEGORY",
        );
      }
      validatedTargetId = target.id;
    }

    const deleted = await this.courseRepo.deleteCategory(categoryId, validatedTargetId);
    if (!deleted) {
      throw new AppError("Category not found", 404, "CATEGORY_NOT_FOUND");
    }

    await this.courseRepo.createAuditLog({
      actorId: adminId,
      action: "category.deleted",
      targetType: "category",
      targetId: categoryId,
      metadata: {
        name: existing.name,
        reassignedToId: validatedTargetId ?? null,
        reassignedCoursesCount: deleted.reassignedCoursesCount,
      },
    });

    return {
      deletedId: deleted.deletedId,
      reassignedCoursesCount: deleted.reassignedCoursesCount,
      reassignedToId: validatedTargetId ?? null,
    };
  }

  public async listPublicCourses(
    query: CourseCatalogQuery,
  ): Promise<PaginatedResult<CourseSummaryDto>> {
    return this.courseRepo.listPublicCourses(query);
  }

  public async getPublicCourseDetail(slugOrId: string): Promise<CourseDetailDto> {
    const course = await this.courseRepo.findCourseBySlugOrId(slugOrId);
    if (!course || course.status !== "published") {
      throw new AppError("Published course not found", 404, "COURSE_NOT_FOUND");
    }

    const reviewSummary = await this.courseRepo.getCourseReviewSummary(
      course.id,
      course.ratingAverage,
      course.ratingCount,
    );
    return toCourseDetailDto(course, reviewSummary, { publicView: true });
  }

  public async getPublicThumbnail(storageKey: string): Promise<{
    buffer: Buffer;
    mimeType: string;
  }> {
    const course = await this.courseRepo.findCourseByThumbnailKey(storageKey);
    if (!course || course.status !== "published") {
      throw new AppError("Course thumbnail not found", 404, "THUMBNAIL_NOT_FOUND");
    }

    const mimeType = inferThumbnailMimeType(storageKey);
    if (!mimeType) {
      throw new AppError("Invalid thumbnail format", 404, "THUMBNAIL_NOT_FOUND");
    }

    const buffer = await this.mediaStorage.readDocument(storageKey);
    return { buffer, mimeType };
  }

  public async reportCourse(
    courseId: string,
    reporterId: string,
    input: CreateCourseReportInput,
  ): Promise<CourseReportDto> {
    const course = await this.courseRepo.findCourseBySlugOrId(courseId);
    if (!course || course.status !== "published") {
      throw new AppError("Published course not found", 404, "COURSE_NOT_FOUND");
    }

    const report = await this.courseRepo.createCourseReport({
      courseId: course.id,
      reporterId,
      data: input,
    });

    await this.courseRepo.createAuditLog({
      actorId: reporterId,
      action: "course.reported",
      targetType: "course",
      targetId: course.id,
      metadata: { reportId: report.id, reason: report.reason },
    });

    return toCourseReportDto(report);
  }

  public async listTeacherCourses(teacherId: string): Promise<CourseSummaryDto[]> {
    await this.requireApprovedTeacher(teacherId);
    const courses = await this.courseRepo.listTeacherCourses(teacherId);
    return courses.map((course) => toCourseSummaryDto(course, { publicView: false }));
  }

  public async createCourseDraft(
    teacherId: string,
    input: CreateCourseInput,
  ): Promise<CourseDetailDto> {
    const { teacherProfileId } = await this.requireApprovedTeacher(teacherId);

    const category = await this.courseRepo.findCategoryById(input.categoryId);
    if (!category || !category.isActive) {
      throw new AppError("Selected category is invalid or inactive", 400, "INVALID_CATEGORY");
    }

    const baseSlug = slugifyText(input.title) || "course";
    const uniqueSuffix = crypto.randomBytes(3).toString("hex");
    const slug = `${baseSlug}-${uniqueSuffix}`;

    const created = await this.courseRepo.createCourse({
      teacherId,
      teacherProfileId,
      slug,
      data: input,
    });

    await this.courseRepo.createAuditLog({
      actorId: teacherId,
      action: "course.created",
      targetType: "course",
      targetId: created.id,
      metadata: { slug: created.slug },
    });

    return toCourseDetailDto(
      created,
      { ratingAverage: 0, ratingCount: 0, recentReviews: [] },
      { publicView: false },
    );
  }

  public async getTeacherCourseDetail(
    courseId: string,
    teacherId: string,
  ): Promise<CourseDetailDto> {
    await this.requireApprovedTeacher(teacherId);
    const course = await this.requireOwnedCourse(courseId, teacherId);
    const reviewSummary = await this.courseRepo.getCourseReviewSummary(
      course.id,
      course.ratingAverage,
      course.ratingCount,
    );
    return toCourseDetailDto(course, reviewSummary, { publicView: false });
  }

  public async updateTeacherCourse(
    courseId: string,
    teacherId: string,
    input: UpdateCourseInput,
  ): Promise<CourseDetailDto> {
    await this.requireApprovedTeacher(teacherId);
    const course = await this.requireOwnedCourse(courseId, teacherId);

    if (!EDITABLE_COURSE_STATUSES.has(course.status)) {
      throw new AppError(
        `Course metadata cannot be modified while status is '${course.status}'`,
        409,
        "COURSE_LOCKED",
      );
    }

    if (input.categoryId) {
      const category = await this.courseRepo.findCategoryById(input.categoryId);
      const isChangingCategory = input.categoryId !== course.categoryId;
      if (!category || (isChangingCategory && !category.isActive)) {
        throw new AppError("Selected category is invalid or inactive", 400, "INVALID_CATEGORY");
      }
    }

    const updated = await this.courseRepo.updateCourseMetadata(courseId, input);
    if (!updated) {
      throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    }

    const reviewSummary = await this.courseRepo.getCourseReviewSummary(
      updated.id,
      updated.ratingAverage,
      updated.ratingCount,
    );
    return toCourseDetailDto(updated, reviewSummary, { publicView: false });
  }

  public async updateTeacherCurriculum(
    courseId: string,
    teacherId: string,
    input: UpdateCourseCurriculumInput,
  ): Promise<CourseDetailDto> {
    await this.requireApprovedTeacher(teacherId);
    const course = await this.requireOwnedCourse(courseId, teacherId);

    if (!EDITABLE_COURSE_STATUSES.has(course.status)) {
      throw new AppError(
        `Curriculum cannot be modified while course status is '${course.status}'`,
        409,
        "COURSE_LOCKED",
      );
    }

    const normalizedSections = normalizeCurriculumSections(input.sections);

    const { totalDurationMinutes, totalLessons } = computeCurriculumMetrics(normalizedSections);
    const updated = await this.courseRepo.updateCourseCurriculum(
      courseId,
      normalizedSections,
      totalDurationMinutes,
      totalLessons,
    );
    if (!updated) {
      throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    }

    const reviewSummary = await this.courseRepo.getCourseReviewSummary(
      updated.id,
      updated.ratingAverage,
      updated.ratingCount,
    );
    return toCourseDetailDto(updated, reviewSummary, { publicView: false });
  }

  public async uploadTeacherThumbnail(
    courseId: string,
    teacherId: string,
    file: Express.Multer.File | undefined,
  ): Promise<CourseDetailDto> {
    await this.requireApprovedTeacher(teacherId);
    const course = await this.requireOwnedCourse(courseId, teacherId);

    if (!EDITABLE_COURSE_STATUSES.has(course.status)) {
      throw new AppError(
        `Thumbnail cannot be changed while course status is '${course.status}'`,
        409,
        "COURSE_LOCKED",
      );
    }

    if (!file) {
      throw new AppError("Thumbnail image file is required", 400, "FILE_REQUIRED");
    }

    const validated = validateUploadedCourseThumbnail(file);
    const newStorageKey = await this.mediaStorage.saveDocument({
      buffer: file.buffer,
      extension: validated.extension,
    });

    if (course.thumbnailStorageKey) {
      await this.mediaStorage.deleteDocument(course.thumbnailStorageKey);
    }

    const updated = await this.courseRepo.updateCourseMetadata(courseId, {
      thumbnailStorageKey: newStorageKey,
    });
    if (!updated) {
      await this.mediaStorage.deleteDocument(newStorageKey);
      throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    }

    const reviewSummary = await this.courseRepo.getCourseReviewSummary(
      updated.id,
      updated.ratingAverage,
      updated.ratingCount,
    );
    return toCourseDetailDto(updated, reviewSummary, { publicView: false });
  }

  public async getTeacherCourseThumbnail(
    courseId: string,
    teacherId: string,
  ): Promise<{ buffer: Buffer; mimeType: string }> {
    await this.requireApprovedTeacher(teacherId);
    const course = await this.requireOwnedCourse(courseId, teacherId);
    if (!course.thumbnailStorageKey) {
      throw new AppError("Course thumbnail not found", 404, "THUMBNAIL_NOT_FOUND");
    }
    const mimeType = inferThumbnailMimeType(course.thumbnailStorageKey);
    if (!mimeType) {
      throw new AppError("Invalid thumbnail format", 404, "THUMBNAIL_NOT_FOUND");
    }
    const buffer = await this.mediaStorage.readDocument(course.thumbnailStorageKey);
    return { buffer, mimeType };
  }

  public async removeTeacherThumbnail(
    courseId: string,
    teacherId: string,
  ): Promise<CourseDetailDto> {
    await this.requireApprovedTeacher(teacherId);
    const course = await this.requireOwnedCourse(courseId, teacherId);

    if (!EDITABLE_COURSE_STATUSES.has(course.status)) {
      throw new AppError(
        `Thumbnail cannot be removed while course status is '${course.status}'`,
        409,
        "COURSE_LOCKED",
      );
    }

    if (course.thumbnailStorageKey) {
      await this.mediaStorage.deleteDocument(course.thumbnailStorageKey);
    }

    const updated = await this.courseRepo.updateCourseMetadata(courseId, {
      thumbnailStorageKey: null,
    });
    if (!updated) {
      throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    }

    const reviewSummary = await this.courseRepo.getCourseReviewSummary(
      updated.id,
      updated.ratingAverage,
      updated.ratingCount,
    );
    return toCourseDetailDto(updated, reviewSummary, { publicView: false });
  }

  public async uploadTeacherLessonMedia(
    courseId: string,
    lessonId: string,
    teacherId: string,
    file: Express.Multer.File | undefined,
  ): Promise<CourseDetailDto> {
    await this.requireApprovedTeacher(teacherId);
    const course = await this.requireOwnedCourse(courseId, teacherId);

    if (!EDITABLE_COURSE_STATUSES.has(course.status)) {
      throw new AppError(
        `Lesson media cannot be changed while course status is '${course.status}'`,
        409,
        "COURSE_LOCKED",
      );
    }

    let existingMediaKey: string | null = null;
    let foundLesson = false;
    for (const section of course.sections) {
      const lesson = section.lessons.find((item) => item.lessonId === lessonId);
      if (lesson) {
        foundLesson = true;
        existingMediaKey = lesson.mediaAssetKey;
        break;
      }
    }

    if (!foundLesson) {
      throw new AppError("Lesson not found in course curriculum", 404, "LESSON_NOT_FOUND");
    }

    if (!file) {
      throw new AppError("Lesson media file is required", 400, "FILE_REQUIRED");
    }

    const validated = validateUploadedCourseMedia(file);
    const newStorageKey = await this.mediaStorage.saveDocument({
      buffer: file.buffer,
      extension: validated.extension,
    });

    const updated = await this.courseRepo.updateCourseLessonMediaKey(
      courseId,
      lessonId,
      newStorageKey,
    );
    if (!updated) {
      await this.mediaStorage.deleteDocument(newStorageKey);
      throw new AppError("Course or lesson not found", 404, "LESSON_NOT_FOUND");
    }

    if (existingMediaKey && existingMediaKey !== newStorageKey) {
      await this.mediaStorage.deleteDocument(existingMediaKey);
    }

    const reviewSummary = await this.courseRepo.getCourseReviewSummary(
      updated.id,
      updated.ratingAverage,
      updated.ratingCount,
    );
    return toCourseDetailDto(updated, reviewSummary, { publicView: false });
  }

  public async submitTeacherCourse(courseId: string, teacherId: string): Promise<CourseDetailDto> {
    await this.requireApprovedTeacher(teacherId);
    const course = await this.requireOwnedCourse(courseId, teacherId);

    if (!EDITABLE_COURSE_STATUSES.has(course.status)) {
      throw new AppError(
        `Course cannot be submitted from status '${course.status}'`,
        409,
        "COURSE_LOCKED",
      );
    }

    const category = await this.courseRepo.findCategoryById(course.categoryId);
    if (!category || !category.isActive) {
      throw new AppError("Course must belong to an active category", 400, "COURSE_INCOMPLETE");
    }

    if (!course.title || !course.description) {
      throw new AppError(
        "Title and description are required before submission",
        400,
        "COURSE_INCOMPLETE",
      );
    }

    if (course.sections.length === 0 || course.totalLessons === 0) {
      throw new AppError(
        "Course must include at least one section and one lesson before submitting for review",
        400,
        "COURSE_INCOMPLETE",
      );
    }

    const submitted = await this.courseRepo.updateCourseStatus({
      courseId,
      status: "pending_review",
    });
    if (!submitted) {
      throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    }

    await this.courseRepo.createAuditLog({
      actorId: teacherId,
      action: "course.submitted",
      targetType: "course",
      targetId: submitted.id,
      metadata: { totalLessons: submitted.totalLessons },
    });

    await this.notifications?.notifyAdminsAndOwners({
      type: "moderation",
      title: `Course awaiting review: ${submitted.title}`,
      body: "An instructor submitted a course for publication moderation.",
      link: "/owner",
    });

    const reviewSummary = await this.courseRepo.getCourseReviewSummary(
      submitted.id,
      submitted.ratingAverage,
      submitted.ratingCount,
    );
    return toCourseDetailDto(submitted, reviewSummary, { publicView: false });
  }

  public async listCoursesAdmin(
    query: AdminCoursesQuery,
  ): Promise<PaginatedResult<CourseSummaryDto>> {
    return this.courseRepo.listAdminCourses(query);
  }

  public async getCourseAdminDetail(courseId: string): Promise<CourseDetailDto> {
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

  public async moderateCourseAdmin(
    courseId: string,
    adminId: string,
    input: AdminCourseModerationInput,
  ): Promise<CourseDetailDto> {
    const course = await this.courseRepo.findCourseById(courseId);
    if (!course) {
      throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    }

    const now = new Date();
    let nextStatus = course.status;
    let publishedAt = course.publishedAt;

    if (input.action === "publish") {
      if (course.status !== "pending_review" && course.status !== "rejected") {
        throw new AppError(
          `Cannot publish course from status '${course.status}'`,
          409,
          "INVALID_MODERATION_TRANSITION",
        );
      }
      nextStatus = "published";
      publishedAt = course.publishedAt ?? now;
    } else if (input.action === "reject") {
      if (course.status !== "pending_review" && course.status !== "published") {
        throw new AppError(
          `Cannot reject course from status '${course.status}'`,
          409,
          "INVALID_MODERATION_TRANSITION",
        );
      }
      nextStatus = "rejected";
    } else if (input.action === "suspend") {
      if (course.status !== "published") {
        throw new AppError(
          `Only published courses can be suspended`,
          409,
          "INVALID_MODERATION_TRANSITION",
        );
      }
      nextStatus = "suspended";
    } else if (input.action === "restore") {
      if (course.status !== "suspended" && course.status !== "archived") {
        throw new AppError(
          `Only suspended or archived courses can be restored`,
          409,
          "INVALID_MODERATION_TRANSITION",
        );
      }
      nextStatus = "published";
      publishedAt = course.publishedAt ?? now;
    } else if (input.action === "unpublish") {
      if (course.status !== "published") {
        throw new AppError(
          `Only published courses can be unpublished`,
          409,
          "INVALID_MODERATION_TRANSITION",
        );
      }
      nextStatus = "draft";
    } else if (input.action === "archive") {
      if (course.status === "archived") {
        throw new AppError(`Course is already archived`, 409, "INVALID_MODERATION_TRANSITION");
      }
      nextStatus = "archived";
    }

    const updated = await this.courseRepo.updateCourseStatus({
      courseId,
      status: nextStatus,
      moderationNotes: input.notes ?? "",
      moderatedBy: adminId,
      moderatedAt: now,
      publishedAt,
    });
    if (!updated) {
      throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    }

    await this.courseRepo.createAuditLog({
      actorId: adminId,
      action: `course.${input.action}`,
      targetType: "course",
      targetId: updated.id,
      metadata: {
        previousStatus: course.status,
        nextStatus: updated.status,
        notes: input.notes ?? "",
      },
    });

    await this.notifications?.notifyUsers([
      {
        userId: updated.teacherId,
        type: "moderation",
        title: `Course ${updated.status}: ${updated.title}`,
        body: input.notes || `Moderation action "${input.action}" applied to your course.`,
        link: `/teacher/courses/${updated.id}/edit`,
      },
    ]);

    const reviewSummary = await this.courseRepo.getCourseReviewSummary(
      updated.id,
      updated.ratingAverage,
      updated.ratingCount,
    );
    return toCourseDetailDto(updated, reviewSummary, { publicView: false });
  }

  public async listCourseReportsAdmin(
    query: AdminCourseReportsQuery,
  ): Promise<PaginatedResult<CourseReportDto>> {
    return this.courseRepo.listCourseReports(query);
  }

  public async resolveCourseReportAdmin(
    reportId: string,
    adminId: string,
    input: AdminResolveCourseReportInput,
  ): Promise<CourseReportDto> {
    const updated = await this.courseRepo.resolveCourseReport(reportId, adminId, input);
    if (!updated) {
      throw new AppError("Course report not found", 404, "REPORT_NOT_FOUND");
    }

    await this.courseRepo.createAuditLog({
      actorId: adminId,
      action: `course_report.${input.status}`,
      targetType: "courseReport",
      targetId: updated.id,
      metadata: { courseId: updated.courseId },
    });

    return toCourseReportDto(updated);
  }
}
