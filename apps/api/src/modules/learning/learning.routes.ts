import {
  enrollCourseSchema,
  submitAssessmentAttemptSchema,
  updateLessonProgressSchema,
  upsertAssessmentSchema,
} from "@skillsphere/validation";
import { Router, type RequestHandler, type Router as ExpressRouter } from "express";
import { requireCapability } from "../../middleware/auth.middleware.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import type { LearningController } from "./learning.controller.js";

export function createEnrollmentsRouter(options: {
  controller: LearningController;
  requireAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  router.get(
    "/me",
    options.requireAuth,
    requireCapability("learner"),
    options.controller.listMyEnrollments,
  );
  return router;
}

export function createCourseEnrollmentActionRouter(options: {
  controller: LearningController;
  requireAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  router.post(
    "/:courseId/enroll",
    options.requireAuth,
    requireCapability("learner"),
    validateRequest({ body: enrollCourseSchema }),
    options.controller.enrollInCourse,
  );
  return router;
}

export function createLearningRouter(options: {
  controller: LearningController;
  requireAuth: RequestHandler;
  optionalAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  const guardLearner = requireCapability("learner");

  router.get(
    "/dashboard",
    options.requireAuth,
    guardLearner,
    options.controller.getStudentDashboard,
  );
  router.get(
    "/courses/:courseId",
    options.requireAuth,
    guardLearner,
    options.controller.getCoursePlayer,
  );
  router.get(
    "/courses/:courseId/lessons/:lessonId/media",
    options.optionalAuth,
    options.controller.getLessonMedia,
  );
  router.patch(
    "/courses/:courseId/lessons/:lessonId/progress",
    options.requireAuth,
    guardLearner,
    validateRequest({ body: updateLessonProgressSchema }),
    options.controller.updateLessonProgress,
  );
  router.get(
    "/courses/:courseId/lessons/:lessonId/assessment",
    options.requireAuth,
    guardLearner,
    options.controller.getLearnerAssessment,
  );
  router.post(
    "/courses/:courseId/lessons/:lessonId/assessment/attempts",
    options.requireAuth,
    guardLearner,
    validateRequest({ body: submitAssessmentAttemptSchema }),
    options.controller.submitAssessmentAttempt,
  );

  return router;
}

export function createTeacherLearningRouter(options: {
  controller: LearningController;
  requireAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  const guardTeacher = requireCapability("teacher");

  router.get(
    "/:courseId/lessons/:lessonId/assessment",
    options.requireAuth,
    guardTeacher,
    options.controller.getTeacherAssessment,
  );
  router.put(
    "/:courseId/lessons/:lessonId/assessment",
    options.requireAuth,
    guardTeacher,
    validateRequest({ body: upsertAssessmentSchema }),
    options.controller.upsertTeacherAssessment,
  );
  router.get(
    "/:courseId/engagement",
    options.requireAuth,
    guardTeacher,
    options.controller.getCourseEngagement,
  );

  return router;
}

export function createCertificatesRouter(options: {
  controller: LearningController;
  requireAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  router.get("/me", options.requireAuth, options.controller.listMyCertificates);
  router.get("/verify/:certificateNumber", options.controller.verifyCertificate);
  router.get("/:certificateNumber/pdf", options.controller.downloadCertificatePdf);
  return router;
}
