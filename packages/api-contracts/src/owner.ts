import type {
  ApiResponse,
  ContactSubmissionDto,
  OwnerAuditLogDto,
  OwnerCertificateSummaryDto,
  OwnerOverviewDto,
  OwnerUserDetailDto,
  OwnerUserSummaryDto,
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

export const OWNER_ENDPOINTS = {
  overview: `${API_V1_PREFIX}/owner/overview`,
  courses: `${API_V1_PREFIX}/owner/courses`,
  users: `${API_V1_PREFIX}/owner/users`,
  certificates: `${API_V1_PREFIX}/owner/certificates`,
  cms: `${API_V1_PREFIX}/owner/cms`,
  settings: `${API_V1_PREFIX}/owner/settings`,
  auditLogs: `${API_V1_PREFIX}/owner/audit-logs`,
  notifications: `${API_V1_PREFIX}/owner/notifications`,
  contactSubmissions: `${API_V1_PREFIX}/owner/contact-submissions`,
  institutionalInquiries: `${API_V1_PREFIX}/owner/institutional-inquiries`,
} as const;

export type PublicPlatformConfigApiResponse = ApiResponse<PublicPlatformConfigDto>;
export type OwnerOverviewApiResponse = ApiResponse<{ overview: OwnerOverviewDto }>;
export type OwnerUsersApiResponse = ApiResponse<PaginatedResult<OwnerUserSummaryDto>>;
export type OwnerUserDetailApiResponse = ApiResponse<OwnerUserDetailDto>;
export type OwnerCertificatesApiResponse = ApiResponse<{
  certificates: OwnerCertificateSummaryDto[];
}>;
export type OwnerCmsApiResponse = ApiResponse<{ cms: PlatformCmsStateDto }>;
export type OwnerSettingsApiResponse = ApiResponse<{ settings: PlatformSettingsDto }>;
export type OwnerAuditLogsApiResponse = ApiResponse<PaginatedResult<OwnerAuditLogDto>>;
export type ContactSubmissionApiResponse = ApiResponse<{ submission: ContactSubmissionDto }>;
