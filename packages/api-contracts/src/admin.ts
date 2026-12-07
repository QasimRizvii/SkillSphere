import type {
  AdminAiOverviewDto,
  AdminAuditLogDto,
  AdminBroadcastNotificationSummaryDto,
  AdminCertificateSummaryDto,
  AdminOverviewDto,
  AdminSystemHealthDto,
  AdminTeacherDirectoryItemDto,
  AdminUserDetailDto,
  AdminUserSummaryDto,
  ApiResponse,
  ContactSubmissionDto,
  CouponDto,
  FeatureFlagDto,
  MarketingCampaignDto,
  PaginatedResult,
  PlatformCmsStateDto,
  PlatformSettingsDto,
  PublicPlatformConfigDto,
} from "@skillsphere/shared-types";
import { API_V1_PREFIX } from "./health.js";

export const PLATFORM_ENDPOINTS = {
  config: `${API_V1_PREFIX}/platform/config`,
  contact: `${API_V1_PREFIX}/contact`,
} as const;

export const ADMIN_ENDPOINTS = {
  overview: `${API_V1_PREFIX}/admin/overview`,
  courses: `${API_V1_PREFIX}/admin/courses`,
  courseDiscount: (courseId: string) => `${API_V1_PREFIX}/admin/courses/${courseId}/discount`,
  courseAction: (courseId: string, action: "publish" | "unpublish" | "archive" | "delete") =>
    action === "delete"
      ? `${API_V1_PREFIX}/admin/courses/${courseId}`
      : `${API_V1_PREFIX}/admin/courses/${courseId}/${action}`,
  users: `${API_V1_PREFIX}/admin/users`,
  userDetail: (userId: string) => `${API_V1_PREFIX}/admin/users/${userId}`,
  userStatus: (userId: string) => `${API_V1_PREFIX}/admin/users/${userId}/status`,
  userRole: (userId: string) => `${API_V1_PREFIX}/admin/users/${userId}/role`,
  userAiQuota: (userId: string) => `${API_V1_PREFIX}/admin/users/${userId}/ai-quota`,
  userRevokeSessions: (userId: string) => `${API_V1_PREFIX}/admin/users/${userId}/sessions/revoke`,
  userDelete: (userId: string) => `${API_V1_PREFIX}/admin/users/${userId}`,
  userEnrollmentStatus: (userId: string, enrollmentId: string) =>
    `${API_V1_PREFIX}/admin/users/${userId}/enrollments/${enrollmentId}/status`,
  adminsCreate: `${API_V1_PREFIX}/admin/admins`,
  teachers: `${API_V1_PREFIX}/admin/teachers`,
  teacherCommission: (profileId: string) =>
    `${API_V1_PREFIX}/admin/teachers/${profileId}/commission`,
  certificates: `${API_V1_PREFIX}/admin/certificates`,
  certificateStatus: (certId: string) => `${API_V1_PREFIX}/admin/certificates/${certId}/status`,
  featureFlags: `${API_V1_PREFIX}/admin/feature-flags`,
  featureFlagUpdate: (key: string) => `${API_V1_PREFIX}/admin/feature-flags/${key}`,
  aiOverview: `${API_V1_PREFIX}/admin/ai/overview`,
  coupons: `${API_V1_PREFIX}/admin/coupons`,
  couponDetail: (couponId: string) => `${API_V1_PREFIX}/admin/coupons/${couponId}`,
  marketingCampaigns: `${API_V1_PREFIX}/admin/marketing/campaigns`,
  marketingCampaignDetail: (campaignId: string) =>
    `${API_V1_PREFIX}/admin/marketing/campaigns/${campaignId}`,
  cms: `${API_V1_PREFIX}/admin/cms`,
  cmsPublish: `${API_V1_PREFIX}/admin/cms/publish`,
  settings: `${API_V1_PREFIX}/admin/settings`,
  auditLogs: `${API_V1_PREFIX}/admin/audit-logs`,
  notifications: `${API_V1_PREFIX}/admin/notifications`,
  contactSubmissions: `${API_V1_PREFIX}/admin/contact-submissions`,
  contactSubmissionUpdate: (submissionId: string) =>
    `${API_V1_PREFIX}/admin/contact-submissions/${submissionId}`,
  institutionalInquiries: `${API_V1_PREFIX}/admin/institutional-inquiries`,
  institutionalInquiryUpdate: (inquiryId: string) =>
    `${API_V1_PREFIX}/admin/institutional-inquiries/${inquiryId}`,
  systemHealth: `${API_V1_PREFIX}/admin/system/health`,
} as const;

export type PublicPlatformConfigApiResponse = ApiResponse<PublicPlatformConfigDto>;
export type AdminOverviewApiResponse = ApiResponse<{ overview: AdminOverviewDto }>;
export type AdminUsersApiResponse = ApiResponse<PaginatedResult<AdminUserSummaryDto>>;
export type AdminUserDetailApiResponse = ApiResponse<AdminUserDetailDto>;
export type AdminTeachersApiResponse = ApiResponse<{ teachers: AdminTeacherDirectoryItemDto[] }>;
export type AdminCertificatesApiResponse = ApiResponse<{
  certificates: AdminCertificateSummaryDto[];
}>;
export type AdminFeatureFlagsApiResponse = ApiResponse<{ flags: FeatureFlagDto[] }>;
export type AdminFeatureFlagApiResponse = ApiResponse<{ flag: FeatureFlagDto }>;
export type AdminAiOverviewApiResponse = ApiResponse<{ aiOverview: AdminAiOverviewDto }>;
export type AdminCouponsApiResponse = ApiResponse<{ coupons: CouponDto[] }>;
export type AdminCouponApiResponse = ApiResponse<{ coupon: CouponDto }>;
export type AdminMarketingCampaignsApiResponse = ApiResponse<{
  campaigns: MarketingCampaignDto[];
}>;
export type AdminMarketingCampaignApiResponse = ApiResponse<{
  campaign: MarketingCampaignDto;
}>;
export type AdminCmsApiResponse = ApiResponse<{ cms: PlatformCmsStateDto }>;
export type AdminSettingsApiResponse = ApiResponse<{ settings: PlatformSettingsDto }>;
export type AdminAuditLogsApiResponse = ApiResponse<PaginatedResult<AdminAuditLogDto>>;
export type AdminBroadcastsApiResponse = ApiResponse<{
  notifications: AdminBroadcastNotificationSummaryDto[];
}>;
export type AdminSystemHealthApiResponse = ApiResponse<{ system: AdminSystemHealthDto }>;
export type ContactSubmissionApiResponse = ApiResponse<{ submission: ContactSubmissionDto }>;
