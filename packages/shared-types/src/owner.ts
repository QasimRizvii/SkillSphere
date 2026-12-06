import type { AiPlanTier } from "./ai.js";
import type {
  AccountStatus,
  AdminRole,
  AuthSessionDto,
  TeacherCapabilityStatus,
  UserCapabilities,
} from "./auth.js";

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
  maintenanceMode: boolean;
  maintenanceMessage: string;
  allowRegistration: boolean;
  allowTeacherApplications: boolean;
  freeDailyAiLimit: number;
  proDailyAiLimit: number;
  updatedAt: string;
}

export interface PublicPlatformConfigDto {
  settings: PlatformSettingsDto;
  cms: PlatformCmsContentDto;
}

export interface OwnerAuditLogDto {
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

export interface OwnerUserSummaryDto {
  id: string;
  fullName: string;
  email: string;
  capabilities: UserCapabilities;
  teacherStatus: TeacherCapabilityStatus;
  adminRole: AdminRole;
  subscriptionTier: AiPlanTier;
  status: AccountStatus;
  isEmailVerified: boolean;
  mfaEnabled: boolean;
  enrollmentsCount: number;
  completedCoursesCount: number;
  certificatesCount: number;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface OwnerUserDetailDto {
  user: OwnerUserSummaryDto;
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
  recentAuditActivity: OwnerAuditLogDto[];
}

export interface OwnerCertificateSummaryDto {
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

export interface OwnerOverviewDto {
  users: {
    total: number;
    students: number;
    teachers: number;
    pendingTeacherApps: number;
    suspended: number;
    admins: number;
    owners: number;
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
    liveSucceededRevenueByCurrency?: Record<string, number>;
    pendingRevenueByCurrency: Record<string, number>;
    refundedRevenueByCurrency: Record<string, number>;
    sandboxPaymentsCount: number;
  };
  ai: {
    totalEvents: number;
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
  security: {
    failedLogins24h: number;
    unauthorizedAttempts24h: number;
    recentAuditLogs: OwnerAuditLogDto[];
  };
}

export type NotificationBroadcastTarget = "all" | "students" | "teachers" | "user";

export interface OwnerBroadcastNotificationSummaryDto {
  id: string;
  title: string;
  body: string;
  target: NotificationBroadcastTarget;
  recipientsCount: number;
  link: string;
  createdByEmail: string | null;
  createdAt: string;
}
