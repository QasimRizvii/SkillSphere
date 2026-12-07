import {
  aiInsightsQuerySchema,
  aiTutorChatSchema,
  assessmentAssistSchema,
  explainTopicSchema,
  generateQuizDraftSchema,
  generateRoadmapSchema,
} from "@skillsphere/validation";
import { Router, type RequestHandler, type Router as ExpressRouter } from "express";
import { requireCapability, requirePermission } from "../../middleware/auth.middleware.js";
import { aiRateLimiter } from "../../middleware/rateLimiter.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import type { AiController } from "./ai.controller.js";

export function createAiRouter(options: {
  controller: AiController;
  requireAuth: RequestHandler;
  limiter?: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  const guardLearner = requireCapability("learner");
  const rateLimitMiddleware = options.limiter ?? aiRateLimiter;

  router.get("/quota", options.requireAuth, guardLearner, options.controller.getQuota);

  router.post(
    "/tutor/chat",
    options.requireAuth,
    guardLearner,
    rateLimitMiddleware,
    validateRequest({ body: aiTutorChatSchema }),
    options.controller.tutorChat,
  );

  router.post(
    "/roadmaps",
    options.requireAuth,
    guardLearner,
    rateLimitMiddleware,
    validateRequest({ body: generateRoadmapSchema }),
    options.controller.generateRoadmap,
  );

  router.get("/roadmaps/me", options.requireAuth, guardLearner, options.controller.listMyRoadmaps);

  router.post(
    "/topics/explain",
    options.requireAuth,
    guardLearner,
    rateLimitMiddleware,
    validateRequest({ body: explainTopicSchema }),
    options.controller.explainTopic,
  );

  router.post(
    "/assessments/assist",
    options.requireAuth,
    guardLearner,
    rateLimitMiddleware,
    validateRequest({ body: assessmentAssistSchema }),
    options.controller.assessmentAssist,
  );

  router.get(
    "/recommendations",
    options.requireAuth,
    guardLearner,
    rateLimitMiddleware,
    options.controller.getRecommendations,
  );

  router.get(
    "/insights",
    options.requireAuth,
    guardLearner,
    rateLimitMiddleware,
    validateRequest({ query: aiInsightsQuerySchema }),
    options.controller.getInsights,
  );

  return router;
}

export function createTeacherAiRouter(options: {
  controller: AiController;
  requireAuth: RequestHandler;
  limiter?: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  const guardTeacher = requireCapability("teacher");
  const rateLimitMiddleware = options.limiter ?? aiRateLimiter;

  router.post(
    "/generate-quiz",
    options.requireAuth,
    guardTeacher,
    rateLimitMiddleware,
    validateRequest({ body: generateQuizDraftSchema }),
    options.controller.generateQuizDraft,
  );

  return router;
}

export function createAdminAiRouter(options: {
  controller: AiController;
  requireAuth: RequestHandler;
  limiter?: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  const guardCourses = requirePermission("courses:manage");
  const rateLimitMiddleware = options.limiter ?? aiRateLimiter;

  router.post(
    "/generate-quiz",
    options.requireAuth,
    guardCourses,
    rateLimitMiddleware,
    validateRequest({ body: generateQuizDraftSchema }),
    options.controller.generateQuizDraft,
  );

  return router;
}
