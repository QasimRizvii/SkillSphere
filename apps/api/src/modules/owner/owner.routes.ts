import { Router, type RequestHandler, type Router as ExpressRouter } from "express";
import multer from "multer";
import { requireAdmin, requireOwner } from "../../middleware/auth.middleware.js";
import { authRateLimiter } from "../../middleware/rateLimiter.js";
import type { OwnerController } from "./owner.controller.js";

const thumbnailUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const lessonMediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

export function createPlatformRouter(options: { controller: OwnerController }): ExpressRouter {
  const router: ExpressRouter = Router();
  router.get("/config", options.controller.getPublicConfig);
  return router;
}

export function createContactRouter(options: {
  controller: OwnerController;
  limiter?: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  router.post("/", options.limiter ?? authRateLimiter, options.controller.submitContact);
  return router;
}

export function createOwnerRouter(options: {
  controller: OwnerController;
  requireAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  const guardAdmin = requireAdmin();
  const guardOwner = requireOwner();

  router.use(options.requireAuth);

  // Analytics overview (Admin & Owner)
  router.get("/overview", guardAdmin, options.controller.getOverview);

  // Full course management (Admin & Owner; permanent deletion restricted to Owner)
  router.get("/courses", guardAdmin, options.controller.listCourses);
  router.get("/courses/:courseId", guardAdmin, options.controller.getCourseDetail);
  router.post("/courses", guardAdmin, options.controller.createCourse);
  router.patch("/courses/:courseId", guardAdmin, options.controller.updateCourse);
  router.put("/courses/:courseId/curriculum", guardAdmin, options.controller.updateCurriculum);
  router.post(
    "/courses/:courseId/thumbnail",
    guardAdmin,
    thumbnailUpload.single("thumbnail"),
    options.controller.uploadThumbnail,
  );
  router.post(
    "/courses/:courseId/lessons/:lessonId/media",
    guardAdmin,
    lessonMediaUpload.single("media"),
    options.controller.uploadLessonMedia,
  );
  router.get(
    "/courses/:courseId/lessons/:lessonId/assessment",
    guardAdmin,
    options.controller.getAssessment,
  );
  router.put(
    "/courses/:courseId/lessons/:lessonId/assessment",
    guardAdmin,
    options.controller.upsertAssessment,
  );
  router.post("/courses/:courseId/publish", guardAdmin, options.controller.publishCourse);
  router.post("/courses/:courseId/unpublish", guardAdmin, options.controller.unpublishCourse);
  router.post("/courses/:courseId/archive", guardAdmin, options.controller.archiveCourse);
  router.post("/courses/:courseId/restore", guardAdmin, options.controller.restoreCourseToDraft);
  router.delete("/courses/:courseId", guardOwner, options.controller.deleteCourse);

  // Users, Students & Teachers (Read for Admin/Owner; Suspension, Role, Sessions & Enrollment changes strictly Owner)
  router.get("/users", guardAdmin, options.controller.listUsers);
  router.get("/users/:userId", guardAdmin, options.controller.getUserDetail);
  router.patch("/users/:userId/status", guardOwner, options.controller.updateUserStatus);
  router.patch("/users/:userId/role", guardOwner, options.controller.updateUserRole);
  router.delete(
    "/users/:userId/sessions/:sessionId",
    guardOwner,
    options.controller.revokeUserSession,
  );
  router.post("/users/:userId/logout-all", guardOwner, options.controller.revokeAllUserSessions);
  router.patch(
    "/users/:userId/enrollments/:enrollmentId",
    guardOwner,
    options.controller.updateUserEnrollmentStatus,
  );
  router.delete(
    "/users/:userId/sessions/:sessionId",
    guardOwner,
    options.controller.revokeUserSession,
  );
  router.post("/users/:userId/logout-all", guardOwner, options.controller.revokeAllUserSessions);
  router.patch(
    "/users/:userId/enrollments/:enrollmentId",
    guardOwner,
    options.controller.updateUserEnrollmentStatus,
  );

  // Certificates (Read for Admin/Owner; Revoke/Restore strictly Owner)
  router.get("/certificates", guardAdmin, options.controller.listCertificates);
  router.patch(
    "/certificates/:certificateNumber",
    guardOwner,
    options.controller.updateCertificateStatus,
  );

  // Support inbox & institutional leads (Admin & Owner)
  router.get("/contact-submissions", guardAdmin, options.controller.listContactSubmissions);
  router.patch("/contact-submissions/:id", guardAdmin, options.controller.updateContactSubmission);
  router.get("/institutional-inquiries", guardAdmin, options.controller.listInstitutionalInquiries);
  router.patch(
    "/institutional-inquiries/:id",
    guardAdmin,
    options.controller.updateInstitutionalInquiry,
  );

  // CMS (Draft editable by Admin/Owner; Publish strictly Owner)
  router.get("/cms", guardAdmin, options.controller.getCmsState);
  router.put("/cms/draft", guardAdmin, options.controller.updateCmsDraft);
  router.post("/cms/publish", guardOwner, options.controller.publishCms);

  // Platform Settings, Broadcast Notifications & Immutable Audit Logs (Strictly Owner only)
  router.get("/settings", guardOwner, options.controller.getSettings);
  router.patch("/settings", guardOwner, options.controller.updateSettings);
  router.get("/notifications/recent", guardOwner, options.controller.listRecentBroadcasts);
  router.post("/notifications/broadcast", guardOwner, options.controller.broadcastNotification);
  router.get("/notifications/recent", guardOwner, options.controller.listRecentBroadcasts);
  router.post("/notifications/broadcast", guardOwner, options.controller.broadcastNotification);
  router.get("/audit-logs", guardOwner, options.controller.listAuditLogs);

  return router;
}
