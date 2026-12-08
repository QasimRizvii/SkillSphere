export type CourseStatus =
  "draft" | "pending_review" | "published" | "rejected" | "suspended" | "archived";

export type CourseLevel = "beginner" | "intermediate" | "advanced" | "all_levels";

export type LessonType = "video" | "article" | "quiz" | "resource" | "assignment" | "live";

export type CourseCurrency = "INR" | "USD";

export type CourseModerationAction =
  "publish" | "reject" | "suspend" | "restore" | "unpublish" | "archive";

export type CourseReportReason =
  "inaccurate_content" | "copyright" | "spam_or_scam" | "inappropriate" | "broken_media" | "other";

export type CourseReportStatus = "open" | "resolved" | "dismissed";

export interface CoursePricingDto {
  isFree: boolean;
  amount: number;
  discountPercent?: number;
  effectiveAmount?: number;
  currency: CourseCurrency;
}

export interface CategoryDto {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  parentId?: string | null;
  parentName?: string | null;
  courseCount?: number;
  isActive: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface CourseCertificateSettingsDto {
  requireAllMandatoryLessons: boolean;
  requireAllQuizzesPassed: boolean;
  minimumQuizPassingPercent: number;
  requireFinalAssessment: boolean;
  finalAssessmentLessonId: string | null;
}

export interface CourseLessonDto {
  lessonId: string;
  title: string;
  description: string;
  type: LessonType;
  durationMinutes: number;
  isFreePreview: boolean;
  isMandatory?: boolean;
  mediaAssetKey?: string | null;
  captionsVtt?: string | null;
  order: number;
}

export interface CourseSectionDto {
  sectionId: string;
  title: string;
  description: string;
  order: number;
  lessons: CourseLessonDto[];
}

export interface CourseInstructorSummaryDto {
  userId: string;
  teacherProfileId?: string;
  displayName: string;
  headline: string;
  bio?: string;
  qualificationsSummary?: string;
  languages?: string[];
  expertiseAreas: string[];
  isVerifiedEducator: boolean;
  publishedCoursesCount?: number;
  totalStudentsCount?: number;
}

export interface CoursePromoVideoMetaDto {
  durationSeconds?: number;
  aspectRatio?: string;
  notes?: string;
}

export interface CourseReviewItemDto {
  id: string;
  reviewerName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface CourseReviewSummaryDto {
  ratingAverage: number;
  ratingCount: number;
  recentReviews: CourseReviewItemDto[];
}

export interface CourseSummaryDto {
  id: string;
  teacherId: string;
  teacherProfileId: string | null;
  instructor?: CourseInstructorSummaryDto;
  title: string;
  slug: string;
  subtitle: string;
  categoryId: string;
  categoryName?: string;
  categorySlug?: string;
  level: CourseLevel;
  language: string;
  thumbnailUrl: string | null;
  pricing: CoursePricingDto;
  tags: string[];
  totalDurationMinutes: number;
  totalLessons: number;
  status: CourseStatus;
  ratingAverage: number;
  ratingCount: number;
  enrollmentCount: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CourseDetailDto extends CourseSummaryDto {
  description: string;
  promoVideoMeta: CoursePromoVideoMetaDto | null;
  certificateSettings?: CourseCertificateSettingsDto;
  learningOutcomes: string[];
  prerequisites: string[];
  sections: CourseSectionDto[];
  moderationNotes?: string;
  moderatedBy?: string | null;
  moderatedAt?: string | null;
  reviewSummary: CourseReviewSummaryDto;
}

export interface CourseModerationActionDto {
  action: CourseModerationAction;
  notes?: string;
}

export interface CourseReportDto {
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
  createdAt: string;
  updatedAt: string;
}
