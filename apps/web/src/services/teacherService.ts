import type {
  AdminTeacherApplicationDetailApiResponse,
  AdminTeacherApplicationListApiResponse,
  TeacherApplicationApiResponse,
  TeacherApplicationMeApiResponse,
  TeacherProfileApiResponse,
} from "@skillsphere/api-contracts";
import type {
  PaginatedResult,
  TeacherApplicationDto,
  TeacherApplicationMePayload,
  TeacherProfileDto,
  VerificationDocumentType,
} from "@skillsphere/shared-types";
import type {
  AdminReviewActionInput,
  AdminTeacherApplicationsQuery,
  UpsertTeacherApplicationInput,
} from "@skillsphere/validation";
import { apiClient } from "@/services/apiClient";

export async function getMyTeacherApplication(): Promise<TeacherApplicationMePayload> {
  const response = await apiClient.get<TeacherApplicationMeApiResponse>("/teacher-applications/me");
  if (!response.data.data) {
    throw new Error("Teacher application response was empty");
  }
  return response.data.data;
}

export async function upsertMyTeacherApplication(
  input: UpsertTeacherApplicationInput,
): Promise<TeacherApplicationDto> {
  const response = await apiClient.put<TeacherApplicationApiResponse>(
    "/teacher-applications/me",
    input,
  );
  if (!response.data.data?.application) {
    throw new Error("Teacher application save response was empty");
  }
  return response.data.data.application;
}

export async function uploadVerificationDocument(
  file: File,
  documentType: VerificationDocumentType,
): Promise<TeacherApplicationDto> {
  const formData = new FormData();
  formData.append("documentType", documentType);
  formData.append("file", file);

  const response = await apiClient.post<TeacherApplicationApiResponse>(
    "/teacher-applications/me/documents",
    formData,
    {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    },
  );
  if (!response.data.data?.application) {
    throw new Error("Document upload response was empty");
  }
  return response.data.data.application;
}

export async function deleteVerificationDocument(
  documentId: string,
): Promise<TeacherApplicationDto> {
  const response = await apiClient.delete<TeacherApplicationApiResponse>(
    `/teacher-applications/me/documents/${documentId}`,
  );
  if (!response.data.data?.application) {
    throw new Error("Document deletion response was empty");
  }
  return response.data.data.application;
}

export async function submitMyTeacherApplication(): Promise<TeacherApplicationDto> {
  const response = await apiClient.post<TeacherApplicationApiResponse>(
    "/teacher-applications/me/submit",
    {},
  );
  if (!response.data.data?.application) {
    throw new Error("Teacher application submission response was empty");
  }
  return response.data.data.application;
}

export async function downloadApplicationDocument(
  applicationId: string,
  documentId: string,
): Promise<Blob> {
  const response = await apiClient.get<Blob>(
    `/teacher-applications/${applicationId}/documents/${documentId}`,
    {
      responseType: "blob",
    },
  );
  return response.data;
}

export async function getMyTeacherProfile(): Promise<TeacherProfileDto> {
  const response = await apiClient.get<TeacherProfileApiResponse>("/teachers/me/profile");
  if (!response.data.data?.teacherProfile) {
    throw new Error("Teacher profile response was empty");
  }
  return response.data.data.teacherProfile;
}

export async function listAdminTeacherApplications(
  query: Partial<AdminTeacherApplicationsQuery> = {},
): Promise<PaginatedResult<TeacherApplicationDto>> {
  const response = await apiClient.get<AdminTeacherApplicationListApiResponse>(
    "/admin/teacher-applications",
    { params: query },
  );
  if (!response.data.data) {
    throw new Error("Admin applications list response was empty");
  }
  return response.data.data;
}

export async function getAdminTeacherApplication(applicationId: string): Promise<{
  application: TeacherApplicationDto;
  teacherProfile: TeacherProfileDto | null;
}> {
  const response = await apiClient.get<AdminTeacherApplicationDetailApiResponse>(
    `/admin/teacher-applications/${applicationId}`,
  );
  if (!response.data.data) {
    throw new Error("Admin application detail response was empty");
  }
  return response.data.data;
}

export async function reviewAdminTeacherApplication(
  applicationId: string,
  input: AdminReviewActionInput,
): Promise<{
  application: TeacherApplicationDto;
  teacherProfile: TeacherProfileDto | null;
}> {
  const response = await apiClient.post<AdminTeacherApplicationDetailApiResponse>(
    `/admin/teacher-applications/${applicationId}/review`,
    input,
  );
  if (!response.data.data) {
    throw new Error("Admin application review response was empty");
  }
  return response.data.data;
}

export async function getPublicTeacherProfile(userId: string): Promise<TeacherProfileDto | null> {
  try {
    const response = await apiClient.get<TeacherProfileApiResponse>(`/teachers/${userId}/profile`);
    return response.data.data?.teacherProfile ?? null;
  } catch {
    return null;
  }
}
