import type {
  ApiResponse,
  PaginatedResult,
  TeacherApplicationDto,
  TeacherApplicationMePayload,
  TeacherProfileDto,
} from "@skillsphere/shared-types";
import { API_V1_PREFIX } from "./health.js";

export const TEACHER_APPLICATION_ENDPOINTS = {
  base: `${API_V1_PREFIX}/teacher-applications`,
  me: `${API_V1_PREFIX}/teacher-applications/me`,
  documents: `${API_V1_PREFIX}/teacher-applications/me/documents`,
  submit: `${API_V1_PREFIX}/teacher-applications/me/submit`,
  documentDownload: (applicationId: string, documentId: string) =>
    `${API_V1_PREFIX}/teacher-applications/${applicationId}/documents/${documentId}`,
} as const;

export const TEACHER_ENDPOINTS = {
  myProfile: `${API_V1_PREFIX}/teachers/me/profile`,
  publicProfile: (userId: string) => `${API_V1_PREFIX}/teachers/${userId}/profile`,
} as const;

export const ADMIN_TEACHER_APPLICATION_ENDPOINTS = {
  list: `${API_V1_PREFIX}/admin/teacher-applications`,
  detail: (applicationId: string) => `${API_V1_PREFIX}/admin/teacher-applications/${applicationId}`,
  review: (applicationId: string) =>
    `${API_V1_PREFIX}/admin/teacher-applications/${applicationId}/review`,
} as const;

export type TeacherApplicationMeApiResponse = ApiResponse<TeacherApplicationMePayload>;
export type TeacherApplicationApiResponse = ApiResponse<{ application: TeacherApplicationDto }>;
export type TeacherProfileApiResponse = ApiResponse<{ teacherProfile: TeacherProfileDto }>;
export type AdminTeacherApplicationListApiResponse = ApiResponse<
  PaginatedResult<TeacherApplicationDto>
>;
export type AdminTeacherApplicationDetailApiResponse = ApiResponse<{
  application: TeacherApplicationDto;
  teacherProfile: TeacherProfileDto | null;
}>;
