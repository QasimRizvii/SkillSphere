import { Router, type RequestHandler, type Router as ExpressRouter } from "express";
import multer from "multer";
import { requireAnyPermission, requirePermission } from "../../middleware/auth.middleware.js";
import { authRateLimiter } from "../../middleware/rateLimiter.js";
import type { AdminController } from "./admin.controller.js";

const thumbnailUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const lessonMediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

export function createPlatformRouter(options: { controller: AdminController }): ExpressRouter {
  const router: ExpressRouter = Router();
  router.get("/config", options.controller.getPublicConfig);
  return router;
}

export function createContactRouter(options: {
  controller: AdminController;
  limiter?: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  router.post("/", options.limiter ?? authRateLimiter, options.controller.submitContact);
  return router;
}

export function createAdminRouter(options: {
  controller: AdminController;
  requireAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();

  const guardAnalytics = requirePermission("analytics:read");
  const guardCourses = requirePermission("courses:manage");
  const guardStudents = requirePermission("students:manage");
  const guardTeachers = requirePermission("teachers:manage");
  const guardFeatures = requirePermission("features:manage");
  const guardAi = requirePermission("ai:manage");
  const guardCoupons = requireAnyPermission(["finance:manage", "marketing:manage"]);
  const guardFinance = requirePermission("finance:manage");
  const guardMarketing = requirePermission("marketing:manage");
  const guardWebsite = requirePermission("website:manage");
  const guardSettings = requirePermission("settings:manage");
  const guardSecurity = requirePermission("security:manage");
  const guardSystem = requirePermission("system:manage");

  router.use(options.requireAuth);

  // Dashboard Overview & Interactive Chart Series
  router.get("/overview", guardAnalytics, options.controller.getOverview);

  // Course Studio & Lifecycle Management (moderation + list handled seamlessly with courseRoutes too)
  router.post("/courses", guardCourses, options.controller.createCourse);
  router.patch("/courses/:courseId", guardCourses, options.controller.updateCourse);
  router.patch(
    "/courses/:courseId/discount",
    guardCourses,
    options.controller.updateCourseDiscount,
  );
  router.put("/courses/:courseId/curriculum", guardCourses, options.controller.updateCurriculum);
  router.get("/courses/:courseId/thumbnail", guardCourses, options.controller.getThumbnail);
  router.post(
    "/courses/:courseId/thumbnail",
    guardCourses,
    thumbnailUpload.single("thumbnail"),
    options.controller.uploadThumbnail,
  );
  router.delete("/courses/:courseId/thumbnail", guardCourses, options.controller.removeThumbnail);
  router.post(
    "/courses/:courseId/lessons/:lessonId/media",
    guardCourses,
    lessonMediaUpload.single("media"),
    options.controller.uploadLessonMedia,
  );
  router.get(
    "/courses/:courseId/lessons/:lessonId/assessment",
    guardCourses,
    options.controller.getAssessment,
  );
  router.put(
    "/courses/:courseId/lessons/:lessonId/assessment",
    guardCourses,
    options.controller.upsertAssessment,
  );
  router.get(
    "/courses/:courseId/lessons/:lessonId/assignment",
    guardCourses,
    options.controller.getAssignment,
  );
  router.put(
    "/courses/:courseId/lessons/:lessonId/assignment",
    guardCourses,
    options.controller.upsertAssignment,
  );
  router.post("/courses/:courseId/publish", guardCourses, options.controller.publishCourse);
  router.post("/courses/:courseId/unpublish", guardCourses, options.controller.unpublishCourse);
  router.post("/courses/:courseId/archive", guardCourses, options.controller.archiveCourse);
  router.post("/courses/:courseId/restore", guardCourses, options.controller.restoreCourseToDraft);
  router.delete("/courses/:courseId", guardCourses, options.controller.deleteCourse);

  // Students, Users, Admins & Access Control
  router.get("/users", guardStudents, options.controller.listUsers);
  router.get("/users/:userId", guardStudents, options.controller.getUserDetail);
  router.patch("/users/:userId/status", guardStudents, options.controller.updateUserStatus);
  router.patch(
    "/users/:userId/enrollments/:enrollmentId/status",
    guardStudents,
    options.controller.updateUserEnrollmentStatus,
  );
  router.patch(
    "/users/:userId/enrollments/:enrollmentId",
    guardStudents,
    options.controller.updateUserEnrollmentStatus,
  );
  router.patch("/users/:userId/role", guardSecurity, options.controller.updateUserRole);
  router.post("/admins", guardSecurity, options.controller.createAdminAccount);
  router.patch("/users/:userId/ai-quota", guardAi, options.controller.updateUserAiQuota);
  router.delete("/users/:userId", guardSecurity, options.controller.deleteUserAccount);
  router.delete(
    "/users/:userId/sessions/:sessionId",
    guardSecurity,
    options.controller.revokeUserSession,
  );
  router.post(
    "/users/:userId/sessions/revoke",
    guardSecurity,
    options.controller.revokeAllUserSessions,
  );
  router.post("/users/:userId/logout-all", guardSecurity, options.controller.revokeAllUserSessions);

  // Teachers Directory & Custom Revenue Share
  router.get("/teachers", guardTeachers, options.controller.listTeachersDirectory);
  router.patch(
    "/teachers/:profileId/commission",
    guardTeachers,
    options.controller.updateTeacherCommission,
  );

  // Certificates Governance
  router.get("/certificates", guardStudents, options.controller.listCertificates);
  router.patch(
    "/certificates/:certificateNumber/status",
    guardStudents,
    options.controller.updateCertificateStatus,
  );
  router.patch(
    "/certificates/:certificateNumber",
    guardStudents,
    options.controller.updateCertificateStatus,
  );

  // Feature Flags Management
  router.get("/feature-flags", guardFeatures, options.controller.listFeatureFlags);
  router.patch("/feature-flags/:key", guardFeatures, options.controller.updateFeatureFlag);

  // AI Operations & Usage Analytics
  router.get("/ai/overview", guardAi, options.controller.getAiOverview);

  // Coupons & Marketing Campaigns
  router.get("/coupons", guardCoupons, options.controller.listCoupons);
  router.post("/coupons", guardCoupons, options.controller.createCoupon);
  router.patch("/coupons/:couponId", guardCoupons, options.controller.updateCoupon);
  router.delete("/coupons/:couponId", guardCoupons, options.controller.deleteCoupon);

  router.get("/marketing/campaigns", guardMarketing, options.controller.listMarketingCampaigns);
  router.post("/marketing/campaigns", guardMarketing, options.controller.createMarketingCampaign);
  router.patch(
    "/marketing/campaigns/:campaignId",
    guardMarketing,
    options.controller.updateMarketingCampaign,
  );
  router.delete(
    "/marketing/campaigns/:campaignId",
    guardMarketing,
    options.controller.deleteMarketingCampaign,
  );

  // Broadcast Notifications
  router.get("/notifications", guardMarketing, options.controller.listRecentBroadcasts);
  router.post("/notifications", guardMarketing, options.controller.broadcastNotification);
  router.get("/notifications/recent", guardMarketing, options.controller.listRecentBroadcasts);
  router.post("/notifications/broadcast", guardMarketing, options.controller.broadcastNotification);

  // Website Management: CMS, SEO, Static Pages & Contact Inbox
  router.get("/cms", guardWebsite, options.controller.getCmsState);
  router.put("/cms", guardWebsite, options.controller.updateCmsDraft);
  router.put("/cms/draft", guardWebsite, options.controller.updateCmsDraft);
  router.post("/cms/publish", guardWebsite, options.controller.publishCms);
  router.get("/contact-submissions", guardWebsite, options.controller.listContactSubmissions);
  router.patch(
    "/contact-submissions/:id",
    guardWebsite,
    options.controller.updateContactSubmission,
  );

  // Institutional Leads (Finance / B2B)
  router.get(
    "/institutional-inquiries",
    guardFinance,
    options.controller.listInstitutionalInquiries,
  );
  router.patch(
    "/institutional-inquiries/:id",
    guardFinance,
    options.controller.updateInstitutionalInquiry,
  );

  // Platform Settings
  router.get("/settings", guardSettings, options.controller.getSettings);
  router.patch("/settings", guardSettings, options.controller.updateSettings);

  // Security & Immutable Audit Logs
  router.get("/audit-logs", guardSecurity, options.controller.listAuditLogs);

  // System Health & Read-Only Database / Storage Diagnostics
  router.get("/system/health", guardSystem, options.controller.getSystemHealth);

  return router;
}
