import {
  createAnnouncementSchema,
  createCommunityReportSchema,
  createConversationSchema,
  createDiscussionReplySchema,
  createDiscussionThreadSchema,
  createLiveSessionSchema,
  liveSessionListQuerySchema,
  resolveCommunityReportSchema,
  sendMessageSchema,
  updateLiveSessionSchema,
  updateLiveSessionStatusSchema,
  upsertCourseReviewSchema,
} from "@skillsphere/validation";
import { Router, type RequestHandler, type Router as ExpressRouter } from "express";
import { requireCapability, requirePermission } from "../../middleware/auth.middleware.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import type { CommunityController } from "./community.controller.js";

export function createLiveSessionsRouter(options: {
  controller: CommunityController;
  requireAuth: RequestHandler;
  optionalAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  router.get(
    "/",
    options.optionalAuth,
    validateRequest({ query: liveSessionListQuerySchema }),
    options.controller.listLiveSessions,
  );
  router.post(
    "/:sessionId/register",
    options.requireAuth,
    options.controller.registerForLiveSession,
  );
  router.delete(
    "/:sessionId/register",
    options.requireAuth,
    options.controller.cancelLiveRegistration,
  );
  router.post("/:sessionId/join", options.requireAuth, options.controller.joinLiveSession);
  return router;
}

export function createTeacherLiveSessionsRouter(options: {
  controller: CommunityController;
  requireAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  const guardTeacher = requireCapability("teacher");

  router.get("/", options.requireAuth, guardTeacher, options.controller.listTeacherLiveSessions);
  router.post(
    "/",
    options.requireAuth,
    guardTeacher,
    validateRequest({ body: createLiveSessionSchema }),
    options.controller.createLiveSession,
  );
  router.patch(
    "/:sessionId",
    options.requireAuth,
    guardTeacher,
    validateRequest({ body: updateLiveSessionSchema }),
    options.controller.updateLiveSession,
  );
  router.post(
    "/:sessionId/status",
    options.requireAuth,
    guardTeacher,
    validateRequest({ body: updateLiveSessionStatusSchema }),
    options.controller.updateLiveSessionStatus,
  );
  router.get(
    "/:sessionId/attendance",
    options.requireAuth,
    guardTeacher,
    options.controller.getLiveSessionAttendance,
  );

  return router;
}

export function createConversationsRouter(options: {
  controller: CommunityController;
  requireAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();

  router.get("/", options.requireAuth, options.controller.listConversations);
  router.post(
    "/",
    options.requireAuth,
    validateRequest({ body: createConversationSchema }),
    options.controller.createOrOpenConversation,
  );
  router.get(
    "/:conversationId/messages",
    options.requireAuth,
    options.controller.getConversationMessages,
  );
  router.post(
    "/:conversationId/messages",
    options.requireAuth,
    validateRequest({ body: sendMessageSchema }),
    options.controller.sendMessage,
  );
  router.patch(
    "/:conversationId/read",
    options.requireAuth,
    options.controller.markConversationRead,
  );

  return router;
}

export function createCourseCommunityRouter(options: {
  controller: CommunityController;
  requireAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();

  router.get(
    "/:courseId/discussions",
    options.requireAuth,
    options.controller.listCourseDiscussions,
  );
  router.post(
    "/:courseId/discussions",
    options.requireAuth,
    validateRequest({ body: createDiscussionThreadSchema }),
    options.controller.createCourseDiscussion,
  );
  router.post(
    "/:courseId/discussions/:threadId/replies",
    options.requireAuth,
    validateRequest({ body: createDiscussionReplySchema }),
    options.controller.replyToDiscussion,
  );
  router.get("/:courseId/reviews", options.controller.listCourseReviews);
  router.post(
    "/:courseId/reviews",
    options.requireAuth,
    validateRequest({ body: upsertCourseReviewSchema }),
    options.controller.upsertCourseReview,
  );

  return router;
}

export function createTeacherCourseAnnouncementsRouter(options: {
  controller: CommunityController;
  requireAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  router.post(
    "/:courseId/announcements",
    options.requireAuth,
    requireCapability("teacher"),
    validateRequest({ body: createAnnouncementSchema }),
    options.controller.postCourseAnnouncement,
  );
  return router;
}

export function createNotificationsRouter(options: {
  controller: CommunityController;
  requireAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  router.get("/", options.requireAuth, options.controller.listNotifications);
  router.patch("/read-all", options.requireAuth, options.controller.markAllNotificationsRead);
  router.patch("/:id/read", options.requireAuth, options.controller.markNotificationRead);
  return router;
}

export function createCommunityReportsRouter(options: {
  controller: CommunityController;
  requireAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  router.post(
    "/reports",
    options.requireAuth,
    validateRequest({ body: createCommunityReportSchema }),
    options.controller.createCommunityReport,
  );
  return router;
}

export function createAdminCommunityReportsRouter(options: {
  controller: CommunityController;
  requireAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  const guardAdmin = requirePermission("courses:manage");

  router.get("/", options.requireAuth, guardAdmin, options.controller.listCommunityReports);
  router.patch(
    "/:reportId",
    options.requireAuth,
    guardAdmin,
    validateRequest({ body: resolveCommunityReportSchema }),
    options.controller.resolveCommunityReport,
  );

  return router;
}
