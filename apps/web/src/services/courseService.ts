import type {
  AdminCourseReportsListApiResponse,
  CategoriesListApiResponse,
  CategoryApiResponse,
  CategoryDeleteApiResponse,
  CourseCatalogApiResponse,
  CourseDetailApiResponse,
  CourseReportApiResponse,
} from "@skillsphere/api-contracts";
import type {
  CategoryDto,
  CourseDetailDto,
  CourseReportDto,
  CourseSummaryDto,
  PaginatedResult,
} from "@skillsphere/shared-types";
import type {
  AdminCourseModerationInput,
  AdminCourseReportsQuery,
  AdminCoursesQuery,
  AdminCreateCategoryInput,
  AdminResolveCourseReportInput,
  AdminUpdateCategoryInput,
  CourseCatalogQuery,
  CreateCourseInput,
  CreateCourseReportInput,
  UpdateCourseCurriculumInput,
  UpdateCourseInput,
} from "@skillsphere/validation";
import { apiClient } from "@/services/apiClient";

export async function listPublicCategories(): Promise<CategoryDto[]> {
  const response = await apiClient.get<CategoriesListApiResponse>("/categories");
  return response.data.data?.categories ?? [];
}

export async function listPublicCourses(
  query: Partial<CourseCatalogQuery> = {},
): Promise<PaginatedResult<CourseSummaryDto>> {
  const response = await apiClient.get<CourseCatalogApiResponse>("/courses", { params: query });
  if (!response.data.data) {
    throw new Error("Course catalog response was empty");
  }
  return response.data.data;
}

export async function getPublicCourseDetail(slugOrId: string): Promise<CourseDetailDto> {
  const response = await apiClient.get<CourseDetailApiResponse>(`/courses/${slugOrId}`);
  if (!response.data.data?.course) {
    throw new Error("Course detail response was empty");
  }
  return response.data.data.course;
}

export async function reportCourse(
  courseId: string,
  input: CreateCourseReportInput,
): Promise<CourseReportDto> {
  const response = await apiClient.post<CourseReportApiResponse>(
    `/courses/${courseId}/report`,
    input,
  );
  if (!response.data.data?.report) {
    throw new Error("Course report response was empty");
  }
  return response.data.data.report;
}

export async function listTeacherCourses(): Promise<CourseSummaryDto[]> {
  const response = await apiClient.get<CourseCatalogApiResponse>("/teacher/courses");
  return response.data.data?.items ?? [];
}

export async function createTeacherCourse(input: CreateCourseInput): Promise<CourseDetailDto> {
  const response = await apiClient.post<CourseDetailApiResponse>("/teacher/courses", input);
  if (!response.data.data?.course) {
    throw new Error("Create course response was empty");
  }
  return response.data.data.course;
}

export async function getTeacherCourseDetail(courseId: string): Promise<CourseDetailDto> {
  const response = await apiClient.get<CourseDetailApiResponse>(`/teacher/courses/${courseId}`);
  if (!response.data.data?.course) {
    throw new Error("Teacher course detail response was empty");
  }
  return response.data.data.course;
}

export async function updateTeacherCourse(
  courseId: string,
  input: UpdateCourseInput,
): Promise<CourseDetailDto> {
  const response = await apiClient.patch<CourseDetailApiResponse>(
    `/teacher/courses/${courseId}`,
    input,
  );
  if (!response.data.data?.course) {
    throw new Error("Update course response was empty");
  }
  return response.data.data.course;
}

export async function updateTeacherCurriculum(
  courseId: string,
  input: UpdateCourseCurriculumInput,
): Promise<CourseDetailDto> {
  const response = await apiClient.put<CourseDetailApiResponse>(
    `/teacher/courses/${courseId}/curriculum`,
    input,
  );
  if (!response.data.data?.course) {
    throw new Error("Update curriculum response was empty");
  }
  return response.data.data.course;
}

export async function uploadTeacherThumbnail(
  courseId: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<CourseDetailDto> {
  const formData = new FormData();
  formData.append("file", file);
  const response = await apiClient.post<CourseDetailApiResponse>(
    `/teacher/courses/${courseId}/thumbnail`,
    formData,
    {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: (evt) => {
        if (!onProgress || !evt.total) return;
        onProgress(Math.min(100, Math.round((evt.loaded * 100) / evt.total)));
      },
    },
  );
  if (!response.data.data?.course) {
    throw new Error("Thumbnail upload response was empty");
  }
  return response.data.data.course;
}

export async function fetchTeacherCourseThumbnailBlob(courseId: string): Promise<Blob> {
  const response = await apiClient.get<Blob>(`/teacher/courses/${courseId}/thumbnail`, {
    responseType: "blob",
  });
  return response.data;
}

export async function removeTeacherThumbnail(courseId: string): Promise<CourseDetailDto> {
  const response = await apiClient.delete<CourseDetailApiResponse>(
    `/teacher/courses/${courseId}/thumbnail`,
  );
  if (!response.data.data?.course) {
    throw new Error("Remove thumbnail response was empty");
  }
  return response.data.data.course;
}

export async function uploadTeacherLessonMedia(
  courseId: string,
  lessonId: string,
  file: File,
): Promise<CourseDetailDto> {
  const formData = new FormData();
  formData.append("file", file);
  const response = await apiClient.post<CourseDetailApiResponse>(
    `/teacher/courses/${courseId}/lessons/${lessonId}/media`,
    formData,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  if (!response.data.data?.course) {
    throw new Error("Lesson media upload response was empty");
  }
  return response.data.data.course;
}

export async function submitTeacherCourse(courseId: string): Promise<CourseDetailDto> {
  const response = await apiClient.post<CourseDetailApiResponse>(
    `/teacher/courses/${courseId}/submit`,
    {},
  );
  if (!response.data.data?.course) {
    throw new Error("Submit course response was empty");
  }
  return response.data.data.course;
}

export async function listAdminCategories(): Promise<CategoryDto[]> {
  const response = await apiClient.get<CategoriesListApiResponse>("/admin/categories");
  return response.data.data?.categories ?? [];
}

export async function createAdminCategory(input: AdminCreateCategoryInput): Promise<CategoryDto> {
  const response = await apiClient.post<CategoryApiResponse>("/admin/categories", input);
  if (!response.data.data?.category) {
    throw new Error("Create category response was empty");
  }
  return response.data.data.category;
}

export async function updateAdminCategory(
  id: string,
  input: AdminUpdateCategoryInput,
): Promise<CategoryDto> {
  const response = await apiClient.patch<CategoryApiResponse>(`/admin/categories/${id}`, input);
  if (!response.data.data?.category) {
    throw new Error("Update category response was empty");
  }
  return response.data.data.category;
}

export async function deleteAdminCategory(
  id: string,
  reassignToId?: string,
): Promise<{
  deletedId: string;
  reassignedCoursesCount: number;
  reassignedToId: string | null;
}> {
  const response = await apiClient.delete<CategoryDeleteApiResponse>(`/admin/categories/${id}`, {
    params: reassignToId ? { reassignToId } : undefined,
  });
  if (!response.data.data) {
    throw new Error("Delete category response was empty");
  }
  return response.data.data;
}

export async function listAdminCourses(
  query: Partial<AdminCoursesQuery> = {},
): Promise<PaginatedResult<CourseSummaryDto>> {
  const response = await apiClient.get<CourseCatalogApiResponse>("/admin/courses", {
    params: query,
  });
  if (!response.data.data) {
    throw new Error("Admin courses list response was empty");
  }
  return response.data.data;
}

export async function getAdminCourseDetail(courseId: string): Promise<CourseDetailDto> {
  const response = await apiClient.get<CourseDetailApiResponse>(`/admin/courses/${courseId}`);
  if (!response.data.data?.course) {
    throw new Error("Admin course detail response was empty");
  }
  return response.data.data.course;
}

export async function moderateAdminCourse(
  courseId: string,
  input: AdminCourseModerationInput,
): Promise<CourseDetailDto> {
  const response = await apiClient.post<CourseDetailApiResponse>(
    `/admin/courses/${courseId}/moderate`,
    input,
  );
  if (!response.data.data?.course) {
    throw new Error("Course moderation response was empty");
  }
  return response.data.data.course;
}

export async function listAdminCourseReports(
  query: Partial<AdminCourseReportsQuery> = {},
): Promise<PaginatedResult<CourseReportDto>> {
  const response = await apiClient.get<AdminCourseReportsListApiResponse>("/admin/course-reports", {
    params: query,
  });
  if (!response.data.data) {
    throw new Error("Course reports list response was empty");
  }
  return response.data.data;
}

export async function resolveAdminCourseReport(
  reportId: string,
  input: AdminResolveCourseReportInput,
): Promise<CourseReportDto> {
  const response = await apiClient.patch<CourseReportApiResponse>(
    `/admin/course-reports/${reportId}`,
    input,
  );
  if (!response.data.data?.report) {
    throw new Error("Resolve report response was empty");
  }
  return response.data.data.report;
}
