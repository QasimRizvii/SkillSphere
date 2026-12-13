import type { AiPlanTier } from "./ai.js";
import type {
  AccountStatus,
  AdminPermission,
  AdminRole,
  AuthSessionDto,
  SupportedUiLanguage,
  TeacherCapabilityStatus,
  ThemePreference,
  UserCapabilities,
} from "./auth.js";
import type { CourseCurrency } from "./course.js";

export type ContactSubmissionCategory = "learner" | "teacher" | "institution" | "general";
export type ContactSubmissionStatus = "open" | "in_progress" | "resolved";

export interface ContactSubmissionDto {
  id: string;
  fullName: string;
  email: string;
  category: ContactSubmissionCategory;
  subject: string;
  message: string;
  status: ContactSubmissionStatus;
  resolutionNotes: string;
  resolvedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PlatformCmsFaqItemDto {
  question: string;
  answer: string;
}

export interface PlatformCmsNavLinkDto {
  label: string;
  to: string;
}

export interface PlatformStaticPagesDto {
  privacyPolicy: string;
  termsOfService: string;
  refundPolicy: string;
}

export interface PlatformCmsContentDto {
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroPrimaryCtaLabel: string;
  heroSecondaryCtaLabel: string;
  noticeBannerEnabled: boolean;
  noticeBannerText: string;
  pricingNote: string;
  footerTagline: string;
  faqItems: PlatformCmsFaqItemDto[];
  aboutHeading?: string;
  aboutMission?: string;
  aboutHighlights?: string[];
  contactHeading?: string;
  contactIntro?: string;
  supportHours?: string;
  navbarLinks?: PlatformCmsNavLinkDto[];
  footerLinks?: PlatformCmsNavLinkDto[];
  seoTitle?: string;
  seoDescription?: string;
  seoOgImageUrl?: string | null;
  staticPages?: PlatformStaticPagesDto;
}

export interface PlatformCmsStateDto {
  draft: PlatformCmsContentDto;
  published: PlatformCmsContentDto;
  publishedAt: string | null;
  updatedAt: string;
}

export interface PlatformSettingsDto {
  siteName: string;
  tagline: string;
  supportEmail: string;
  supportPhone?: string;
  supportAddress?: string;
  copyrightEntity?: string;
  logoUrl?: string | null;
  faviconUrl?: string | null;
  defaultTheme?: ThemePreference;
  accentColor?: string;
  defaultCurrency?: CourseCurrency;
  defaultTimezone?: string;
  supportedLanguages?: SupportedUiLanguage[];
  maintenanceMode: boolean;
  maintenanceMessage: string;
  allowRegistration: boolean;
  allowTeacherApplications: boolean;
  freeDailyAiLimit: number;
  proDailyAiLimit: number;
  emailConfigured?: boolean;
  emailProviderSummary?: string;
  updatedAt: string;
}

export interface FeatureFlagSettingDto {
  key: FeatureFlagKey;
  enabled: boolean;
  rolloutPercent: number;
  allowedRoles: Array<"all" | "student" | "teacher" | "admin">;
  scheduledStartAt: string | null;
  scheduledEndAt: string | null;
}

export interface PublicPlatformStatsDto {
  totalStudents: number;
  totalPublishedCourses: number;
  totalInstructors: number;
  totalReviews: number;
  satisfactionPercent: number | null;
}

export interface PublicPlatformConfigDto {
  settings: PlatformSettingsDto;
  cms: PlatformCmsContentDto;
  featureFlags?: FeatureFlagSettingDto[];
  stats?: PublicPlatformStatsDto;
}

export interface AdminAuditLogDto {
  id: string;
  actorId: string | null;
  actorEmail: string | null;
  actorRole: string | null;
  action: string;
  targetType: string;
  targetId: string;
  status: "success" | "denied" | "failure";
  ipAddress: string | null;
  userAgent: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface AdminUserSummaryDto {
  id: string;
  fullName: string;
  email: string;
  capabilities: UserCapabilities;
  teacherStatus: TeacherCapabilityStatus;
  adminRole: AdminRole;
  adminPermissions: AdminPermission[];
  subscriptionTier: AiPlanTier;
  customDailyAiLimit: number | null;
  status: AccountStatus;
  isEmailVerified: boolean;
  mfaEnabled: boolean;
  enrollmentsCount: number;
  completedCoursesCount: number;
  certificatesCount: number;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AdminUserDetailDto {
  user: AdminUserSummaryDto;
  enrollments: Array<{
    id: string;
    courseId: string;
    courseTitle: string;
    courseSlug: string | null;
    progressPercent: number;
    completedLessonsCount: number;
    totalLessonsSnapshot: number;
    status: "active" | "completed" | "revoked";
    enrolledAt: string;
    completedAt: string | null;
    certificateNumber: string | null;
  }>;
  certificates: Array<{
    id: string;
    certificateNumber: string;
    courseId: string;
    courseTitleSnapshot: string;
    isValid: boolean;
    revokedAt: string | null;
    revocationReason: string | null;
    issuedAt: string;
  }>;
  sessions?: AuthSessionDto[];
  recentAuditActivity: AdminAuditLogDto[];
}

export interface AdminCertificateSummaryDto {
  id: string;
  certificateNumber: string;
  userId: string;
  learnerNameSnapshot: string;
  courseId: string;
  courseTitleSnapshot: string;
  instructorNameSnapshot: string;
  isValid: boolean;
  revokedAt: string | null;
  revocationReason: string | null;
  issuedAt: string;
}

export interface AdminTeacherDirectoryItemDto {
  profileId: string;
  userId: string;
  displayName: string;
  email: string;
  headline: string;
  status: AccountStatus;
  isVerifiedEducator: boolean;
  expertiseAreas: string[];
  coursesCount: number;
  publishedCoursesCount: number;
  totalEnrollments: number;
  grossRevenueInr: number;
  grossRevenueUsd: number;
  customCommissionPercent: number | null;
  effectiveCommissionPercent: number;
  totalPaidOutInr: number;
  approvedAt: string;
  updatedAt: string;
}

export type FeatureFlagKey =
  | "ai_hub"
  | "live_classes"
  | "discussions"
  | "direct_messages"
  | "teacher_applications"
  | "paid_checkout"
  | "pro_subscriptions"
  | "certificates"
  | "coupons_marketing"
  | "multi_language";

export interface FeatureFlagDto {
  id: string;
  key: FeatureFlagKey;
  name: string;
  description: string;
  enabled: boolean;
  rolloutPercent: number;
  allowedRoles: Array<"all" | "student" | "teacher" | "admin">;
  scheduledStartAt: string | null;
  scheduledEndAt: string | null;
  settings: Record<string, string | number | boolean>;
  updatedByEmail: string | null;
  updatedAt: string;
}

export interface AdminAiOverviewDto {
  providerConfigured: boolean;
  providerName: string;
  modelName: string;
  healthStatus: "healthy" | "fallback";
  totalEvents30d: number;
  eventsToday: number;
  activeUsers30d: number;
  estimatedCostUsd30d: number;
  freeDailyAiLimit: number;
  proDailyAiLimit: number;
  featureBreakdown: Array<{
    feature: string;
    events: number;
    estimatedCostUsd: number;
  }>;
  dailySeries: Array<{
    date: string;
    events: number;
    estimatedCostUsd: number;
  }>;
  topUsers: Array<{
    userId: string;
    fullName: string;
    email: string;
    subscriptionTier: AiPlanTier;
    events30d: number;
    customDailyAiLimit: number | null;
  }>;
}

export type CouponDiscountType = "percent" | "fixed";

export interface CouponDto {
  id: string;
  code: string;
  description: string;
  discountType: CouponDiscountType;
  discountValue: number;
  currency: "INR" | "USD" | "ALL";
  applicableTo: "all" | "course" | "subscription";
  minOrderAmount: number;
  maxUses: number | null;
  usedCount: number;
  isActive: boolean;
  expiresAt: string | null;
  createdByEmail: string | null;
  createdAt: string;
  updatedAt: string;
}

export type MarketingCampaignStatus = "draft" | "active" | "paused" | "ended";
export type MarketingCampaignChannel = "banner" | "homepage" | "email" | "in_app";

export interface MarketingCampaignDto {
  id: string;
  name: string;
  channel: MarketingCampaignChannel;
  status: MarketingCampaignStatus;
  headline: string;
  body: string;
  ctaLabel: string;
  ctaLink: string;
  couponCode: string | null;
  emailSubject: string;
  targetAudience: "all" | "students" | "teachers";
  impressionsCount: number;
  clicksCount: number;
  conversionsCount: number;
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminSystemHealthDto {
  status: "healthy" | "degraded";
  checkedAt: string;
  uptimeSeconds: number;
  nodeVersion: string;
  environment: string;
  releaseVersion: string;
  maintenanceMode: boolean;
  database: {
    status: "connected" | "disconnected";
    name: string;
    collectionsCount: number;
    documentsCount: number;
    dataSizeBytes: number;
    storageSizeBytes: number;
    latencyMs: number;
  };
  storage: {
    basePath: string;
    totalFiles: number;
    totalBytes: number;
  };
  ai: {
    provider: string;
    model: string;
    configured: boolean;
    status: "healthy" | "fallback";
  };
  email: {
    configured: boolean;
    mode: string;
  };
  backup: {
    recommendedSchedule: string;
    lastVerifiedNote: string;
    collectionSummary: Array<{ name: string; count: number }>;
  };
}

export interface AdminOverviewChartSeriesDto {
  rangeDays: number;
  registrationsByDay: Array<{ date: string; count: number }>;
  enrollmentsByDay: Array<{ date: string; count: number }>;
  revenueByDay: Array<{ date: string; amountInr: number; amountUsd: number }>;
  aiEventsByDay: Array<{ date: string; count: number }>;
}

export interface AdminOverviewDto {
  users: {
    total: number;
    students: number;
    teachers: number;
    pendingTeacherApps: number;
    suspended: number;
    admins: number;
    superAdmins: number;
    activeAccounts?: number;
    activeLast30Days?: number;
  };
  courses: {
    total: number;
    published: number;
    draft: number;
    pendingReview: number;
    archived: number;
  };
  learning: {
    totalEnrollments: number;
    activeLearners: number;
    completedEnrollments: number;
    averageCompletionPercent: number;
    totalCertificates: number;
    validCertificates: number;
    revokedCertificates: number;
  };
  billing: {
    proSubscriptions: number;
    freeSubscriptions: number;
    succeededRevenueByCurrency: Record<string, number>;
    monthlyRevenueByCurrency: Record<string, number>;
    liveSucceededRevenueByCurrency?: Record<string, number>;
    pendingRevenueByCurrency: Record<string, number>;
    refundedRevenueByCurrency: Record<string, number>;
    sandboxPaymentsCount: number;
  };
  ai: {
    totalEvents: number;
    eventsToday?: number;
    activeUsers: number;
    estimatedCostUsd: number;
  };
  support: {
    openContactSubmissions: number;
    newInstitutionalInquiries: number;
  };
  activity?: {
    recentRegistrations: Array<{
      id: string;
      fullName: string;
      email: string;
      roleLabel: string;
      createdAt: string;
    }>;
    recentEnrollments: Array<{
      id: string;
      userName: string;
      userEmail: string;
      courseTitle: string;
      status: "active" | "completed" | "revoked";
      enrolledAt: string;
    }>;
  };
  charts?: AdminOverviewChartSeriesDto;
  security: {
    failedLogins24h: number;
    unauthorizedAttempts24h: number;
    activeSessionsCount?: number;
    mfaAdminsCount?: number;
    recentAuditLogs: AdminAuditLogDto[];
  };
}

export type NotificationBroadcastTarget = "all" | "students" | "teachers" | "user";

export interface AdminBroadcastNotificationSummaryDto {
  id: string;
  title: string;
  body: string;
  target: NotificationBroadcastTarget;
  recipientsCount: number;
  link: string;
  createdByEmail: string | null;
  createdAt: string;
}
