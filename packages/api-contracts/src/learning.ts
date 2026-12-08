import type {
  ApiResponse,
  AssessmentAttemptResultDto,
  AssessmentDto,
  AssignmentDto,
  AssignmentSubmissionDto,
  CertificateDto,
  CertificateVerificationDto,
  CourseDetailDto,
  EnrollmentDto,
  LearnerAssignmentViewDto,
  LessonProgressDto,
  StudentLearningDashboardDto,
  TeacherAssessmentDto,
  TeacherCourseEngagementDto,
} from "@skillsphere/shared-types";
import { API_V1_PREFIX } from "./health.js";

export const ENROLLMENT_ENDPOINTS = {
  enroll: (courseId: string) => `${API_V1_PREFIX}/courses/${courseId}/enroll`,
  me: `${API_V1_PREFIX}/enrollments/me`,
} as const;

export const LEARNING_ENDPOINTS = {
  dashboard: `${API_V1_PREFIX}/learning/dashboard`,
  coursePlayer: (courseId: string) => `${API_V1_PREFIX}/learning/courses/${courseId}`,
  lessonMedia: (courseId: string, lessonId: string) =>
    `${API_V1_PREFIX}/learning/courses/${courseId}/lessons/${lessonId}/media`,
  lessonProgress: (courseId: string, lessonId: string) =>
    `${API_V1_PREFIX}/learning/courses/${courseId}/lessons/${lessonId}/progress`,
  lessonAssessment: (courseId: string, lessonId: string) =>
    `${API_V1_PREFIX}/learning/courses/${courseId}/lessons/${lessonId}/assessment`,
  lessonAssessmentAttempts: (courseId: string, lessonId: string) =>
    `${API_V1_PREFIX}/learning/courses/${courseId}/lessons/${lessonId}/assessment/attempts`,
  lessonAssignment: (courseId: string, lessonId: string) =>
    `${API_V1_PREFIX}/learning/courses/${courseId}/lessons/${lessonId}/assignment`,
  lessonAssignmentSubmit: (courseId: string, lessonId: string) =>
    `${API_V1_PREFIX}/learning/courses/${courseId}/lessons/${lessonId}/assignment/submit`,
  lessonAssignmentAttachment: (courseId: string, lessonId: string) =>
    `${API_V1_PREFIX}/learning/courses/${courseId}/lessons/${lessonId}/assignment/submission/attachment`,
} as const;

export const TEACHER_LEARNING_ENDPOINTS = {
  lessonAssessment: (courseId: string, lessonId: string) =>
    `${API_V1_PREFIX}/teacher/courses/${courseId}/lessons/${lessonId}/assessment`,
  lessonAssignment: (courseId: string, lessonId: string) =>
    `${API_V1_PREFIX}/teacher/courses/${courseId}/lessons/${lessonId}/assignment`,
  courseAssignmentSubmissions: (courseId: string) =>
    `${API_V1_PREFIX}/teacher/courses/${courseId}/assignments/submissions`,
  gradeAssignmentSubmission: (courseId: string, submissionId: string) =>
    `${API_V1_PREFIX}/teacher/courses/${courseId}/assignments/submissions/${submissionId}/grade`,
  assignmentSubmissionAttachment: (courseId: string, submissionId: string) =>
    `${API_V1_PREFIX}/teacher/courses/${courseId}/assignments/submissions/${submissionId}/attachment`,
  courseEngagement: (courseId: string) => `${API_V1_PREFIX}/teacher/courses/${courseId}/engagement`,
} as const;

export const CERTIFICATE_ENDPOINTS = {
  me: `${API_V1_PREFIX}/certificates/me`,
  verify: (certificateNumber: string) =>
    `${API_V1_PREFIX}/certificates/verify/${certificateNumber}`,
} as const;

export type EnrollCourseApiResponse = ApiResponse<{ enrollment: EnrollmentDto }>;
export type MyEnrollmentsApiResponse = ApiResponse<{ enrollments: EnrollmentDto[] }>;
export type LearningPlayerPayload = {
  course: CourseDetailDto;
  enrollment: EnrollmentDto;
  lessonProgress: LessonProgressDto[];
};
export type LearningPlayerApiResponse = ApiResponse<LearningPlayerPayload>;
export type LessonProgressApiResponse = ApiResponse<{
  progress: LessonProgressDto;
  enrollment: EnrollmentDto;
  certificateIssued?: CertificateDto | null;
}>;
export type LearnerAssessmentApiResponse = ApiResponse<{ assessment: AssessmentDto }>;
export type TeacherAssessmentApiResponse = ApiResponse<{ assessment: TeacherAssessmentDto }>;
export type AssessmentAttemptApiResponse = ApiResponse<{ attempt: AssessmentAttemptResultDto }>;
export type MyCertificatesApiResponse = ApiResponse<{ certificates: CertificateDto[] }>;
export type CertificateVerifyApiResponse = ApiResponse<{
  certificate: CertificateVerificationDto;
}>;
export type TeacherEngagementApiResponse = ApiResponse<{
  engagement: TeacherCourseEngagementDto;
}>;
export type StudentDashboardApiResponse = ApiResponse<StudentLearningDashboardDto>;
export type LearnerAssignmentApiResponse = ApiResponse<LearnerAssignmentViewDto>;
export type TeacherAssignmentApiResponse = ApiResponse<{ assignment: AssignmentDto }>;
export type AssignmentSubmissionApiResponse = ApiResponse<{ submission: AssignmentSubmissionDto }>;
export type TeacherAssignmentSubmissionsApiResponse = ApiResponse<{
  submissions: AssignmentSubmissionDto[];
}>;
