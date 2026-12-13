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
  AssignmentDto,
  CertificateVerificationDto,
  ContactSubmissionDto,
  CouponDto,
  CourseDetailDto,
  CourseSummaryDto,
  FeatureFlagDto,
  FeatureFlagKey,
  InstitutionalInquiryDto,
  MarketingCampaignDto,
  PaginatedResult,
  PlatformCmsStateDto,
  PlatformSettingsDto,
  PublicPlatformConfigDto,
  TeacherAssessmentDto,
} from "@skillsphere/shared-types";
import type {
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
  UpdateCourseInput,
  UpdateFeatureFlagInput,
  UpdateInstitutionalInquiryInput,
  UpdateMarketingCampaignInput,
  UpdatePlatformCmsInput,
  UpdatePlatformSettingsInput,
  UpdateUserEnrollmentStatusInput,
  UpdateUserRoleInput,
  UpdateUserStatusInput,
  UpsertAssessmentInput,
  UpsertAssignmentInput,
} from "@skillsphere/validation";
import { apiClient } from "@/services/apiClient";

export async function getPublicPlatformConfig(): Promise<PublicPlatformConfigDto> {
  const res = await apiClient.get<ApiResponse<PublicPlatformConfigDto>>("/platform/config");
  if (!res.data.data) throw new Error("Platform config payload empty");
  return res.data.data;
}

export async function submitContactForm(
  input: CreateContactSubmissionInput,
): Promise<ContactSubmissionDto> {
  const res = await apiClient.post<ApiResponse<{ submission: ContactSubmissionDto }>>(
    "/contact",
    input,
  );
  if (!res.data.data?.submission) throw new Error("Contact submission failed");
  return res.data.data.submission;
}

export async function getAdminOverview(rangeDays = 30): Promise<AdminOverviewDto> {
  const res = await apiClient.get<ApiResponse<{ overview: AdminOverviewDto }>>(
    `/admin/overview?rangeDays=${rangeDays}`,
  );
  if (!res.data.data?.overview) throw new Error("Admin overview missing");
  return res.data.data.overview;
}

export async function listAdminStudioCourses(
  query: Partial<AdminCoursesQuery> = {},
): Promise<PaginatedResult<CourseSummaryDto>> {
  const params = new URLSearchParams();
  if (query.status) params.set("status", query.status);
  if (query.q) params.set("q", query.q);
  if (query.page) params.set("page", String(query.page));
  if (query.limit) params.set("limit", String(query.limit));
  const res = await apiClient.get<ApiResponse<PaginatedResult<CourseSummaryDto>>>(
    `/admin/courses?${params.toString()}`,
  );
  return (
    res.data.data ?? {
      items: [],
      pagination: {
        page: 1,
        limit: 20,
        totalItems: 0,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    }
  );
}

export async function getAdminStudioCourseDetail(courseId: string): Promise<CourseDetailDto> {
  const res = await apiClient.get<ApiResponse<{ course: CourseDetailDto }>>(
    `/admin/courses/${courseId}`,
  );
  if (!res.data.data?.course) throw new Error("Course not found");
  return res.data.data.course;
}

export async function createAdminCourse(input: CreateCourseInput): Promise<CourseDetailDto> {
  const res = await apiClient.post<ApiResponse<{ course: CourseDetailDto }>>(
    "/admin/courses",
    input,
  );
  if (!res.data.data?.course) throw new Error("Could not create course");
  return res.data.data.course;
}

export async function updateAdminCourse(
  courseId: string,
  input: UpdateCourseInput,
): Promise<CourseDetailDto> {
  const res = await apiClient.patch<ApiResponse<{ course: CourseDetailDto }>>(
    `/admin/courses/${courseId}`,
    input,
  );
  if (!res.data.data?.course) throw new Error("Could not update course");
  return res.data.data.course;
}

export async function updateAdminCourseDiscount(
  courseId: string,
  discountPercent: number,
): Promise<CourseDetailDto> {
  const res = await apiClient.patch<ApiResponse<{ course: CourseDetailDto }>>(
    `/admin/courses/${courseId}/discount`,
    { discountPercent },
  );
  if (!res.data.data?.course) throw new Error("Could not update course discount");
  return res.data.data.course;
}

export async function updateAdminCurriculum(
  courseId: string,
  input: UpdateCourseCurriculumInput,
): Promise<CourseDetailDto> {
  const res = await apiClient.put<ApiResponse<{ course: CourseDetailDto }>>(
    `/admin/courses/${courseId}/curriculum`,
    input,
  );
  if (!res.data.data?.course) throw new Error("Could not save curriculum");
  return res.data.data.course;
}

export async function uploadAdminThumbnail(
  courseId: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<CourseDetailDto> {
  const form = new FormData();
  form.append("thumbnail", file);
  const res = await apiClient.post<ApiResponse<{ course: CourseDetailDto }>>(
    `/admin/courses/${courseId}/thumbnail`,
    form,
    {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: (evt) => {
        if (!onProgress || !evt.total) return;
        onProgress(Math.min(100, Math.round((evt.loaded * 100) / evt.total)));
      },
    },
  );
  if (!res.data.data?.course) throw new Error("Thumbnail upload failed");
  return res.data.data.course;
}

export async function fetchAdminCourseThumbnailBlob(courseId: string): Promise<Blob> {
  const res = await apiClient.get<Blob>(`/admin/courses/${courseId}/thumbnail`, {
    responseType: "blob",
  });
  return res.data;
}

export async function removeAdminThumbnail(courseId: string): Promise<CourseDetailDto> {
  const res = await apiClient.delete<ApiResponse<{ course: CourseDetailDto }>>(
    `/admin/courses/${courseId}/thumbnail`,
  );
  if (!res.data.data?.course) throw new Error("Thumbnail removal failed");
  return res.data.data.course;
}

export async function uploadAdminLessonMedia(
  courseId: string,
  lessonId: string,
  file: File,
): Promise<CourseDetailDto> {
  const form = new FormData();
  form.append("media", file);
  const res = await apiClient.post<ApiResponse<{ course: CourseDetailDto }>>(
    `/admin/courses/${courseId}/lessons/${lessonId}/media`,
    form,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  if (!res.data.data?.course) throw new Error("Lesson media upload failed");
  return res.data.data.course;
}

export async function getAdminAssessment(
  courseId: string,
  lessonId: string,
): Promise<TeacherAssessmentDto> {
  const res = await apiClient.get<ApiResponse<{ assessment: TeacherAssessmentDto }>>(
    `/admin/courses/${courseId}/lessons/${lessonId}/assessment`,
  );
  if (!res.data.data?.assessment) throw new Error("Quiz not found");
  return res.data.data.assessment;
}

export async function upsertAdminAssessment(
  courseId: string,
  lessonId: string,
  input: UpsertAssessmentInput,
): Promise<TeacherAssessmentDto> {
  const res = await apiClient.put<ApiResponse<{ assessment: TeacherAssessmentDto }>>(
    `/admin/courses/${courseId}/lessons/${lessonId}/assessment`,
    input,
  );
  if (!res.data.data?.assessment) throw new Error("Failed to save quiz");
  return res.data.data.assessment;
}

export async function getAdminAssignment(
  courseId: string,
  lessonId: string,
): Promise<AssignmentDto> {
  const res = await apiClient.get<ApiResponse<{ assignment: AssignmentDto }>>(
    `/admin/courses/${courseId}/lessons/${lessonId}/assignment`,
  );
  if (!res.data.data?.assignment) throw new Error("Assignment not found");
  return res.data.data.assignment;
}

export async function upsertAdminAssignment(
  courseId: string,
  lessonId: string,
  input: UpsertAssignmentInput,
): Promise<AssignmentDto> {
  const res = await apiClient.put<ApiResponse<{ assignment: AssignmentDto }>>(
    `/admin/courses/${courseId}/lessons/${lessonId}/assignment`,
    input,
  );
  if (!res.data.data?.assignment) throw new Error("Failed to save assignment");
  return res.data.data.assignment;
}

export async function publishAdminCourse(courseId: string): Promise<CourseDetailDto> {
  const res = await apiClient.post<ApiResponse<{ course: CourseDetailDto }>>(
    `/admin/courses/${courseId}/publish`,
    {},
  );
  if (!res.data.data?.course) throw new Error("Publish failed");
  return res.data.data.course;
}

export async function unpublishAdminCourse(
  courseId: string,
  notes?: string,
): Promise<CourseDetailDto> {
  const res = await apiClient.post<ApiResponse<{ course: CourseDetailDto }>>(
    `/admin/courses/${courseId}/unpublish`,
    { notes },
  );
  if (!res.data.data?.course) throw new Error("Unpublish failed");
  return res.data.data.course;
}

export async function archiveAdminCourse(
  courseId: string,
  notes?: string,
): Promise<CourseDetailDto> {
  const res = await apiClient.post<ApiResponse<{ course: CourseDetailDto }>>(
    `/admin/courses/${courseId}/archive`,
    { notes },
  );
  if (!res.data.data?.course) throw new Error("Archive failed");
  return res.data.data.course;
}

export async function restoreAdminCourse(
  courseId: string,
  notes?: string,
): Promise<CourseDetailDto> {
  const res = await apiClient.post<ApiResponse<{ course: CourseDetailDto }>>(
    `/admin/courses/${courseId}/restore`,
    { notes },
  );
  if (!res.data.data?.course) throw new Error("Restore failed");
  return res.data.data.course;
}

export async function deleteAdminCourse(courseId: string): Promise<void> {
  await apiClient.delete(`/admin/courses/${courseId}`);
}

export async function listAdminUsers(query: {
  q?: string;
  role?: "all" | "student" | "teacher" | "admin" | "super_admin";
  status?: "all" | "active" | "suspended";
  page?: number;
  limit?: number;
}): Promise<PaginatedResult<AdminUserSummaryDto>> {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.role) params.set("role", query.role);
  if (query.status) params.set("status", query.status);
  if (query.page) params.set("page", String(query.page));
  if (query.limit) params.set("limit", String(query.limit));
  const res = await apiClient.get<ApiResponse<PaginatedResult<AdminUserSummaryDto>>>(
    `/admin/users?${params.toString()}`,
  );
  return (
    res.data.data ?? {
      items: [],
      pagination: {
        page: 1,
        limit: 20,
        totalItems: 0,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    }
  );
}

export async function getAdminUserDetail(userId: string): Promise<AdminUserDetailDto> {
  const res = await apiClient.get<ApiResponse<AdminUserDetailDto>>(`/admin/users/${userId}`);
  if (!res.data.data) throw new Error("User details not found");
  return res.data.data;
}

export async function updateAdminUserStatus(
  userId: string,
  input: UpdateUserStatusInput,
): Promise<AdminUserDetailDto> {
  const res = await apiClient.patch<ApiResponse<AdminUserDetailDto>>(
    `/admin/users/${userId}/status`,
    input,
  );
  if (!res.data.data) throw new Error("Failed to update user status");
  return res.data.data;
}

export async function updateAdminUserRole(
  userId: string,
  input: UpdateUserRoleInput,
): Promise<AdminUserDetailDto> {
  const res = await apiClient.patch<ApiResponse<AdminUserDetailDto>>(
    `/admin/users/${userId}/role`,
    input,
  );
  if (!res.data.data) throw new Error("Failed to update user role");
  return res.data.data;
}

export async function createAdminAccount(
  input: CreateAdminAccountInput,
): Promise<AdminUserDetailDto> {
  const res = await apiClient.post<ApiResponse<AdminUserDetailDto>>("/admin/admins", input);
  if (!res.data.data) throw new Error("Failed to create admin account");
  return res.data.data;
}

export async function updateAdminUserAiQuota(
  userId: string,
  customDailyAiLimit: number | null,
): Promise<AdminUserDetailDto> {
  const res = await apiClient.patch<ApiResponse<AdminUserDetailDto>>(
    `/admin/users/${userId}/ai-quota`,
    { customDailyAiLimit },
  );
  if (!res.data.data) throw new Error("Failed to update user AI limit");
  return res.data.data;
}

export async function deleteAdminUserAccount(userId: string): Promise<void> {
  await apiClient.delete(`/admin/users/${userId}`);
}

export async function revokeAdminUserSession(
  userId: string,
  sessionId: string,
): Promise<AdminUserDetailDto> {
  const res = await apiClient.delete<ApiResponse<AdminUserDetailDto>>(
    `/admin/users/${userId}/sessions/${sessionId}`,
  );
  if (!res.data.data) throw new Error("Failed to revoke session");
  return res.data.data;
}

export async function revokeAllAdminUserSessions(userId: string): Promise<AdminUserDetailDto> {
  const res = await apiClient.post<ApiResponse<AdminUserDetailDto>>(
    `/admin/users/${userId}/sessions/revoke`,
    {},
  );
  if (!res.data.data) throw new Error("Failed to revoke active sessions");
  return res.data.data;
}

export async function updateAdminUserEnrollmentStatus(
  userId: string,
  enrollmentId: string,
  input: UpdateUserEnrollmentStatusInput,
): Promise<AdminUserDetailDto> {
  const res = await apiClient.patch<ApiResponse<AdminUserDetailDto>>(
    `/admin/users/${userId}/enrollments/${enrollmentId}/status`,
    input,
  );
  if (!res.data.data) throw new Error("Failed to update enrollment status");
  return res.data.data;
}

export async function listAdminTeachers(): Promise<AdminTeacherDirectoryItemDto[]> {
  const res =
    await apiClient.get<ApiResponse<{ teachers: AdminTeacherDirectoryItemDto[] }>>(
      "/admin/teachers",
    );
  return res.data.data?.teachers ?? [];
}

export async function updateTeacherCommission(
  profileId: string,
  customCommissionPercent: number | null,
): Promise<AdminTeacherDirectoryItemDto[]> {
  const res = await apiClient.patch<ApiResponse<{ teachers: AdminTeacherDirectoryItemDto[] }>>(
    `/admin/teachers/${profileId}/commission`,
    { customCommissionPercent },
  );
  return res.data.data?.teachers ?? [];
}

export async function listFeatureFlags(): Promise<FeatureFlagDto[]> {
  const res = await apiClient.get<ApiResponse<{ flags: FeatureFlagDto[] }>>("/admin/feature-flags");
  return res.data.data?.flags ?? [];
}

export async function updateFeatureFlag(
  key: FeatureFlagKey,
  input: UpdateFeatureFlagInput,
): Promise<FeatureFlagDto> {
  const res = await apiClient.patch<ApiResponse<{ flag: FeatureFlagDto }>>(
    `/admin/feature-flags/${key}`,
    input,
  );
  if (!res.data.data?.flag) throw new Error("Failed to update feature flag");
  return res.data.data.flag;
}

export async function getAdminAiOverview(): Promise<AdminAiOverviewDto> {
  const res =
    await apiClient.get<ApiResponse<{ aiOverview: AdminAiOverviewDto }>>("/admin/ai/overview");
  if (!res.data.data?.aiOverview) throw new Error("Failed to load AI overview");
  return res.data.data.aiOverview;
}

export async function listCoupons(): Promise<CouponDto[]> {
  const res = await apiClient.get<ApiResponse<{ coupons: CouponDto[] }>>("/admin/coupons");
  return res.data.data?.coupons ?? [];
}

export async function createCoupon(input: CreateCouponInput): Promise<CouponDto> {
  const res = await apiClient.post<ApiResponse<{ coupon: CouponDto }>>("/admin/coupons", input);
  if (!res.data.data?.coupon) throw new Error("Failed to create coupon");
  return res.data.data.coupon;
}

export async function updateCoupon(couponId: string, input: UpdateCouponInput): Promise<CouponDto> {
  const res = await apiClient.patch<ApiResponse<{ coupon: CouponDto }>>(
    `/admin/coupons/${couponId}`,
    input,
  );
  if (!res.data.data?.coupon) throw new Error("Failed to update coupon");
  return res.data.data.coupon;
}

export async function deleteCoupon(couponId: string): Promise<void> {
  await apiClient.delete(`/admin/coupons/${couponId}`);
}

export async function listMarketingCampaigns(): Promise<MarketingCampaignDto[]> {
  const res = await apiClient.get<ApiResponse<{ campaigns: MarketingCampaignDto[] }>>(
    "/admin/marketing/campaigns",
  );
  return res.data.data?.campaigns ?? [];
}

export async function createMarketingCampaign(
  input: CreateMarketingCampaignInput,
): Promise<MarketingCampaignDto> {
  const res = await apiClient.post<ApiResponse<{ campaign: MarketingCampaignDto }>>(
    "/admin/marketing/campaigns",
    input,
  );
  if (!res.data.data?.campaign) throw new Error("Failed to create campaign");
  return res.data.data.campaign;
}

export async function updateMarketingCampaign(
  campaignId: string,
  input: UpdateMarketingCampaignInput,
): Promise<MarketingCampaignDto> {
  const res = await apiClient.patch<ApiResponse<{ campaign: MarketingCampaignDto }>>(
    `/admin/marketing/campaigns/${campaignId}`,
    input,
  );
  if (!res.data.data?.campaign) throw new Error("Failed to update campaign");
  return res.data.data.campaign;
}

export async function deleteMarketingCampaign(campaignId: string): Promise<void> {
  await apiClient.delete(`/admin/marketing/campaigns/${campaignId}`);
}

export async function listRecentBroadcasts(): Promise<AdminBroadcastNotificationSummaryDto[]> {
  const res =
    await apiClient.get<ApiResponse<{ notifications: AdminBroadcastNotificationSummaryDto[] }>>(
      "/admin/notifications",
    );
  return res.data.data?.notifications ?? [];
}

export async function broadcastAdminNotification(
  input: BroadcastNotificationInput,
): Promise<AdminBroadcastNotificationSummaryDto> {
  const res = await apiClient.post<
    ApiResponse<{ notification: AdminBroadcastNotificationSummaryDto }>
  >("/admin/notifications", input);
  if (!res.data.data?.notification) throw new Error("Broadcast failed");
  return res.data.data.notification;
}

export async function listAdminCertificates(q?: string): Promise<AdminCertificateSummaryDto[]> {
  const suffix = q?.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
  const res = await apiClient.get<ApiResponse<{ certificates: AdminCertificateSummaryDto[] }>>(
    `/admin/certificates${suffix}`,
  );
  return res.data.data?.certificates ?? [];
}

export async function updateAdminCertificateStatus(
  certificateNumber: string,
  input: UpdateCertificateStatusInput,
): Promise<CertificateVerificationDto> {
  const res = await apiClient.patch<ApiResponse<{ certificate: CertificateVerificationDto }>>(
    `/admin/certificates/${certificateNumber}/status`,
    input,
  );
  if (!res.data.data?.certificate) throw new Error("Certificate update failed");
  return res.data.data.certificate;
}

export async function listContactSubmissions(): Promise<ContactSubmissionDto[]> {
  const res = await apiClient.get<ApiResponse<{ submissions: ContactSubmissionDto[] }>>(
    "/admin/contact-submissions",
  );
  return res.data.data?.submissions ?? [];
}

export async function updateContactSubmission(
  id: string,
  input: UpdateContactSubmissionInput,
): Promise<ContactSubmissionDto> {
  const res = await apiClient.patch<ApiResponse<{ submission: ContactSubmissionDto }>>(
    `/admin/contact-submissions/${id}`,
    input,
  );
  if (!res.data.data?.submission) throw new Error("Support ticket update failed");
  return res.data.data.submission;
}

export async function listInstitutionalInquiries(): Promise<InstitutionalInquiryDto[]> {
  const res = await apiClient.get<ApiResponse<{ inquiries: InstitutionalInquiryDto[] }>>(
    "/admin/institutional-inquiries",
  );
  return res.data.data?.inquiries ?? [];
}

export async function updateInstitutionalInquiry(
  id: string,
  input: UpdateInstitutionalInquiryInput,
): Promise<InstitutionalInquiryDto> {
  const res = await apiClient.patch<ApiResponse<{ inquiry: InstitutionalInquiryDto }>>(
    `/admin/institutional-inquiries/${id}`,
    input,
  );
  if (!res.data.data?.inquiry) throw new Error("Inquiry update failed");
  return res.data.data.inquiry;
}

export async function getAdminCmsState(): Promise<PlatformCmsStateDto> {
  const res = await apiClient.get<ApiResponse<{ cms: PlatformCmsStateDto }>>("/admin/cms");
  if (!res.data.data?.cms) throw new Error("CMS state unavailable");
  return res.data.data.cms;
}

export async function updateAdminCmsDraft(
  input: UpdatePlatformCmsInput,
): Promise<PlatformCmsStateDto> {
  const res = await apiClient.put<ApiResponse<{ cms: PlatformCmsStateDto }>>("/admin/cms", input);
  if (!res.data.data?.cms) throw new Error("Failed to save CMS draft");
  return res.data.data.cms;
}

export async function publishAdminCms(): Promise<PlatformCmsStateDto> {
  const res = await apiClient.post<ApiResponse<{ cms: PlatformCmsStateDto }>>(
    "/admin/cms/publish",
    {},
  );
  if (!res.data.data?.cms) throw new Error("Failed to publish CMS");
  return res.data.data.cms;
}

export async function getAdminSettings(): Promise<PlatformSettingsDto> {
  const res =
    await apiClient.get<ApiResponse<{ settings: PlatformSettingsDto }>>("/admin/settings");
  if (!res.data.data?.settings) throw new Error("Platform settings unavailable");
  return res.data.data.settings;
}

export async function updateAdminSettings(
  input: UpdatePlatformSettingsInput,
): Promise<PlatformSettingsDto> {
  const res = await apiClient.patch<ApiResponse<{ settings: PlatformSettingsDto }>>(
    "/admin/settings",
    input,
  );
  if (!res.data.data?.settings) throw new Error("Failed to update settings");
  return res.data.data.settings;
}

export async function listAdminAuditLogs(query: {
  action?: string;
  status?: "all" | "success" | "denied" | "failure";
  page?: number;
  limit?: number;
}): Promise<PaginatedResult<AdminAuditLogDto>> {
  const params = new URLSearchParams();
  if (query.action) params.set("action", query.action);
  if (query.status) params.set("status", query.status);
  if (query.page) params.set("page", String(query.page));
  if (query.limit) params.set("limit", String(query.limit));
  const res = await apiClient.get<ApiResponse<PaginatedResult<AdminAuditLogDto>>>(
    `/admin/audit-logs?${params.toString()}`,
  );
  return (
    res.data.data ?? {
      items: [],
      pagination: {
        page: 1,
        limit: 30,
        totalItems: 0,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    }
  );
}

export async function getAdminSystemHealth(): Promise<AdminSystemHealthDto> {
  const res =
    await apiClient.get<ApiResponse<{ system: AdminSystemHealthDto }>>("/admin/system/health");
  if (!res.data.data?.system) throw new Error("System telemetry unavailable");
  return res.data.data.system;
}
