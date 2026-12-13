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
  submitCourseSchema,
  updateCourseCurriculumSchema,
  updateCourseSchema,
} from "@skillsphere/validation";
import { Router, type RequestHandler, type Router as ExpressRouter } from "express";
import multer from "multer";
import {
  requireAnyPermission,
  requireCapability,
  requirePermission,
} from "../../middleware/auth.middleware.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import { MAX_COURSE_MEDIA_BYTES, MAX_COURSE_THUMBNAIL_BYTES } from "../../utils/documentStorage.js";
import type { CourseController } from "./course.controller.js";

const thumbnailUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_COURSE_THUMBNAIL_BYTES,
    files: 1,
  },
});

const lessonMediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_COURSE_MEDIA_BYTES,
    files: 1,
  },
});

export function createCategoriesRouter(options: { controller: CourseController }): ExpressRouter {
  const router: ExpressRouter = Router();
  router.get("/", options.controller.listPublicCategories);
  return router;
}

export function createPublicCoursesRouter(options: {
  controller: CourseController;
  requireAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();

  router.get(
    "/",
    validateRequest({ query: courseCatalogQuerySchema }),
    options.controller.listPublicCourses,
  );
  router.get("/thumbnails/:storageKey", options.controller.getPublicThumbnail);
  router.get("/:slugOrId", options.controller.getPublicCourseDetail);
  router.post(
    "/:courseId/report",
    options.requireAuth,
    validateRequest({ body: createCourseReportSchema }),
    options.controller.reportCourse,
  );

  return router;
}

export function createTeacherCoursesRouter(options: {
  controller: CourseController;
  requireAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  const guardTeacher = requireCapability("teacher");

  router.get("/", options.requireAuth, guardTeacher, options.controller.listTeacherCourses);
  router.post(
    "/",
    options.requireAuth,
    guardTeacher,
    validateRequest({ body: createCourseSchema }),
    options.controller.createCourseDraft,
  );
  router.get(
    "/:courseId",
    options.requireAuth,
    guardTeacher,
    options.controller.getTeacherCourseDetail,
  );
  router.patch(
    "/:courseId",
    options.requireAuth,
    guardTeacher,
    validateRequest({ body: updateCourseSchema }),
    options.controller.updateTeacherCourse,
  );
  router.put(
    "/:courseId/curriculum",
    options.requireAuth,
    guardTeacher,
    validateRequest({ body: updateCourseCurriculumSchema }),
    options.controller.updateTeacherCurriculum,
  );
  router.get(
    "/:courseId/thumbnail",
    options.requireAuth,
    guardTeacher,
    options.controller.getTeacherThumbnail,
  );
  router.post(
    "/:courseId/thumbnail",
    options.requireAuth,
    guardTeacher,
    thumbnailUpload.single("file"),
    options.controller.uploadTeacherThumbnail,
  );
  router.delete(
    "/:courseId/thumbnail",
    options.requireAuth,
    guardTeacher,
    options.controller.removeTeacherThumbnail,
  );
  router.post(
    "/:courseId/lessons/:lessonId/media",
    options.requireAuth,
    guardTeacher,
    lessonMediaUpload.single("file"),
    options.controller.uploadTeacherLessonMedia,
  );
  router.post(
    "/:courseId/submit",
    options.requireAuth,
    guardTeacher,
    validateRequest({ body: submitCourseSchema }),
    options.controller.submitTeacherCourse,
  );

  return router;
}

export function createAdminCategoriesRouter(options: {
  controller: CourseController;
  requireAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  const guardCategoryAdmin = requireAnyPermission(["courses:manage", "website:manage"]);

  router.get("/", options.requireAuth, guardCategoryAdmin, options.controller.listAdminCategories);
  router.post(
    "/",
    options.requireAuth,
    guardCategoryAdmin,
    validateRequest({ body: adminCreateCategorySchema }),
    options.controller.createCategoryAdmin,
  );
  router.patch(
    "/:id",
    options.requireAuth,
    guardCategoryAdmin,
    validateRequest({ body: adminUpdateCategorySchema }),
    options.controller.updateCategoryAdmin,
  );
  router.delete(
    "/:id",
    options.requireAuth,
    guardCategoryAdmin,
    validateRequest({ query: adminDeleteCategoryQuerySchema }),
    options.controller.deleteCategoryAdmin,
  );

  return router;
}

export function createAdminCoursesRouter(options: {
  controller: CourseController;
  requireAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  const guardAdmin = requirePermission("courses:manage");

  router.get(
    "/",
    options.requireAuth,
    guardAdmin,
    validateRequest({ query: adminCoursesQuerySchema }),
    options.controller.listCoursesAdmin,
  );
  router.get(
    "/:courseId",
    options.requireAuth,
    guardAdmin,
    options.controller.getCourseAdminDetail,
  );
  router.post(
    "/:courseId/moderate",
    options.requireAuth,
    guardAdmin,
    validateRequest({ body: adminCourseModerationSchema }),
    options.controller.moderateCourseAdmin,
  );

  return router;
}

export function createAdminCourseReportsRouter(options: {
  controller: CourseController;
  requireAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  const guardAdmin = requirePermission("courses:manage");

  router.get(
    "/",
    options.requireAuth,
    guardAdmin,
    validateRequest({ query: adminCourseReportsQuerySchema }),
    options.controller.listCourseReportsAdmin,
  );
  router.patch(
    "/:reportId",
    options.requireAuth,
    guardAdmin,
    validateRequest({ body: adminResolveCourseReportSchema }),
    options.controller.resolveCourseReportAdmin,
  );

  return router;
}
