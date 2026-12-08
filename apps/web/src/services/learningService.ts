import type {
  AssessmentAttemptApiResponse,
  CertificateVerifyApiResponse,
  EnrollCourseApiResponse,
  LearnerAssessmentApiResponse,
  LearningPlayerApiResponse,
  LearningPlayerPayload,
  LessonProgressApiResponse,
  MyCertificatesApiResponse,
  MyEnrollmentsApiResponse,
  StudentDashboardApiResponse,
  TeacherAssessmentApiResponse,
  TeacherEngagementApiResponse,
} from "@skillsphere/api-contracts";
import type {
  AssessmentAttemptResultDto,
  AssessmentDto,
  CertificateDto,
  CertificateVerificationDto,
  EnrollmentDto,
  LessonProgressDto,
  StudentLearningDashboardDto,
  TeacherAssessmentDto,
  TeacherCourseEngagementDto,
} from "@skillsphere/shared-types";
import type {
  SubmitAssessmentAttemptInput,
  UpdateLessonProgressInput,
  UpsertAssessmentInput,
} from "@skillsphere/validation";
import { apiClient } from "@/services/apiClient";

export async function enrollInCourse(courseId: string): Promise<EnrollmentDto> {
  const response = await apiClient.post<EnrollCourseApiResponse>(`/courses/${courseId}/enroll`, {});
  if (!response.data.data?.enrollment) {
    throw new Error("Enrollment response was empty");
  }
  return response.data.data.enrollment;
}

export async function listMyEnrollments(): Promise<EnrollmentDto[]> {
  const response = await apiClient.get<MyEnrollmentsApiResponse>("/enrollments/me");
  return response.data.data?.enrollments ?? [];
}

export async function getStudentLearningDashboard(): Promise<StudentLearningDashboardDto> {
  const response = await apiClient.get<StudentDashboardApiResponse>("/learning/dashboard");
  if (!response.data.data) {
    throw new Error("Student learning dashboard response was empty");
  }
  return response.data.data;
}

export async function getCoursePlayer(courseIdOrSlug: string): Promise<LearningPlayerPayload> {
  const response = await apiClient.get<LearningPlayerApiResponse>(
    `/learning/courses/${courseIdOrSlug}`,
  );
  if (!response.data.data) {
    throw new Error("Course player payload was empty");
  }
  return response.data.data;
}

export async function updateLessonProgress(
  courseId: string,
  lessonId: string,
  input: UpdateLessonProgressInput,
): Promise<{
  progress: LessonProgressDto;
  enrollment: EnrollmentDto;
  certificateIssued?: CertificateDto | null;
}> {
  const response = await apiClient.patch<LessonProgressApiResponse>(
    `/learning/courses/${courseId}/lessons/${lessonId}/progress`,
    input,
  );
  if (!response.data.data) {
    throw new Error("Lesson progress response was empty");
  }
  return response.data.data;
}

export async function getLearnerAssessment(
  courseId: string,
  lessonId: string,
): Promise<AssessmentDto> {
  const response = await apiClient.get<LearnerAssessmentApiResponse>(
    `/learning/courses/${courseId}/lessons/${lessonId}/assessment`,
  );
  if (!response.data.data?.assessment) {
    throw new Error("Assessment response was empty");
  }
  return response.data.data.assessment;
}

export async function submitAssessmentAttempt(
  courseId: string,
  lessonId: string,
  input: SubmitAssessmentAttemptInput,
): Promise<AssessmentAttemptResultDto> {
  const response = await apiClient.post<AssessmentAttemptApiResponse>(
    `/learning/courses/${courseId}/lessons/${lessonId}/assessment/attempts`,
    input,
  );
  if (!response.data.data?.attempt) {
    throw new Error("Assessment attempt response was empty");
  }
  return response.data.data.attempt;
}

export async function getTeacherAssessment(
  courseId: string,
  lessonId: string,
): Promise<TeacherAssessmentDto> {
  const response = await apiClient.get<TeacherAssessmentApiResponse>(
    `/teacher/courses/${courseId}/lessons/${lessonId}/assessment`,
  );
  if (!response.data.data?.assessment) {
    throw new Error("Teacher assessment response was empty");
  }
  return response.data.data.assessment;
}

export async function upsertTeacherAssessment(
  courseId: string,
  lessonId: string,
  input: UpsertAssessmentInput,
): Promise<TeacherAssessmentDto> {
  const response = await apiClient.put<TeacherAssessmentApiResponse>(
    `/teacher/courses/${courseId}/lessons/${lessonId}/assessment`,
    input,
  );
  if (!response.data.data?.assessment) {
    throw new Error("Save assessment response was empty");
  }
  return response.data.data.assessment;
}

export async function getTeacherCourseEngagement(
  courseId: string,
): Promise<TeacherCourseEngagementDto> {
  const response = await apiClient.get<TeacherEngagementApiResponse>(
    `/teacher/courses/${courseId}/engagement`,
  );
  if (!response.data.data?.engagement) {
    throw new Error("Engagement analytics response was empty");
  }
  return response.data.data.engagement;
}

export async function listMyCertificates(): Promise<CertificateDto[]> {
  const response = await apiClient.get<MyCertificatesApiResponse>("/certificates/me");
  return response.data.data?.certificates ?? [];
}

export async function verifyCertificate(
  certificateNumber: string,
): Promise<CertificateVerificationDto> {
  const response = await apiClient.get<CertificateVerifyApiResponse>(
    `/certificates/verify/${certificateNumber}`,
  );
  if (!response.data.data?.certificate) {
    throw new Error("Certificate verification response was empty");
  }
  return response.data.data.certificate;
}

export async function fetchLessonMediaBlob(
  courseId: string,
  lessonId: string,
): Promise<{ blob: Blob; mimeType: string }> {
  const response = await apiClient.get<Blob>(
    `/learning/courses/${courseId}/lessons/${lessonId}/media`,
    { responseType: "blob" },
  );
  const mimeType =
    (response.headers["content-type"] as string | undefined) ||
    response.data.type ||
    "application/octet-stream";
  return { blob: response.data, mimeType };
}

export async function downloadCertificatePdf(certificateNumber: string): Promise<void> {
  const cleaned = certificateNumber.trim().toUpperCase();
  const response = await apiClient.get<Blob>(`/certificates/${cleaned}/pdf`, {
    responseType: "blob",
  });
  const blobUrl = URL.createObjectURL(response.data);
  const anchor = document.createElement("a");
  anchor.href = blobUrl;
  anchor.download = `SkillSphere-Certificate-${cleaned}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(blobUrl);
}
