import crypto from "node:crypto";
import { COURSE_ENDPOINTS } from "@skillsphere/api-contracts";
import type {
  CategoryDto,
  CourseCertificateSettingsDto,
  CourseDetailDto,
  CourseInstructorSummaryDto,
  CourseLevel,
  CoursePricingDto,
  CoursePromoVideoMetaDto,
  CourseReportDto,
  CourseReportReason,
  CourseReportStatus,
  CourseReviewSummaryDto,
  CourseSectionDto,
  CourseStatus,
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
  UpdateCourseInput,
} from "@skillsphere/validation";
import mongoose from "mongoose";
import {
  AuditLogModel,
  CategoryModel,
  CourseModel,
  CourseReportModel,
  type EmbeddedCourseSection,
  TeacherProfileModel,
  UserModel,
} from "../../database/models/index.js";
import type { IAuthRepository } from "../auth/auth.repository.js";
import type { ITeacherRepository } from "../teachers/teacher.repository.js";

export interface StoredCategoryRecord {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  parentId: string | null;
  parentName?: string | null;
  courseCount?: number;
  isActive: boolean;
  displayOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface StoredCourseRecord {
  id: string;
  teacherId: string;
  teacherProfileId: string | null;
  instructor?: CourseInstructorSummaryDto;
  title: string;
  slug: string;
  subtitle: string;
  description: string;
  categoryId: string;
  categoryName?: string;
  categorySlug?: string;
  level: CourseLevel;
  language: string;
  thumbnailStorageKey: string | null;
  promoVideoMeta: CoursePromoVideoMetaDto | null;
  certificateSettings?: CourseCertificateSettingsDto;
  pricing: CoursePricingDto;
  learningOutcomes: string[];
  prerequisites: string[];
  tags: string[];
  sections: EmbeddedCourseSection[];
  totalDurationMinutes: number;
  totalLessons: number;
  status: CourseStatus;
  moderationNotes: string;
  moderatedBy: string | null;
  moderatedAt: Date | null;
  ratingAverage: number;
  ratingCount: number;
  enrollmentCount: number;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface StoredCourseReportRecord {
  id: string;
  courseId: string;
  courseTitle?: string;
  courseSlug?: string;
  reporterId: string;
  reporterEmail?: string;
  reason: CourseReportReason;
  details: string;
  status: CourseReportStatus;
  resolvedBy: string | null;
  resolutionNotes: string;
  createdAt: Date;
  updatedAt: Date;
}

export function slugifyText(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
}

export function computeCurriculumMetrics(sections: EmbeddedCourseSection[]): {
  totalDurationMinutes: number;
  totalLessons: number;
} {
  let totalDurationMinutes = 0;
  let totalLessons = 0;
  for (const section of sections) {
    totalLessons += section.lessons.length;
    for (const lesson of section.lessons) {
      totalDurationMinutes += lesson.durationMinutes;
    }
  }
  return { totalDurationMinutes, totalLessons };
}

export function normalizeCurriculumSections(
  sections: Array<{
    sectionId?: string;
    title: string;
    description?: string;
    order: number;
    lessons: Array<{
      lessonId?: string;
      title: string;
      description?: string;
      type: EmbeddedCourseSection["lessons"][number]["type"];
      durationMinutes: number;
      isFreePreview: boolean;
      isMandatory?: boolean;
      mediaAssetKey?: string | null;
      captionsVtt?: string | null;
      order: number;
    }>;
  }>,
): EmbeddedCourseSection[] {
  return [...sections]
    .sort((a, b) => a.order - b.order)
    .map((section, sectionIdx) => ({
      sectionId: section.sectionId ?? crypto.randomUUID(),
      title: section.title,
      description: section.description ?? "",
      order: sectionIdx,
      lessons: [...section.lessons]
        .sort((a, b) => a.order - b.order)
        .map((lesson, lessonIdx) => ({
          lessonId: lesson.lessonId ?? crypto.randomUUID(),
          title: lesson.title,
          description: lesson.description ?? "",
          type: lesson.type,
          durationMinutes: lesson.durationMinutes,
          isFreePreview: lesson.isFreePreview,
          isMandatory: lesson.isMandatory ?? true,
          mediaAssetKey: lesson.mediaAssetKey ?? null,
          captionsVtt: lesson.captionsVtt ?? null,
          order: lessonIdx,
        })),
    }));
}

export function toCategoryDto(record: StoredCategoryRecord): CategoryDto {
  return {
    id: record.id,
    name: record.name,
    slug: record.slug,
    description: record.description,
    icon: record.icon,
    parentId: record.parentId ?? null,
    parentName: record.parentName ?? null,
    courseCount: record.courseCount ?? 0,
    isActive: record.isActive,
    displayOrder: record.displayOrder,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function toCourseSummaryDto(
  record: StoredCourseRecord,
  options: { publicView: boolean },
): CourseSummaryDto {
  const showThumbnail = options.publicView
    ? record.status === "published" && Boolean(record.thumbnailStorageKey)
    : Boolean(record.thumbnailStorageKey);

  return {
    id: record.id,
    teacherId: record.teacherId,
    teacherProfileId: record.teacherProfileId,
    ...(record.instructor ? { instructor: record.instructor } : {}),
    title: record.title,
    slug: record.slug,
    subtitle: record.subtitle,
    categoryId: record.categoryId,
    ...(record.categoryName ? { categoryName: record.categoryName } : {}),
    ...(record.categorySlug ? { categorySlug: record.categorySlug } : {}),
    level: record.level,
    language: record.language,
    thumbnailUrl:
      showThumbnail && record.thumbnailStorageKey
        ? COURSE_ENDPOINTS.thumbnail(record.thumbnailStorageKey)
        : null,
    pricing: (() => {
      const discountPercent = record.pricing.isFree ? 0 : (record.pricing.discountPercent ?? 0);
      const effectiveAmount = record.pricing.isFree
        ? 0
        : Number((record.pricing.amount * (1 - discountPercent / 100)).toFixed(2));
      return {
        ...record.pricing,
        discountPercent,
        effectiveAmount,
      };
    })(),
    tags: [...record.tags],
    totalDurationMinutes: record.totalDurationMinutes,
    totalLessons: record.totalLessons,
    status: record.status,
    ratingAverage: record.ratingAverage,
    ratingCount: record.ratingCount,
    enrollmentCount: record.enrollmentCount,
    publishedAt: record.publishedAt ? record.publishedAt.toISOString() : null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function toCourseDetailDto(
  record: StoredCourseRecord,
  reviewSummary: CourseReviewSummaryDto,
  options: { publicView: boolean },
): CourseDetailDto {
  const summary = toCourseSummaryDto(record, options);

  const sections: CourseSectionDto[] = [...record.sections]
    .sort((a, b) => a.order - b.order)
    .map((section) => ({
      sectionId: section.sectionId,
      title: section.title,
      description: section.description,
      order: section.order,
      lessons: [...section.lessons]
        .sort((a, b) => a.order - b.order)
        .map((lesson) => ({
          lessonId: lesson.lessonId,
          title: lesson.title,
          description: lesson.description,
          type: lesson.type,
          durationMinutes: lesson.durationMinutes,
          isFreePreview: lesson.isFreePreview,
          isMandatory: lesson.isMandatory !== false,
          mediaAssetKey: options.publicView
            ? lesson.isFreePreview
              ? lesson.mediaAssetKey
              : null
            : lesson.mediaAssetKey,
          captionsVtt: lesson.captionsVtt ?? null,
          order: lesson.order,
        })),
    }));

  return {
    ...summary,
    description: record.description,
    promoVideoMeta: record.promoVideoMeta ? { ...record.promoVideoMeta } : null,
    certificateSettings: record.certificateSettings
      ? { ...record.certificateSettings }
      : {
          requireAllMandatoryLessons: true,
          requireAllQuizzesPassed: true,
          minimumQuizPassingPercent: 70,
          requireFinalAssessment: false,
          finalAssessmentLessonId: null,
        },
    learningOutcomes: [...record.learningOutcomes],
    prerequisites: [...record.prerequisites],
    sections,
    ...(!options.publicView
      ? {
          moderationNotes: record.moderationNotes,
          moderatedBy: record.moderatedBy,
          moderatedAt: record.moderatedAt ? record.moderatedAt.toISOString() : null,
        }
      : {}),
    reviewSummary,
  };
}

export function toCourseReportDto(record: StoredCourseReportRecord): CourseReportDto {
  return {
    id: record.id,
    courseId: record.courseId,
    ...(record.courseTitle ? { courseTitle: record.courseTitle } : {}),
    ...(record.courseSlug ? { courseSlug: record.courseSlug } : {}),
    reporterId: record.reporterId,
    ...(record.reporterEmail ? { reporterEmail: record.reporterEmail } : {}),
    reason: record.reason,
    details: record.details,
    status: record.status,
    resolvedBy: record.resolvedBy,
    resolutionNotes: record.resolutionNotes,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export interface ICourseRepository {
  listCategories(activeOnly: boolean): Promise<StoredCategoryRecord[]>;
  findCategoryById(id: string): Promise<StoredCategoryRecord | null>;
  findCategoryBySlug(slug: string): Promise<StoredCategoryRecord | null>;
  countCoursesInCategory(id: string): Promise<{ total: number; published: number }>;
  countChildCategories(id: string): Promise<number>;
  createCategory(
    input: Omit<AdminCreateCategoryInput, "parentId"> & { slug: string; parentId?: string | null },
  ): Promise<StoredCategoryRecord>;
  updateCategory(id: string, input: AdminUpdateCategoryInput): Promise<StoredCategoryRecord | null>;
  deleteCategory(
    id: string,
    reassignToId?: string,
  ): Promise<{ deletedId: string; reassignedCoursesCount: number } | null>;

  createCourse(input: {
    teacherId: string;
    teacherProfileId: string | null;
    slug: string;
    data: CreateCourseInput;
  }): Promise<StoredCourseRecord>;
  findCourseById(courseId: string): Promise<StoredCourseRecord | null>;
  findCourseBySlugOrId(slugOrId: string): Promise<StoredCourseRecord | null>;
  findCourseByThumbnailKey(storageKey: string): Promise<StoredCourseRecord | null>;
  updateCourseMetadata(
    courseId: string,
    updates: UpdateCourseInput & { thumbnailStorageKey?: string | null },
  ): Promise<StoredCourseRecord | null>;
  updateCourseCurriculum(
    courseId: string,
    sections: EmbeddedCourseSection[],
    totalDurationMinutes: number,
    totalLessons: number,
  ): Promise<StoredCourseRecord | null>;
  updateCourseLessonMediaKey(
    courseId: string,
    lessonId: string,
    mediaAssetKey: string | null,
  ): Promise<StoredCourseRecord | null>;
  updateCourseStatus(input: {
    courseId: string;
    status: CourseStatus;
    moderationNotes?: string;
    moderatedBy?: string | null;
    moderatedAt?: Date | null;
    publishedAt?: Date | null;
  }): Promise<StoredCourseRecord | null>;

  listPublicCourses(query: CourseCatalogQuery): Promise<PaginatedResult<CourseSummaryDto>>;
  listTeacherCourses(teacherId: string): Promise<StoredCourseRecord[]>;
  listAdminCourses(query: AdminCoursesQuery): Promise<PaginatedResult<CourseSummaryDto>>;

  updateCourseRatingStats(
    courseId: string,
    ratingAverage: number,
    ratingCount: number,
  ): Promise<void>;
  incrementCourseEnrollmentCount(courseId: string, delta: number): Promise<void>;

  getCourseReviewSummary(
    courseId: string,
    ratingAverage: number,
    ratingCount: number,
  ): Promise<CourseReviewSummaryDto>;

  createCourseReport(input: {
    courseId: string;
    reporterId: string;
    data: CreateCourseReportInput;
  }): Promise<StoredCourseReportRecord>;
  listCourseReports(query: AdminCourseReportsQuery): Promise<PaginatedResult<CourseReportDto>>;
  resolveCourseReport(
    reportId: string,
    adminId: string,
    input: AdminResolveCourseReportInput,
  ): Promise<StoredCourseReportRecord | null>;

  createAuditLog(input: {
    actorId: string;
    action: string;
    targetType: string;
    targetId: string;
    metadata?: Record<string, unknown>;
  }): Promise<void>;
}

function mapMongoCategory(doc: {
  _id: mongoose.Types.ObjectId;
  name: string;
  slug: string;
  description: string;
  icon: string;
  parentId?: mongoose.Types.ObjectId | null;
  isActive: boolean;
  displayOrder: number;
  createdAt: Date;
  updatedAt: Date;
}): StoredCategoryRecord {
  return {
    id: doc._id.toString(),
    name: doc.name,
    slug: doc.slug,
    description: doc.description,
    icon: doc.icon,
    parentId: doc.parentId ? doc.parentId.toString() : null,
    isActive: doc.isActive,
    displayOrder: doc.displayOrder,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function isObjectIdString(value: string): boolean {
  return mongoose.Types.ObjectId.isValid(value) && /^[a-fA-F0-9]{24}$/.test(value);
}

export class MongoCourseRepository implements ICourseRepository {
  private async enrichCourse(doc: {
    _id: mongoose.Types.ObjectId;
    teacherId: mongoose.Types.ObjectId;
    teacherProfileId: mongoose.Types.ObjectId | null;
    title: string;
    slug: string;
    subtitle: string;
    description: string;
    categoryId: mongoose.Types.ObjectId;
    level: CourseLevel;
    language: string;
    thumbnailStorageKey: string | null;
    promoVideoMeta: CoursePromoVideoMetaDto | null;
    certificateSettings?: CourseCertificateSettingsDto;
    pricing: CoursePricingDto;
    learningOutcomes: string[];
    prerequisites: string[];
    tags: string[];
    sections: EmbeddedCourseSection[];
    totalDurationMinutes: number;
    totalLessons: number;
    status: CourseStatus;
    moderationNotes: string;
    moderatedBy: mongoose.Types.ObjectId | null;
    moderatedAt: Date | null;
    ratingAverage: number;
    ratingCount: number;
    enrollmentCount: number;
    publishedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }): Promise<StoredCourseRecord> {
    const [category, profile, user, teacherStats] = await Promise.all([
      CategoryModel.findById(doc.categoryId).lean(),
      TeacherProfileModel.findOne({ userId: doc.teacherId }).lean(),
      UserModel.findById(doc.teacherId).select("fullName headline").lean(),
      CourseModel.aggregate<{ publishedCoursesCount: number; totalStudentsCount: number }>([
        { $match: { teacherId: doc.teacherId, status: "published" } },
        {
          $group: {
            _id: null,
            publishedCoursesCount: { $sum: 1 },
            totalStudentsCount: { $sum: "$enrollmentCount" },
          },
        },
      ]),
    ]);
    const stats = teacherStats[0];

    const instructor: CourseInstructorSummaryDto | undefined = profile
      ? {
          userId: doc.teacherId.toString(),
          teacherProfileId: profile._id.toString(),
          displayName: profile.displayName,
          headline: profile.headline,
          bio: profile.bio,
          qualificationsSummary: profile.qualificationsSummary,
          languages: [...profile.languages],
          expertiseAreas: [...profile.expertiseAreas],
          isVerifiedEducator: profile.isVerifiedEducator,
          ...(stats
            ? {
                publishedCoursesCount: stats.publishedCoursesCount,
                totalStudentsCount: stats.totalStudentsCount,
              }
            : {}),
        }
      : user
        ? {
            userId: doc.teacherId.toString(),
            displayName: user.fullName,
            headline: user.headline ?? "",
            expertiseAreas: [],
            isVerifiedEducator: false,
            ...(stats
              ? {
                  publishedCoursesCount: stats.publishedCoursesCount,
                  totalStudentsCount: stats.totalStudentsCount,
                }
              : {}),
          }
        : undefined;

    return {
      id: doc._id.toString(),
      teacherId: doc.teacherId.toString(),
      teacherProfileId: doc.teacherProfileId ? doc.teacherProfileId.toString() : null,
      ...(instructor ? { instructor } : {}),
      title: doc.title,
      slug: doc.slug,
      subtitle: doc.subtitle,
      description: doc.description,
      categoryId: doc.categoryId.toString(),
      ...(category ? { categoryName: category.name, categorySlug: category.slug } : {}),
      level: doc.level,
      language: doc.language,
      thumbnailStorageKey: doc.thumbnailStorageKey,
      promoVideoMeta: doc.promoVideoMeta,
      certificateSettings: doc.certificateSettings
        ? { ...doc.certificateSettings }
        : {
            requireAllMandatoryLessons: true,
            requireAllQuizzesPassed: true,
            minimumQuizPassingPercent: 70,
            requireFinalAssessment: false,
            finalAssessmentLessonId: null,
          },
      pricing: { ...doc.pricing },
      learningOutcomes: [...doc.learningOutcomes],
      prerequisites: [...doc.prerequisites],
      tags: [...doc.tags],
      sections: doc.sections.map((section) => ({
        ...section,
        lessons: section.lessons.map((lesson) => ({ ...lesson })),
      })),
      totalDurationMinutes: doc.totalDurationMinutes,
      totalLessons: doc.totalLessons,
      status: doc.status,
      moderationNotes: doc.moderationNotes,
      moderatedBy: doc.moderatedBy ? doc.moderatedBy.toString() : null,
      moderatedAt: doc.moderatedAt,
      ratingAverage: doc.ratingAverage,
      ratingCount: doc.ratingCount,
      enrollmentCount: doc.enrollmentCount,
      publishedAt: doc.publishedAt,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  }

  public async listCategories(activeOnly: boolean): Promise<StoredCategoryRecord[]> {
    const filter = activeOnly ? { isActive: true } : {};
    const [docs, allDocs, courseCounts] = await Promise.all([
      CategoryModel.find(filter).sort({ displayOrder: 1, name: 1 }).lean(),
      CategoryModel.find().select("_id name").lean(),
      CourseModel.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
        { $match: activeOnly ? { status: "published" } : { status: { $ne: "archived" } } },
        { $group: { _id: "$categoryId", count: { $sum: 1 } } },
      ]),
    ]);
    const nameMap = new Map(allDocs.map((d) => [d._id.toString(), d.name]));
    const countMap = new Map(
      courseCounts.filter((c) => c._id).map((c) => [c._id.toString(), c.count]),
    );
    return docs.map((doc) => {
      const mapped = mapMongoCategory(doc);
      return {
        ...mapped,
        parentName: mapped.parentId ? (nameMap.get(mapped.parentId) ?? null) : null,
        courseCount: countMap.get(mapped.id) ?? 0,
      };
    });
  }

  public async findCategoryById(id: string): Promise<StoredCategoryRecord | null> {
    if (!isObjectIdString(id)) return null;
    const doc = await CategoryModel.findById(id).lean();
    return doc ? mapMongoCategory(doc) : null;
  }

  public async findCategoryBySlug(slug: string): Promise<StoredCategoryRecord | null> {
    const doc = await CategoryModel.findOne({ slug: slug.toLowerCase() }).lean();
    return doc ? mapMongoCategory(doc) : null;
  }

  public async countCoursesInCategory(id: string): Promise<{ total: number; published: number }> {
    if (!isObjectIdString(id)) return { total: 0, published: 0 };
    const [total, published] = await Promise.all([
      CourseModel.countDocuments({ categoryId: id }),
      CourseModel.countDocuments({ categoryId: id, status: "published" }),
    ]);
    return { total, published };
  }

  public async countChildCategories(id: string): Promise<number> {
    if (!isObjectIdString(id)) return 0;
    return CategoryModel.countDocuments({ parentId: id });
  }

  public async createCategory(
    input: Omit<AdminCreateCategoryInput, "parentId"> & { slug: string; parentId?: string | null },
  ): Promise<StoredCategoryRecord> {
    const created = await CategoryModel.create({
      name: input.name,
      slug: input.slug,
      description: input.description,
      icon: input.icon ?? "BookOpen",
      parentId: input.parentId ? new mongoose.Types.ObjectId(input.parentId) : null,
      isActive: input.isActive ?? true,
      displayOrder: input.displayOrder ?? 0,
    });
    const mapped = mapMongoCategory(created.toObject());
    const parent = mapped.parentId ? await CategoryModel.findById(mapped.parentId).lean() : null;
    return {
      ...mapped,
      parentName: parent?.name ?? null,
      courseCount: 0,
    };
  }

  public async updateCategory(
    id: string,
    input: AdminUpdateCategoryInput,
  ): Promise<StoredCategoryRecord | null> {
    if (!isObjectIdString(id)) return null;
    const updateDoc: Record<string, unknown> = { ...input };
    if (Object.prototype.hasOwnProperty.call(input, "parentId")) {
      updateDoc.parentId = input.parentId ? new mongoose.Types.ObjectId(input.parentId) : null;
    }
    const updated = await CategoryModel.findByIdAndUpdate(
      id,
      { $set: updateDoc },
      { new: true },
    ).lean();
    if (!updated) return null;
    const mapped = mapMongoCategory(updated);
    const [parent, counts] = await Promise.all([
      mapped.parentId ? CategoryModel.findById(mapped.parentId).lean() : null,
      this.countCoursesInCategory(mapped.id),
    ]);
    return {
      ...mapped,
      parentName: parent?.name ?? null,
      courseCount: counts.total,
    };
  }

  public async deleteCategory(
    id: string,
    reassignToId?: string,
  ): Promise<{ deletedId: string; reassignedCoursesCount: number } | null> {
    if (!isObjectIdString(id)) return null;
    let reassignedCoursesCount = 0;
    if (reassignToId) {
      if (!isObjectIdString(reassignToId)) return null;
      const moveRes = await CourseModel.updateMany(
        { categoryId: id },
        { $set: { categoryId: new mongoose.Types.ObjectId(reassignToId) } },
      );
      reassignedCoursesCount = moveRes.modifiedCount ?? 0;
    }
    const deleted = await CategoryModel.findByIdAndDelete(id).lean();
    if (!deleted) return null;
    return { deletedId: id, reassignedCoursesCount };
  }

  public async createCourse(input: {
    teacherId: string;
    teacherProfileId: string | null;
    slug: string;
    data: CreateCourseInput;
  }): Promise<StoredCourseRecord> {
    const created = await CourseModel.create({
      teacherId: input.teacherId,
      teacherProfileId: input.teacherProfileId,
      title: input.data.title,
      slug: input.slug,
      subtitle: input.data.subtitle,
      description: input.data.description,
      categoryId: input.data.categoryId,
      level: input.data.level,
      language: input.data.language,
      pricing: input.data.pricing,
      learningOutcomes: input.data.learningOutcomes ?? [],
      prerequisites: input.data.prerequisites ?? [],
      tags: input.data.tags ?? [],
      promoVideoMeta: input.data.promoVideoMeta ?? null,
      ...(input.data.certificateSettings
        ? { certificateSettings: input.data.certificateSettings }
        : {}),
      status: "draft",
    });
    return this.enrichCourse(created.toObject());
  }

  public async findCourseById(courseId: string): Promise<StoredCourseRecord | null> {
    if (!isObjectIdString(courseId)) return null;
    const doc = await CourseModel.findById(courseId).lean();
    return doc ? this.enrichCourse(doc) : null;
  }

  public async findCourseBySlugOrId(slugOrId: string): Promise<StoredCourseRecord | null> {
    const filter = isObjectIdString(slugOrId)
      ? { $or: [{ _id: slugOrId }, { slug: slugOrId.toLowerCase() }] }
      : { slug: slugOrId.toLowerCase() };
    const doc = await CourseModel.findOne(filter).lean();
    return doc ? this.enrichCourse(doc) : null;
  }

  public async findCourseByThumbnailKey(storageKey: string): Promise<StoredCourseRecord | null> {
    const doc = await CourseModel.findOne({ thumbnailStorageKey: storageKey }).lean();
    return doc ? this.enrichCourse(doc) : null;
  }

  public async updateCourseMetadata(
    courseId: string,
    updates: UpdateCourseInput & { thumbnailStorageKey?: string | null },
  ): Promise<StoredCourseRecord | null> {
    if (!isObjectIdString(courseId)) return null;
    const updated = await CourseModel.findByIdAndUpdate(
      courseId,
      { $set: updates },
      { new: true },
    ).lean();
    return updated ? this.enrichCourse(updated) : null;
  }

  public async updateCourseCurriculum(
    courseId: string,
    sections: EmbeddedCourseSection[],
    totalDurationMinutes: number,
    totalLessons: number,
  ): Promise<StoredCourseRecord | null> {
    if (!isObjectIdString(courseId)) return null;
    const updated = await CourseModel.findByIdAndUpdate(
      courseId,
      { $set: { sections, totalDurationMinutes, totalLessons } },
      { new: true },
    ).lean();
    return updated ? this.enrichCourse(updated) : null;
  }

  public async updateCourseLessonMediaKey(
    courseId: string,
    lessonId: string,
    mediaAssetKey: string | null,
  ): Promise<StoredCourseRecord | null> {
    if (!isObjectIdString(courseId)) return null;
    const updated = await CourseModel.findOneAndUpdate(
      { _id: courseId, "sections.lessons.lessonId": lessonId },
      { $set: { "sections.$[].lessons.$[les].mediaAssetKey": mediaAssetKey } },
      { arrayFilters: [{ "les.lessonId": lessonId }], new: true },
    ).lean();
    return updated ? this.enrichCourse(updated) : null;
  }

  public async updateCourseStatus(input: {
    courseId: string;
    status: CourseStatus;
    moderationNotes?: string;
    moderatedBy?: string | null;
    moderatedAt?: Date | null;
    publishedAt?: Date | null;
  }): Promise<StoredCourseRecord | null> {
    if (!isObjectIdString(input.courseId)) return null;
    const setPayload: Record<string, unknown> = {
      status: input.status,
    };
    if (input.moderationNotes !== undefined) setPayload.moderationNotes = input.moderationNotes;
    if (input.moderatedBy !== undefined) setPayload.moderatedBy = input.moderatedBy;
    if (input.moderatedAt !== undefined) setPayload.moderatedAt = input.moderatedAt;
    if (input.publishedAt !== undefined) setPayload.publishedAt = input.publishedAt;

    const updated = await CourseModel.findByIdAndUpdate(
      input.courseId,
      { $set: setPayload },
      { new: true },
    ).lean();
    return updated ? this.enrichCourse(updated) : null;
  }

  public async listPublicCourses(
    query: CourseCatalogQuery,
  ): Promise<PaginatedResult<CourseSummaryDto>> {
    const filter: Record<string, unknown> = { status: "published" };

    if (query.category !== "all") {
      const cat = isObjectIdString(query.category)
        ? await CategoryModel.findById(query.category).lean()
        : await CategoryModel.findOne({ slug: query.category.toLowerCase() }).lean();
      if (!cat) {
        return {
          items: [],
          pagination: {
            page: query.page,
            limit: query.limit,
            totalItems: 0,
            totalPages: 0,
            hasNextPage: false,
            hasPreviousPage: false,
          },
        };
      }
      const childCats = await CategoryModel.find({ parentId: cat._id, isActive: true })
        .select("_id")
        .lean();
      filter.categoryId =
        childCats.length > 0 ? { $in: [cat._id, ...childCats.map((c) => c._id)] } : cat._id;
    }

    if (query.level !== "all") {
      filter.level = query.level;
    }

    if (query.language !== "all") {
      filter.language = new RegExp(
        `^${query.language.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
        "i",
      );
    }

    if (query.priceType === "free") {
      filter["pricing.isFree"] = true;
    } else if (query.priceType === "paid") {
      filter["pricing.isFree"] = false;
    }

    if (query.q.trim()) {
      const escaped = query.q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      filter.$or = [{ title: regex }, { subtitle: regex }, { tags: regex }];
    }

    const sortSpec: Record<string, 1 | -1> = ((): Record<string, 1 | -1> => {
      switch (query.sort) {
        case "popular":
          return { enrollmentCount: -1, ratingCount: -1, publishedAt: -1 };
        case "rating":
          return { ratingAverage: -1, ratingCount: -1, publishedAt: -1 };
        case "price_asc":
          return { "pricing.amount": 1, publishedAt: -1 };
        case "price_desc":
          return { "pricing.amount": -1, publishedAt: -1 };
        default:
          return { publishedAt: -1, createdAt: -1 };
      }
    })();

    const totalItems = await CourseModel.countDocuments(filter);
    const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / query.limit);
    const skip = (query.page - 1) * query.limit;

    const docs = await CourseModel.find(filter).sort(sortSpec).skip(skip).limit(query.limit).lean();
    const enriched = await Promise.all(docs.map((doc) => this.enrichCourse(doc)));

    return {
      items: enriched.map((item) => toCourseSummaryDto(item, { publicView: true })),
      pagination: {
        page: query.page,
        limit: query.limit,
        totalItems,
        totalPages,
        hasNextPage: query.page < totalPages,
        hasPreviousPage: query.page > 1 && totalPages > 0,
      },
    };
  }

  public async listTeacherCourses(teacherId: string): Promise<StoredCourseRecord[]> {
    if (!isObjectIdString(teacherId)) return [];
    const docs = await CourseModel.find({ teacherId }).sort({ updatedAt: -1 }).lean();
    return Promise.all(docs.map((doc) => this.enrichCourse(doc)));
  }

  public async listAdminCourses(
    query: AdminCoursesQuery,
  ): Promise<PaginatedResult<CourseSummaryDto>> {
    const filter: Record<string, unknown> = {};
    if (query.status !== "all") {
      filter.status = query.status;
    }
    if (query.q.trim()) {
      const escaped = query.q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      filter.$or = [{ title: regex }, { subtitle: regex }, { slug: regex }, { tags: regex }];
    }

    const totalItems = await CourseModel.countDocuments(filter);
    const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / query.limit);
    const skip = (query.page - 1) * query.limit;

    const docs = await CourseModel.find(filter)
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(query.limit)
      .lean();
    const enriched = await Promise.all(docs.map((doc) => this.enrichCourse(doc)));

    return {
      items: enriched.map((item) => toCourseSummaryDto(item, { publicView: false })),
      pagination: {
        page: query.page,
        limit: query.limit,
        totalItems,
        totalPages,
        hasNextPage: query.page < totalPages,
        hasPreviousPage: query.page > 1 && totalPages > 0,
      },
    };
  }

  public async updateCourseRatingStats(
    courseId: string,
    ratingAverage: number,
    ratingCount: number,
  ): Promise<void> {
    if (!isObjectIdString(courseId)) return;
    await CourseModel.findByIdAndUpdate(courseId, {
      $set: {
        ratingAverage,
        ratingCount,
      },
    });
  }

  public async incrementCourseEnrollmentCount(courseId: string, delta: number): Promise<void> {
    if (!isObjectIdString(courseId)) return;
    await CourseModel.updateOne({ _id: courseId }, { $inc: { enrollmentCount: delta } });
  }

  public async getCourseReviewSummary(
    courseId: string,
    ratingAverage: number,
    ratingCount: number,
  ): Promise<CourseReviewSummaryDto> {
    try {
      const db = mongoose.connection.db;
      if (!db || !isObjectIdString(courseId)) {
        return { ratingAverage, ratingCount, recentReviews: [] };
      }

      const rawReviews = await db
        .collection("reviews")
        .find({ courseId: new mongoose.Types.ObjectId(courseId), isHidden: { $ne: true } })
        .sort({ createdAt: -1 })
        .limit(5)
        .toArray();

      return {
        ratingAverage,
        ratingCount,
        recentReviews: rawReviews.map((review) => ({
          id: String(review._id),
          reviewerName: typeof review.reviewerName === "string" ? review.reviewerName : "Learner",
          rating: typeof review.rating === "number" ? review.rating : 5,
          comment: typeof review.comment === "string" ? review.comment : "",
          createdAt:
            review.createdAt instanceof Date
              ? review.createdAt.toISOString()
              : new Date().toISOString(),
        })),
      };
    } catch {
      return { ratingAverage, ratingCount, recentReviews: [] };
    }
  }

  public async createCourseReport(input: {
    courseId: string;
    reporterId: string;
    data: CreateCourseReportInput;
  }): Promise<StoredCourseReportRecord> {
    const created = await CourseReportModel.create({
      courseId: input.courseId,
      reporterId: input.reporterId,
      reason: input.data.reason,
      details: input.data.details,
      status: "open",
    });

    const [course, reporter] = await Promise.all([
      CourseModel.findById(input.courseId).select("title slug").lean(),
      UserModel.findById(input.reporterId).select("email").lean(),
    ]);

    return {
      id: created._id.toString(),
      courseId: created.courseId.toString(),
      ...(course ? { courseTitle: course.title, courseSlug: course.slug } : {}),
      reporterId: created.reporterId.toString(),
      ...(reporter ? { reporterEmail: reporter.email } : {}),
      reason: created.reason,
      details: created.details,
      status: created.status,
      resolvedBy: null,
      resolutionNotes: created.resolutionNotes,
      createdAt: created.createdAt,
      updatedAt: created.updatedAt,
    };
  }

  public async listCourseReports(
    query: AdminCourseReportsQuery,
  ): Promise<PaginatedResult<CourseReportDto>> {
    const filter = query.status === "all" ? {} : { status: query.status };
    const totalItems = await CourseReportModel.countDocuments(filter);
    const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / query.limit);
    const skip = (query.page - 1) * query.limit;

    const docs = await CourseReportModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit)
      .populate<{ courseId: { _id: mongoose.Types.ObjectId; title?: string; slug?: string } }>(
        "courseId",
        "title slug",
      )
      .populate<{ reporterId: { _id: mongoose.Types.ObjectId; email?: string } }>(
        "reporterId",
        "email",
      )
      .lean();

    const items: CourseReportDto[] = docs.map((doc) => ({
      id: doc._id.toString(),
      courseId:
        typeof doc.courseId === "object" && doc.courseId !== null
          ? doc.courseId._id.toString()
          : String(doc.courseId),
      ...(typeof doc.courseId === "object" && doc.courseId?.title
        ? { courseTitle: doc.courseId.title, courseSlug: doc.courseId.slug }
        : {}),
      reporterId:
        typeof doc.reporterId === "object" && doc.reporterId !== null
          ? doc.reporterId._id.toString()
          : String(doc.reporterId),
      ...(typeof doc.reporterId === "object" && doc.reporterId?.email
        ? { reporterEmail: doc.reporterId.email }
        : {}),
      reason: doc.reason,
      details: doc.details,
      status: doc.status,
      resolvedBy: doc.resolvedBy ? doc.resolvedBy.toString() : null,
      resolutionNotes: doc.resolutionNotes,
      createdAt: doc.createdAt.toISOString(),
      updatedAt: doc.updatedAt.toISOString(),
    }));

    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        totalItems,
        totalPages,
        hasNextPage: query.page < totalPages,
        hasPreviousPage: query.page > 1 && totalPages > 0,
      },
    };
  }

  public async resolveCourseReport(
    reportId: string,
    adminId: string,
    input: AdminResolveCourseReportInput,
  ): Promise<StoredCourseReportRecord | null> {
    if (!isObjectIdString(reportId)) return null;
    const updated = await CourseReportModel.findByIdAndUpdate(
      reportId,
      {
        $set: {
          status: input.status,
          resolvedBy: adminId,
          resolutionNotes: input.resolutionNotes,
        },
      },
      { new: true },
    ).lean();
    if (!updated) return null;

    const [course, reporter] = await Promise.all([
      CourseModel.findById(updated.courseId).select("title slug").lean(),
      UserModel.findById(updated.reporterId).select("email").lean(),
    ]);

    return {
      id: updated._id.toString(),
      courseId: updated.courseId.toString(),
      ...(course ? { courseTitle: course.title, courseSlug: course.slug } : {}),
      reporterId: updated.reporterId.toString(),
      ...(reporter ? { reporterEmail: reporter.email } : {}),
      reason: updated.reason,
      details: updated.details,
      status: updated.status,
      resolvedBy: updated.resolvedBy ? updated.resolvedBy.toString() : null,
      resolutionNotes: updated.resolutionNotes,
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
    };
  }

  public async createAuditLog(input: {
    actorId: string;
    action: string;
    targetType: string;
    targetId: string;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    await AuditLogModel.create({
      actorId: input.actorId,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      metadata: input.metadata ?? {},
    });
  }
}

export class InMemoryCourseRepository implements ICourseRepository {
  public readonly categories = new Map<string, StoredCategoryRecord>();
  public readonly courses = new Map<string, StoredCourseRecord>();
  public readonly reports = new Map<string, StoredCourseReportRecord>();
  public readonly auditLogs: Array<{
    actorId: string;
    action: string;
    targetType: string;
    targetId: string;
    metadata: Record<string, unknown>;
    createdAt: Date;
  }> = [];

  constructor(
    private readonly authRepo?: IAuthRepository,
    private readonly teacherRepo?: ITeacherRepository,
  ) {}

  private async enrich(record: StoredCourseRecord): Promise<StoredCourseRecord> {
    const category = this.categories.get(record.categoryId);
    const profile = this.teacherRepo
      ? await this.teacherRepo.findTeacherProfileByUserId(record.teacherId)
      : null;
    const user = this.authRepo ? await this.authRepo.findUserById(record.teacherId) : null;

    const publishedByTeacher = [...this.courses.values()].filter(
      (c) => c.teacherId === record.teacherId && c.status === "published",
    );
    const publishedCoursesCount = publishedByTeacher.length;
    const totalStudentsCount = publishedByTeacher.reduce(
      (sum, c) => sum + (c.enrollmentCount ?? 0),
      0,
    );

    const instructor: CourseInstructorSummaryDto | undefined = profile
      ? {
          userId: record.teacherId,
          teacherProfileId: profile.id,
          displayName: profile.displayName,
          headline: profile.headline,
          bio: profile.bio,
          qualificationsSummary: profile.qualificationsSummary,
          languages: [...profile.languages],
          expertiseAreas: [...profile.expertiseAreas],
          isVerifiedEducator: profile.isVerifiedEducator,
          publishedCoursesCount,
          totalStudentsCount,
        }
      : user
        ? {
            userId: record.teacherId,
            displayName: user.fullName,
            headline: user.headline,
            expertiseAreas: [],
            isVerifiedEducator: user.capabilities.teacher,
            publishedCoursesCount,
            totalStudentsCount,
          }
        : record.instructor;

    return {
      ...record,
      ...(category ? { categoryName: category.name, categorySlug: category.slug } : {}),
      ...(instructor ? { instructor } : {}),
      pricing: (() => {
        const discountPercent = record.pricing.isFree ? 0 : (record.pricing.discountPercent ?? 0);
        const effectiveAmount = record.pricing.isFree
          ? 0
          : Number((record.pricing.amount * (1 - discountPercent / 100)).toFixed(2));
        return {
          ...record.pricing,
          discountPercent,
          effectiveAmount,
        };
      })(),
      learningOutcomes: [...record.learningOutcomes],
      prerequisites: [...record.prerequisites],
      tags: [...record.tags],
      sections: record.sections.map((section) => ({
        ...section,
        lessons: section.lessons.map((lesson) => ({ ...lesson })),
      })),
    };
  }

  public async listCategories(activeOnly: boolean): Promise<StoredCategoryRecord[]> {
    const counts = new Map<string, number>();
    for (const c of this.courses.values()) {
      if (activeOnly ? c.status === "published" : c.status !== "archived") {
        counts.set(c.categoryId, (counts.get(c.categoryId) ?? 0) + 1);
      }
    }
    return [...this.categories.values()]
      .filter((c) => (activeOnly ? c.isActive : true))
      .sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name))
      .map((c) => ({
        ...c,
        parentName: c.parentId ? (this.categories.get(c.parentId)?.name ?? null) : null,
        courseCount: counts.get(c.id) ?? 0,
      }));
  }

  public async findCategoryById(id: string): Promise<StoredCategoryRecord | null> {
    const found = this.categories.get(id);
    return found ? { ...found } : null;
  }

  public async findCategoryBySlug(slug: string): Promise<StoredCategoryRecord | null> {
    const normalized = slug.toLowerCase();
    for (const cat of this.categories.values()) {
      if (cat.slug === normalized) return { ...cat };
    }
    return null;
  }

  public async countCoursesInCategory(id: string): Promise<{ total: number; published: number }> {
    let total = 0;
    let published = 0;
    for (const course of this.courses.values()) {
      if (course.categoryId === id) {
        total += 1;
        if (course.status === "published") published += 1;
      }
    }
    return { total, published };
  }

  public async countChildCategories(id: string): Promise<number> {
    let children = 0;
    for (const cat of this.categories.values()) {
      if (cat.parentId === id) children += 1;
    }
    return children;
  }

  public async createCategory(
    input: Omit<AdminCreateCategoryInput, "parentId"> & { slug: string; parentId?: string | null },
  ): Promise<StoredCategoryRecord> {
    const now = new Date();
    const record: StoredCategoryRecord = {
      id: new mongoose.Types.ObjectId().toString(),
      name: input.name,
      slug: input.slug,
      description: input.description,
      icon: input.icon ?? "BookOpen",
      parentId: input.parentId ?? null,
      parentName: input.parentId ? (this.categories.get(input.parentId)?.name ?? null) : null,
      courseCount: 0,
      isActive: input.isActive ?? true,
      displayOrder: input.displayOrder ?? 0,
      createdAt: now,
      updatedAt: now,
    };
    this.categories.set(record.id, record);
    return { ...record };
  }

  public async updateCategory(
    id: string,
    input: AdminUpdateCategoryInput,
  ): Promise<StoredCategoryRecord | null> {
    const existing = this.categories.get(id);
    if (!existing) return null;
    const nextParentId = Object.prototype.hasOwnProperty.call(input, "parentId")
      ? (input.parentId ?? null)
      : existing.parentId;
    const updated: StoredCategoryRecord = {
      ...existing,
      ...input,
      parentId: nextParentId,
      parentName: nextParentId ? (this.categories.get(nextParentId)?.name ?? null) : null,
      updatedAt: new Date(),
    };
    this.categories.set(id, updated);
    return { ...updated };
  }

  public async deleteCategory(
    id: string,
    reassignToId?: string,
  ): Promise<{ deletedId: string; reassignedCoursesCount: number } | null> {
    if (!this.categories.has(id)) return null;
    let reassignedCoursesCount = 0;
    if (reassignToId) {
      for (const [courseId, course] of this.courses.entries()) {
        if (course.categoryId === id) {
          this.courses.set(courseId, {
            ...course,
            categoryId: reassignToId,
            updatedAt: new Date(),
          });
          reassignedCoursesCount += 1;
        }
      }
    }
    this.categories.delete(id);
    return { deletedId: id, reassignedCoursesCount };
  }

  public async createCourse(input: {
    teacherId: string;
    teacherProfileId: string | null;
    slug: string;
    data: CreateCourseInput;
  }): Promise<StoredCourseRecord> {
    const now = new Date();
    const record: StoredCourseRecord = {
      id: new mongoose.Types.ObjectId().toString(),
      teacherId: input.teacherId,
      teacherProfileId: input.teacherProfileId,
      title: input.data.title,
      slug: input.slug,
      subtitle: input.data.subtitle,
      description: input.data.description,
      categoryId: input.data.categoryId,
      level: input.data.level,
      language: input.data.language,
      thumbnailStorageKey: null,
      promoVideoMeta: input.data.promoVideoMeta ?? null,
      certificateSettings: input.data.certificateSettings ?? {
        requireAllMandatoryLessons: true,
        requireAllQuizzesPassed: true,
        minimumQuizPassingPercent: 70,
        requireFinalAssessment: false,
        finalAssessmentLessonId: null,
      },
      pricing: { ...input.data.pricing },
      learningOutcomes: [...(input.data.learningOutcomes ?? [])],
      prerequisites: [...(input.data.prerequisites ?? [])],
      tags: [...(input.data.tags ?? [])],
      sections: [],
      totalDurationMinutes: 0,
      totalLessons: 0,
      status: "draft",
      moderationNotes: "",
      moderatedBy: null,
      moderatedAt: null,
      ratingAverage: 0,
      ratingCount: 0,
      enrollmentCount: 0,
      publishedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.courses.set(record.id, record);
    return this.enrich(record);
  }

  public async findCourseById(courseId: string): Promise<StoredCourseRecord | null> {
    const found = this.courses.get(courseId);
    return found ? this.enrich(found) : null;
  }

  public async findCourseBySlugOrId(slugOrId: string): Promise<StoredCourseRecord | null> {
    const direct = this.courses.get(slugOrId);
    if (direct) return this.enrich(direct);
    const normalized = slugOrId.toLowerCase();
    for (const course of this.courses.values()) {
      if (course.slug === normalized) return this.enrich(course);
    }
    return null;
  }

  public async findCourseByThumbnailKey(storageKey: string): Promise<StoredCourseRecord | null> {
    for (const course of this.courses.values()) {
      if (course.thumbnailStorageKey === storageKey) return this.enrich(course);
    }
    return null;
  }

  public async updateCourseMetadata(
    courseId: string,
    updates: UpdateCourseInput & { thumbnailStorageKey?: string | null },
  ): Promise<StoredCourseRecord | null> {
    const existing = this.courses.get(courseId);
    if (!existing) return null;
    const updated: StoredCourseRecord = {
      ...existing,
      ...updates,
      updatedAt: new Date(),
    };
    this.courses.set(courseId, updated);
    return this.enrich(updated);
  }

  public async updateCourseCurriculum(
    courseId: string,
    sections: EmbeddedCourseSection[],
    totalDurationMinutes: number,
    totalLessons: number,
  ): Promise<StoredCourseRecord | null> {
    const existing = this.courses.get(courseId);
    if (!existing) return null;
    existing.sections = sections;
    existing.totalDurationMinutes = totalDurationMinutes;
    existing.totalLessons = totalLessons;
    existing.updatedAt = new Date();
    return this.enrich(existing);
  }

  public async updateCourseLessonMediaKey(
    courseId: string,
    lessonId: string,
    mediaAssetKey: string | null,
  ): Promise<StoredCourseRecord | null> {
    const existing = this.courses.get(courseId);
    if (!existing) return null;
    for (const section of existing.sections) {
      const lesson = section.lessons.find((l) => l.lessonId === lessonId);
      if (lesson) {
        lesson.mediaAssetKey = mediaAssetKey;
        existing.updatedAt = new Date();
        return this.enrich(existing);
      }
    }
    return null;
  }

  public async updateCourseStatus(input: {
    courseId: string;
    status: CourseStatus;
    moderationNotes?: string;
    moderatedBy?: string | null;
    moderatedAt?: Date | null;
    publishedAt?: Date | null;
  }): Promise<StoredCourseRecord | null> {
    const existing = this.courses.get(input.courseId);
    if (!existing) return null;
    existing.status = input.status;
    if (input.moderationNotes !== undefined) existing.moderationNotes = input.moderationNotes;
    if (input.moderatedBy !== undefined) existing.moderatedBy = input.moderatedBy;
    if (input.moderatedAt !== undefined) existing.moderatedAt = input.moderatedAt;
    if (input.publishedAt !== undefined) existing.publishedAt = input.publishedAt;
    existing.updatedAt = new Date();
    return this.enrich(existing);
  }

  public async listPublicCourses(
    query: CourseCatalogQuery,
  ): Promise<PaginatedResult<CourseSummaryDto>> {
    const all = await Promise.all([...this.courses.values()].map((c) => this.enrich(c)));
    const q = query.q.trim().toLowerCase();

    const filtered = all
      .filter((course) => {
        if (course.status !== "published") return false;
        if (query.category !== "all") {
          const catParam = query.category.toLowerCase();
          const directMatch =
            course.categorySlug === catParam || course.categoryId === query.category;
          const courseCat = this.categories.get(course.categoryId);
          const parentCat = courseCat?.parentId ? this.categories.get(courseCat.parentId) : null;
          const parentMatch =
            parentCat && (parentCat.slug === catParam || parentCat.id === query.category);
          if (!directMatch && !parentMatch) {
            return false;
          }
        }
        if (query.level !== "all" && course.level !== query.level) return false;
        if (
          query.language !== "all" &&
          course.language.toLowerCase() !== query.language.toLowerCase()
        ) {
          return false;
        }
        if (query.priceType === "free" && !course.pricing.isFree) return false;
        if (query.priceType === "paid" && course.pricing.isFree) return false;
        if (!q) return true;
        const haystack = [course.title, course.subtitle, ...course.tags].join(" ").toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => {
        switch (query.sort) {
          case "popular":
            return b.enrollmentCount - a.enrollmentCount || b.ratingCount - a.ratingCount;
          case "rating":
            return b.ratingAverage - a.ratingAverage || b.ratingCount - a.ratingCount;
          case "price_asc":
            return a.pricing.amount - b.pricing.amount;
          case "price_desc":
            return b.pricing.amount - a.pricing.amount;
          default:
            return (
              (b.publishedAt?.getTime() ?? b.createdAt.getTime()) -
              (a.publishedAt?.getTime() ?? a.createdAt.getTime())
            );
        }
      });

    const totalItems = filtered.length;
    const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / query.limit);
    const start = (query.page - 1) * query.limit;
    const items = filtered
      .slice(start, start + query.limit)
      .map((item) => toCourseSummaryDto(item, { publicView: true }));

    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        totalItems,
        totalPages,
        hasNextPage: query.page < totalPages,
        hasPreviousPage: query.page > 1 && totalPages > 0,
      },
    };
  }

  public async listTeacherCourses(teacherId: string): Promise<StoredCourseRecord[]> {
    const owned = [...this.courses.values()]
      .filter((c) => c.teacherId === teacherId)
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
    return Promise.all(owned.map((c) => this.enrich(c)));
  }

  public async listAdminCourses(
    query: AdminCoursesQuery,
  ): Promise<PaginatedResult<CourseSummaryDto>> {
    const all = await Promise.all([...this.courses.values()].map((c) => this.enrich(c)));
    const q = query.q.trim().toLowerCase();

    const filtered = all
      .filter((course) => {
        if (query.status !== "all" && course.status !== query.status) return false;
        if (!q) return true;
        const haystack = [course.title, course.subtitle, course.slug, ...course.tags]
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

    const totalItems = filtered.length;
    const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / query.limit);
    const start = (query.page - 1) * query.limit;
    const items = filtered
      .slice(start, start + query.limit)
      .map((item) => toCourseSummaryDto(item, { publicView: false }));

    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        totalItems,
        totalPages,
        hasNextPage: query.page < totalPages,
        hasPreviousPage: query.page > 1 && totalPages > 0,
      },
    };
  }

  public async updateCourseRatingStats(
    courseId: string,
    ratingAverage: number,
    ratingCount: number,
  ): Promise<void> {
    const existing = this.courses.get(courseId);
    if (!existing) return;
    existing.ratingAverage = ratingAverage;
    existing.ratingCount = ratingCount;
    existing.updatedAt = new Date();
  }

  public async incrementCourseEnrollmentCount(courseId: string, delta: number): Promise<void> {
    const existing = this.courses.get(courseId);
    if (!existing) return;
    existing.enrollmentCount = Math.max(0, existing.enrollmentCount + delta);
    existing.updatedAt = new Date();
  }

  public async getCourseReviewSummary(
    _courseId: string,
    ratingAverage: number,
    ratingCount: number,
  ): Promise<CourseReviewSummaryDto> {
    return {
      ratingAverage,
      ratingCount,
      recentReviews: [],
    };
  }

  public async createCourseReport(input: {
    courseId: string;
    reporterId: string;
    data: CreateCourseReportInput;
  }): Promise<StoredCourseReportRecord> {
    const now = new Date();
    const course = this.courses.get(input.courseId);
    const user = this.authRepo ? await this.authRepo.findUserById(input.reporterId) : null;
    const record: StoredCourseReportRecord = {
      id: crypto.randomUUID(),
      courseId: input.courseId,
      ...(course ? { courseTitle: course.title, courseSlug: course.slug } : {}),
      reporterId: input.reporterId,
      ...(user ? { reporterEmail: user.email } : {}),
      reason: input.data.reason,
      details: input.data.details,
      status: "open",
      resolvedBy: null,
      resolutionNotes: "",
      createdAt: now,
      updatedAt: now,
    };
    this.reports.set(record.id, record);
    return { ...record };
  }

  public async listCourseReports(
    query: AdminCourseReportsQuery,
  ): Promise<PaginatedResult<CourseReportDto>> {
    const filtered = [...this.reports.values()]
      .filter((r) => (query.status === "all" ? true : r.status === query.status))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const totalItems = filtered.length;
    const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / query.limit);
    const start = (query.page - 1) * query.limit;
    const items = filtered.slice(start, start + query.limit).map(toCourseReportDto);

    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        totalItems,
        totalPages,
        hasNextPage: query.page < totalPages,
        hasPreviousPage: query.page > 1 && totalPages > 0,
      },
    };
  }

  public async resolveCourseReport(
    reportId: string,
    adminId: string,
    input: AdminResolveCourseReportInput,
  ): Promise<StoredCourseReportRecord | null> {
    const existing = this.reports.get(reportId);
    if (!existing) return null;
    existing.status = input.status;
    existing.resolvedBy = adminId;
    existing.resolutionNotes = input.resolutionNotes;
    existing.updatedAt = new Date();
    return { ...existing };
  }

  public async createAuditLog(input: {
    actorId: string;
    action: string;
    targetType: string;
    targetId: string;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    this.auditLogs.push({
      actorId: input.actorId,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      metadata: input.metadata ?? {},
      createdAt: new Date(),
    });
  }
}

export type { AdminCourseModerationInput };
