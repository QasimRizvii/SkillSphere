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
import type {
  ApiResponse,
  CertificateVerificationDto,
  ContactSubmissionDto,
  CourseDetailDto,
  CourseSummaryDto,
  InstitutionalInquiryDto,
  OwnerAuditLogDto,
  OwnerBroadcastNotificationSummaryDto,
  OwnerCertificateSummaryDto,
  OwnerOverviewDto,
  OwnerUserDetailDto,
  OwnerUserSummaryDto,
  PaginatedResult,
  PlatformCmsStateDto,
  PlatformSettingsDto,
  PublicPlatformConfigDto,
  TeacherAssessmentDto,
} from "@skillsphere/shared-types";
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

export async function getOwnerOverview(): Promise<OwnerOverviewDto> {
  const res = await apiClient.get<ApiResponse<{ overview: OwnerOverviewDto }>>("/owner/overview");
  if (!res.data.data?.overview) throw new Error("Owner overview missing");
  return res.data.data.overview;
}

export async function listOwnerCourses(
  query: Partial<AdminCoursesQuery> = {},
): Promise<PaginatedResult<CourseSummaryDto>> {
  const params = new URLSearchParams();
  if (query.status) params.set("status", query.status);
  if (query.q) params.set("q", query.q);
  if (query.page) params.set("page", String(query.page));
  if (query.limit) params.set("limit", String(query.limit));
  const res = await apiClient.get<ApiResponse<PaginatedResult<CourseSummaryDto>>>(
    `/owner/courses?${params.toString()}`,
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

export async function getOwnerCourseDetail(courseId: string): Promise<CourseDetailDto> {
  const res = await apiClient.get<ApiResponse<{ course: CourseDetailDto }>>(
    `/owner/courses/${courseId}`,
  );
  if (!res.data.data?.course) throw new Error("Course not found");
  return res.data.data.course;
}

export async function createOwnerCourse(input: CreateCourseInput): Promise<CourseDetailDto> {
  const res = await apiClient.post<ApiResponse<{ course: CourseDetailDto }>>(
    "/owner/courses",
    input,
  );
  if (!res.data.data?.course) throw new Error("Failed to create course");
  return res.data.data.course;
}

export async function updateOwnerCourse(
  courseId: string,
  input: UpdateCourseInput,
): Promise<CourseDetailDto> {
  const res = await apiClient.patch<ApiResponse<{ course: CourseDetailDto }>>(
    `/owner/courses/${courseId}`,
    input,
  );
  if (!res.data.data?.course) throw new Error("Failed to update course");
  return res.data.data.course;
}

export async function updateOwnerCurriculum(
  courseId: string,
  input: UpdateCourseCurriculumInput,
): Promise<CourseDetailDto> {
  const res = await apiClient.put<ApiResponse<{ course: CourseDetailDto }>>(
    `/owner/courses/${courseId}/curriculum`,
    input,
  );
  if (!res.data.data?.course) throw new Error("Failed to save curriculum");
  return res.data.data.course;
}

export async function uploadOwnerThumbnail(courseId: string, file: File): Promise<CourseDetailDto> {
  const formData = new FormData();
  formData.append("thumbnail", file);
  const res = await apiClient.post<ApiResponse<{ course: CourseDetailDto }>>(
    `/owner/courses/${courseId}/thumbnail`,
    formData,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  if (!res.data.data?.course) throw new Error("Thumbnail upload failed");
  return res.data.data.course;
}

export async function uploadOwnerLessonMedia(
  courseId: string,
  lessonId: string,
  file: File,
): Promise<CourseDetailDto> {
  const formData = new FormData();
  formData.append("media", file);
  const res = await apiClient.post<ApiResponse<{ course: CourseDetailDto }>>(
    `/owner/courses/${courseId}/lessons/${lessonId}/media`,
    formData,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  if (!res.data.data?.course) throw new Error("Lesson media upload failed");
  return res.data.data.course;
}

export async function getOwnerAssessment(
  courseId: string,
  lessonId: string,
): Promise<TeacherAssessmentDto> {
  const res = await apiClient.get<ApiResponse<{ assessment: TeacherAssessmentDto }>>(
    `/owner/courses/${courseId}/lessons/${lessonId}/assessment`,
  );
  if (!res.data.data?.assessment) throw new Error("Assessment not found");
  return res.data.data.assessment;
}

export async function upsertOwnerAssessment(
  courseId: string,
  lessonId: string,
  input: UpsertAssessmentInput,
): Promise<TeacherAssessmentDto> {
  const res = await apiClient.put<ApiResponse<{ assessment: TeacherAssessmentDto }>>(
    `/owner/courses/${courseId}/lessons/${lessonId}/assessment`,
    input,
  );
  if (!res.data.data?.assessment) throw new Error("Failed to save quiz");
  return res.data.data.assessment;
}

export async function publishOwnerCourse(courseId: string): Promise<CourseDetailDto> {
  const res = await apiClient.post<ApiResponse<{ course: CourseDetailDto }>>(
    `/owner/courses/${courseId}/publish`,
    {},
  );
  if (!res.data.data?.course) throw new Error("Publish failed");
  return res.data.data.course;
}

export async function unpublishOwnerCourse(
  courseId: string,
  notes?: string,
): Promise<CourseDetailDto> {
  const res = await apiClient.post<ApiResponse<{ course: CourseDetailDto }>>(
    `/owner/courses/${courseId}/unpublish`,
    { notes },
  );
  if (!res.data.data?.course) throw new Error("Unpublish failed");
  return res.data.data.course;
}

export async function archiveOwnerCourse(
  courseId: string,
  notes?: string,
): Promise<CourseDetailDto> {
  const res = await apiClient.post<ApiResponse<{ course: CourseDetailDto }>>(
    `/owner/courses/${courseId}/archive`,
    { notes },
  );
  if (!res.data.data?.course) throw new Error("Archive failed");
  return res.data.data.course;
}

export async function restoreOwnerCourse(
  courseId: string,
  notes?: string,
): Promise<CourseDetailDto> {
  const res = await apiClient.post<ApiResponse<{ course: CourseDetailDto }>>(
    `/owner/courses/${courseId}/restore`,
    { notes },
  );
  if (!res.data.data?.course) throw new Error("Restore failed");
  return res.data.data.course;
}

export async function deleteOwnerCourse(courseId: string): Promise<void> {
  await apiClient.delete(`/owner/courses/${courseId}`);
}

export async function listOwnerUsers(
  query: {
    q?: string;
    role?: string;
    status?: string;
    page?: number;
    limit?: number;
  } = {},
): Promise<PaginatedResult<OwnerUserSummaryDto>> {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.role) params.set("role", query.role);
  if (query.status) params.set("status", query.status);
  if (query.page) params.set("page", String(query.page));
  if (query.limit) params.set("limit", String(query.limit));
  const res = await apiClient.get<ApiResponse<PaginatedResult<OwnerUserSummaryDto>>>(
    `/owner/users?${params.toString()}`,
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

export async function getOwnerUserDetail(userId: string): Promise<OwnerUserDetailDto> {
  const res = await apiClient.get<ApiResponse<OwnerUserDetailDto>>(`/owner/users/${userId}`);
  if (!res.data.data) throw new Error("User detail missing");
  return res.data.data;
}

export async function updateOwnerUserStatus(
  userId: string,
  input: UpdateUserStatusInput,
): Promise<OwnerUserDetailDto> {
  const res = await apiClient.patch<ApiResponse<OwnerUserDetailDto>>(
    `/owner/users/${userId}/status`,
    input,
  );
  if (!res.data.data) throw new Error("Status update failed");
  return res.data.data;
}

export async function updateOwnerUserRole(
  userId: string,
  input: UpdateUserRoleInput,
): Promise<OwnerUserDetailDto> {
  const res = await apiClient.patch<ApiResponse<OwnerUserDetailDto>>(
    `/owner/users/${userId}/role`,
    input,
  );
  if (!res.data.data) throw new Error("Role update failed");
  return res.data.data;
}

export async function revokeOwnerUserSession(
  userId: string,
  sessionId: string,
): Promise<OwnerUserDetailDto> {
  const res = await apiClient.delete<ApiResponse<OwnerUserDetailDto>>(
    `/owner/users/${userId}/sessions/${sessionId}`,
  );
  if (!res.data.data) throw new Error("Session revocation failed");
  return res.data.data;
}

export async function revokeAllOwnerUserSessions(userId: string): Promise<OwnerUserDetailDto> {
  const res = await apiClient.post<ApiResponse<OwnerUserDetailDto>>(
    `/owner/users/${userId}/logout-all`,
    {},
  );
  if (!res.data.data) throw new Error("Revoking all user sessions failed");
  return res.data.data;
}

export async function updateOwnerUserEnrollmentStatus(
  userId: string,
  enrollmentId: string,
  input: UpdateUserEnrollmentStatusInput,
): Promise<OwnerUserDetailDto> {
  const res = await apiClient.patch<ApiResponse<OwnerUserDetailDto>>(
    `/owner/users/${userId}/enrollments/${enrollmentId}`,
    input,
  );
  if (!res.data.data) throw new Error("Enrollment update failed");
  return res.data.data;
}

export async function listRecentOwnerBroadcasts(): Promise<OwnerBroadcastNotificationSummaryDto[]> {
  const res = await apiClient.get<
    ApiResponse<{ broadcasts: OwnerBroadcastNotificationSummaryDto[] }>
  >("/owner/notifications/recent");
  return res.data.data?.broadcasts ?? [];
}

export async function broadcastOwnerNotification(
  input: BroadcastNotificationInput,
): Promise<OwnerBroadcastNotificationSummaryDto> {
  const res = await apiClient.post<
    ApiResponse<{ broadcast: OwnerBroadcastNotificationSummaryDto }>
  >("/owner/notifications/broadcast", input);
  if (!res.data.data?.broadcast) throw new Error("Broadcast failed");
  return res.data.data.broadcast;
}

export async function listOwnerCertificates(q?: string): Promise<OwnerCertificateSummaryDto[]> {
  const suffix = q ? `?q=${encodeURIComponent(q)}` : "";
  const res = await apiClient.get<ApiResponse<{ certificates: OwnerCertificateSummaryDto[] }>>(
    `/owner/certificates${suffix}`,
  );
  return res.data.data?.certificates ?? [];
}

export async function updateOwnerCertificateStatus(
  certificateNumber: string,
  input: UpdateCertificateStatusInput,
): Promise<CertificateVerificationDto> {
  const res = await apiClient.patch<ApiResponse<{ certificate: CertificateVerificationDto }>>(
    `/owner/certificates/${certificateNumber}`,
    input,
  );
  if (!res.data.data?.certificate) throw new Error("Certificate update failed");
  return res.data.data.certificate;
}

export async function listOwnerContactSubmissions(): Promise<ContactSubmissionDto[]> {
  const res = await apiClient.get<ApiResponse<{ submissions: ContactSubmissionDto[] }>>(
    "/owner/contact-submissions",
  );
  return res.data.data?.submissions ?? [];
}

export async function updateOwnerContactSubmission(
  id: string,
  input: UpdateContactSubmissionInput,
): Promise<ContactSubmissionDto> {
  const res = await apiClient.patch<ApiResponse<{ submission: ContactSubmissionDto }>>(
    `/owner/contact-submissions/${id}`,
    input,
  );
  if (!res.data.data?.submission) throw new Error("Update failed");
  return res.data.data.submission;
}

export async function listOwnerInstitutionalInquiries(): Promise<InstitutionalInquiryDto[]> {
  const res = await apiClient.get<ApiResponse<{ inquiries: InstitutionalInquiryDto[] }>>(
    "/owner/institutional-inquiries",
  );
  return res.data.data?.inquiries ?? [];
}

export async function updateOwnerInstitutionalInquiry(
  id: string,
  input: UpdateInstitutionalInquiryInput,
): Promise<InstitutionalInquiryDto> {
  const res = await apiClient.patch<ApiResponse<{ inquiry: InstitutionalInquiryDto }>>(
    `/owner/institutional-inquiries/${id}`,
    input,
  );
  if (!res.data.data?.inquiry) throw new Error("Update failed");
  return res.data.data.inquiry;
}

export async function getOwnerCmsState(): Promise<PlatformCmsStateDto> {
  const res = await apiClient.get<ApiResponse<{ cms: PlatformCmsStateDto }>>("/owner/cms");
  if (!res.data.data?.cms) throw new Error("CMS state missing");
  return res.data.data.cms;
}

export async function updateOwnerCmsDraft(
  input: UpdatePlatformCmsInput,
): Promise<PlatformCmsStateDto> {
  const res = await apiClient.put<ApiResponse<{ cms: PlatformCmsStateDto }>>(
    "/owner/cms/draft",
    input,
  );
  if (!res.data.data?.cms) throw new Error("CMS draft save failed");
  return res.data.data.cms;
}

export async function publishOwnerCms(): Promise<PlatformCmsStateDto> {
  const res = await apiClient.post<ApiResponse<{ cms: PlatformCmsStateDto }>>(
    "/owner/cms/publish",
    {},
  );
  if (!res.data.data?.cms) throw new Error("CMS publish failed");
  return res.data.data.cms;
}

export async function getOwnerSettings(): Promise<PlatformSettingsDto> {
  const res =
    await apiClient.get<ApiResponse<{ settings: PlatformSettingsDto }>>("/owner/settings");
  if (!res.data.data?.settings) throw new Error("Settings missing");
  return res.data.data.settings;
}

export async function updateOwnerSettings(
  input: UpdatePlatformSettingsInput,
): Promise<PlatformSettingsDto> {
  const res = await apiClient.patch<ApiResponse<{ settings: PlatformSettingsDto }>>(
    "/owner/settings",
    input,
  );
  if (!res.data.data?.settings) throw new Error("Settings update failed");
  return res.data.data.settings;
}

export async function listOwnerAuditLogs(
  query: {
    action?: string;
    status?: string;
    page?: number;
    limit?: number;
  } = {},
): Promise<PaginatedResult<OwnerAuditLogDto>> {
  const params = new URLSearchParams();
  if (query.action) params.set("action", query.action);
  if (query.status) params.set("status", query.status);
  if (query.page) params.set("page", String(query.page));
  if (query.limit) params.set("limit", String(query.limit));
  const res = await apiClient.get<ApiResponse<PaginatedResult<OwnerAuditLogDto>>>(
    `/owner/audit-logs?${params.toString()}`,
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
