import type {
  ApiResponse,
  CategoryDto,
  CourseDetailDto,
  CourseReportDto,
  CourseSummaryDto,
  PaginatedResult,
} from "@skillsphere/shared-types";
import { API_V1_PREFIX } from "./health.js";

export const CATEGORY_ENDPOINTS = {
  list: `${API_V1_PREFIX}/categories`,
} as const;

export const COURSE_ENDPOINTS = {
  list: `${API_V1_PREFIX}/courses`,
  detail: (slugOrId: string) => `${API_V1_PREFIX}/courses/${slugOrId}`,
  report: (courseId: string) => `${API_V1_PREFIX}/courses/${courseId}/report`,
  thumbnail: (storageKey: string) => `${API_V1_PREFIX}/courses/thumbnails/${storageKey}`,
} as const;

export const TEACHER_COURSE_ENDPOINTS = {
  list: `${API_V1_PREFIX}/teacher/courses`,
  create: `${API_V1_PREFIX}/teacher/courses`,
  detail: (courseId: string) => `${API_V1_PREFIX}/teacher/courses/${courseId}`,
  curriculum: (courseId: string) => `${API_V1_PREFIX}/teacher/courses/${courseId}/curriculum`,
  thumbnail: (courseId: string) => `${API_V1_PREFIX}/teacher/courses/${courseId}/thumbnail`,
  submit: (courseId: string) => `${API_V1_PREFIX}/teacher/courses/${courseId}/submit`,
} as const;

export const ADMIN_COURSE_ENDPOINTS = {
  categoriesList: `${API_V1_PREFIX}/admin/categories`,
  categoryCreate: `${API_V1_PREFIX}/admin/categories`,
  categoryUpdate: (id: string) => `${API_V1_PREFIX}/admin/categories/${id}`,
  categoryDelete: (id: string) => `${API_V1_PREFIX}/admin/categories/${id}`,
  coursesList: `${API_V1_PREFIX}/admin/courses`,
  courseDetail: (courseId: string) => `${API_V1_PREFIX}/admin/courses/${courseId}`,
  courseModerate: (courseId: string) => `${API_V1_PREFIX}/admin/courses/${courseId}/moderate`,
  reportsList: `${API_V1_PREFIX}/admin/course-reports`,
  reportResolve: (reportId: string) => `${API_V1_PREFIX}/admin/course-reports/${reportId}`,
} as const;

export type CategoriesListApiResponse = ApiResponse<{ categories: CategoryDto[] }>;
export type CategoryApiResponse = ApiResponse<{ category: CategoryDto }>;
export type CategoryDeleteApiResponse = ApiResponse<{
  deletedId: string;
  reassignedCoursesCount: number;
  reassignedToId: string | null;
}>;
export type CourseCatalogApiResponse = ApiResponse<PaginatedResult<CourseSummaryDto>>;
export type CourseDetailApiResponse = ApiResponse<{ course: CourseDetailDto }>;
export type CourseReportApiResponse = ApiResponse<{ report: CourseReportDto }>;
export type AdminCourseReportsListApiResponse = ApiResponse<PaginatedResult<CourseReportDto>>;
