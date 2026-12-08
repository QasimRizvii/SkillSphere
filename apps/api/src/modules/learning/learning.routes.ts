import {
  enrollCourseSchema,
  gradeAssignmentSubmissionSchema,
  submitAssessmentAttemptSchema,
  updateLessonProgressSchema,
  upsertAssessmentSchema,
  upsertAssignmentSchema,
} from "@skillsphere/validation";
import { Router, type RequestHandler, type Router as ExpressRouter } from "express";
import multer from "multer";
import { requireCapability } from "../../middleware/auth.middleware.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import { MAX_ASSIGNMENT_FILE_BYTES } from "../../utils/documentStorage.js";
import type { LearningController } from "./learning.controller.js";

const assignmentUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_ASSIGNMENT_FILE_BYTES,
    files: 1,
  },
});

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
  router.get(
    "/courses/:courseId/lessons/:lessonId/assignment",
    options.requireAuth,
    guardLearner,
    options.controller.getLearnerAssignment,
  );
  router.post(
    "/courses/:courseId/lessons/:lessonId/assignment/submit",
    options.requireAuth,
    guardLearner,
    assignmentUpload.single("file"),
    options.controller.submitLearnerAssignment,
  );
  router.get(
    "/courses/:courseId/lessons/:lessonId/assignment/submission/attachment",
    options.requireAuth,
    guardLearner,
    options.controller.getLearnerAssignmentAttachment,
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
    "/:courseId/lessons/:lessonId/assignment",
    options.requireAuth,
    guardTeacher,
    options.controller.getTeacherAssignment,
  );
  router.put(
    "/:courseId/lessons/:lessonId/assignment",
    options.requireAuth,
    guardTeacher,
    validateRequest({ body: upsertAssignmentSchema }),
    options.controller.upsertTeacherAssignment,
  );
  router.get(
    "/:courseId/assignments/submissions",
    options.requireAuth,
    guardTeacher,
    options.controller.listTeacherAssignmentSubmissions,
  );
  router.patch(
    "/:courseId/assignments/submissions/:submissionId/grade",
    options.requireAuth,
    guardTeacher,
    validateRequest({ body: gradeAssignmentSubmissionSchema }),
    options.controller.gradeTeacherAssignmentSubmission,
  );
  router.get(
    "/:courseId/assignments/submissions/:submissionId/attachment",
    options.requireAuth,
    guardTeacher,
    options.controller.getTeacherAssignmentSubmissionAttachment,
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
