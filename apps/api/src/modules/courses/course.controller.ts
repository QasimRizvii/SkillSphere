import {
  adminCourseModerationSchema,
  adminCourseReportsQuerySchema,
  adminCoursesQuerySchema,
  adminCreateCategorySchema,
  adminDeleteCategoryQuerySchema,
  adminResolveCourseReportSchema,
  adminUpdateCategorySchema,
  courseCatalogQuerySchema,
  createCourseReportSchema,
  createCourseSchema,
  updateCourseCurriculumSchema,
  updateCourseSchema,
} from "@skillsphere/validation";
import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/apiResponse.js";
import { AppError } from "../../utils/appError.js";
import type { CourseService } from "./course.service.js";

export class CourseController {
  constructor(private readonly courseService: CourseService) {}

  public listPublicCategories = async (_req: Request, res: Response): Promise<void> => {
    const categories = await this.courseService.listPublicCategories();
    sendSuccess(res, {
      statusCode: 200,
      message: "Categories retrieved",
      data: { categories },
    });
  };

  public listAdminCategories = async (_req: Request, res: Response): Promise<void> => {
    const categories = await this.courseService.listAdminCategories();
    sendSuccess(res, {
      statusCode: 200,
      message: "All categories retrieved",
      data: { categories },
    });
  };

  public createCategoryAdmin = async (req: Request, res: Response): Promise<void> => {
    const input = adminCreateCategorySchema.parse(req.body);
    const category = await this.courseService.createCategoryAdmin(req.auth!.userId, input);
    sendSuccess(res, {
      statusCode: 201,
      message: "Category created",
      data: { category },
    });
  };

  public updateCategoryAdmin = async (req: Request, res: Response): Promise<void> => {
    const id = String(req.params.id ?? "").trim();
    if (!id) throw new AppError("Category ID is required", 400, "VALIDATION_ERROR");
    const input = adminUpdateCategorySchema.parse(req.body);
    const category = await this.courseService.updateCategoryAdmin(id, req.auth!.userId, input);
    sendSuccess(res, {
      statusCode: 200,
      message: "Category updated",
      data: { category },
    });
  };

  public deleteCategoryAdmin = async (req: Request, res: Response): Promise<void> => {
    const id = String(req.params.id ?? "").trim();
    if (!id) throw new AppError("Category ID is required", 400, "VALIDATION_ERROR");
    const query = adminDeleteCategoryQuerySchema.parse(req.query);
    const result = await this.courseService.deleteCategoryAdmin(
      id,
      req.auth!.userId,
      query.reassignToId,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Category deleted",
      data: result,
    });
  };

  public listPublicCourses = async (req: Request, res: Response): Promise<void> => {
    const query = courseCatalogQuerySchema.parse(req.query);
    const result = await this.courseService.listPublicCourses(query);
    sendSuccess(res, {
      statusCode: 200,
      message: "Published courses retrieved",
      data: result,
    });
  };

  public getPublicCourseDetail = async (req: Request, res: Response): Promise<void> => {
    const slugOrId = String(req.params.slugOrId ?? "").trim();
    if (!slugOrId) throw new AppError("Course slug or ID is required", 400, "VALIDATION_ERROR");
    const course = await this.courseService.getPublicCourseDetail(slugOrId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Course details retrieved",
      data: { course },
    });
  };

  public getPublicThumbnail = async (req: Request, res: Response): Promise<void> => {
    const storageKey = String(req.params.storageKey ?? "").trim();
    if (!storageKey) throw new AppError("Thumbnail key is required", 400, "VALIDATION_ERROR");

    const file = await this.courseService.getPublicThumbnail(storageKey);
    res.setHeader("Content-Type", file.mimeType);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.status(200).send(file.buffer);
  };

  public reportCourse = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    if (!courseId) throw new AppError("Course ID is required", 400, "VALIDATION_ERROR");
    const input = createCourseReportSchema.parse(req.body);
    const report = await this.courseService.reportCourse(courseId, req.auth!.userId, input);
    sendSuccess(res, {
      statusCode: 201,
      message: "Course report submitted",
      data: { report },
    });
  };

  public listTeacherCourses = async (req: Request, res: Response): Promise<void> => {
    const courses = await this.courseService.listTeacherCourses(req.auth!.userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Teacher courses retrieved",
      data: {
        items: courses,
        pagination: {
          page: 1,
          limit: courses.length || 20,
          totalItems: courses.length,
          totalPages: courses.length ? 1 : 0,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      },
    });
  };

  public createCourseDraft = async (req: Request, res: Response): Promise<void> => {
    const input = createCourseSchema.parse(req.body);
    const course = await this.courseService.createCourseDraft(req.auth!.userId, input);
    sendSuccess(res, {
      statusCode: 201,
      message: "Course draft created",
      data: { course },
    });
  };

  public getTeacherCourseDetail = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    if (!courseId) throw new AppError("Course ID is required", 400, "VALIDATION_ERROR");
    const course = await this.courseService.getTeacherCourseDetail(courseId, req.auth!.userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Course retrieved",
      data: { course },
    });
  };

  public updateTeacherCourse = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    if (!courseId) throw new AppError("Course ID is required", 400, "VALIDATION_ERROR");
    const input = updateCourseSchema.parse(req.body);
    const course = await this.courseService.updateTeacherCourse(courseId, req.auth!.userId, input);
    sendSuccess(res, {
      statusCode: 200,
      message: "Course updated",
      data: { course },
    });
  };

  public updateTeacherCurriculum = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    if (!courseId) throw new AppError("Course ID is required", 400, "VALIDATION_ERROR");
    const input = updateCourseCurriculumSchema.parse(req.body);
    const course = await this.courseService.updateTeacherCurriculum(
      courseId,
      req.auth!.userId,
      input,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Course curriculum updated",
      data: { course },
    });
  };

  public uploadTeacherThumbnail = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    if (!courseId) throw new AppError("Course ID is required", 400, "VALIDATION_ERROR");
    const course = await this.courseService.uploadTeacherThumbnail(
      courseId,
      req.auth!.userId,
      req.file,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Course thumbnail uploaded",
      data: { course },
    });
  };

  public getTeacherThumbnail = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    if (!courseId) throw new AppError("Course ID is required", 400, "VALIDATION_ERROR");
    const result = await this.courseService.getTeacherCourseThumbnail(courseId, req.auth!.userId);
    res.setHeader("Content-Type", result.mimeType);
    res.setHeader("Cache-Control", "private, max-age=60");
    res.status(200).send(result.buffer);
  };

  public removeTeacherThumbnail = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    if (!courseId) throw new AppError("Course ID is required", 400, "VALIDATION_ERROR");
    const course = await this.courseService.removeTeacherThumbnail(courseId, req.auth!.userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Course thumbnail removed",
      data: { course },
    });
  };

  public uploadTeacherLessonMedia = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const lessonId = String(req.params.lessonId ?? "").trim();
    if (!courseId || !lessonId) {
      throw new AppError("Course ID and lesson ID are required", 400, "VALIDATION_ERROR");
    }
    const course = await this.courseService.uploadTeacherLessonMedia(
      courseId,
      lessonId,
      req.auth!.userId,
      req.file,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Lesson media uploaded",
      data: { course },
    });
  };

  public submitTeacherCourse = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    if (!courseId) throw new AppError("Course ID is required", 400, "VALIDATION_ERROR");
    const course = await this.courseService.submitTeacherCourse(courseId, req.auth!.userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Course submitted for review",
      data: { course },
    });
  };

  public listCoursesAdmin = async (req: Request, res: Response): Promise<void> => {
    const query = adminCoursesQuerySchema.parse(req.query);
    const result = await this.courseService.listCoursesAdmin(query);
    sendSuccess(res, {
      statusCode: 200,
      message: "Courses retrieved for moderation",
      data: result,
    });
  };

  public getCourseAdminDetail = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    if (!courseId) throw new AppError("Course ID is required", 400, "VALIDATION_ERROR");
    const course = await this.courseService.getCourseAdminDetail(courseId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Course inspection details retrieved",
      data: { course },
    });
  };

  public moderateCourseAdmin = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    if (!courseId) throw new AppError("Course ID is required", 400, "VALIDATION_ERROR");
    const input = adminCourseModerationSchema.parse(req.body);
    const course = await this.courseService.moderateCourseAdmin(courseId, req.auth!.userId, input);
    sendSuccess(res, {
      statusCode: 200,
      message: "Course moderation action applied",
      data: { course },
    });
  };

  public listCourseReportsAdmin = async (req: Request, res: Response): Promise<void> => {
    const query = adminCourseReportsQuerySchema.parse(req.query);
    const result = await this.courseService.listCourseReportsAdmin(query);
    sendSuccess(res, {
      statusCode: 200,
      message: "Course reports retrieved",
      data: result,
    });
  };

  public resolveCourseReportAdmin = async (req: Request, res: Response): Promise<void> => {
    const reportId = String(req.params.reportId ?? "").trim();
    if (!reportId) throw new AppError("Report ID is required", 400, "VALIDATION_ERROR");
    const input = adminResolveCourseReportSchema.parse(req.body);
    const report = await this.courseService.resolveCourseReportAdmin(
      reportId,
      req.auth!.userId,
      input,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Course report updated",
      data: { report },
    });
  };
}
