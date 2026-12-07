import {
  adminReviewActionSchema,
  adminTeacherApplicationsQuerySchema,
  submitTeacherApplicationSchema,
  upsertTeacherApplicationSchema,
} from "@skillsphere/validation";
import { Router, type RequestHandler, type Router as ExpressRouter } from "express";
import multer from "multer";
import { requireCapability, requirePermission } from "../../middleware/auth.middleware.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import { MAX_VERIFICATION_FILE_BYTES } from "../../utils/documentStorage.js";
import type { TeacherController } from "./teacher.controller.js";

const documentUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_VERIFICATION_FILE_BYTES,
    files: 1,
  },
});

export function createTeacherApplicationsRouter(options: {
  controller: TeacherController;
  requireAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();

  router.get("/me", options.requireAuth, options.controller.getMyApplication);
  router.put(
    "/me",
    options.requireAuth,
    validateRequest({ body: upsertTeacherApplicationSchema }),
    options.controller.upsertMyApplication,
  );
  router.post(
    "/me/documents",
    options.requireAuth,
    documentUpload.single("file"),
    options.controller.uploadDocument,
  );
  router.delete(
    "/me/documents/:documentId",
    options.requireAuth,
    options.controller.removeDocument,
  );
  router.post(
    "/me/submit",
    options.requireAuth,
    validateRequest({ body: submitTeacherApplicationSchema }),
    options.controller.submitMyApplication,
  );
  router.get(
    "/:id/documents/:documentId",
    options.requireAuth,
    options.controller.downloadDocument,
  );

  return router;
}

export function createTeachersRouter(options: {
  controller: TeacherController;
  requireAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();

  router.get(
    "/me/profile",
    options.requireAuth,
    requireCapability("teacher"),
    options.controller.getMyTeacherProfile,
  );
  router.get("/:userId/profile", options.controller.getPublicTeacherProfile);

  return router;
}

export function createAdminTeacherApplicationsRouter(options: {
  controller: TeacherController;
  requireAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  const guardAdmin = requirePermission("teachers:manage");

  router.get(
    "/",
    options.requireAuth,
    guardAdmin,
    validateRequest({ query: adminTeacherApplicationsQuerySchema }),
    options.controller.listApplicationsAdmin,
  );
  router.get("/:id", options.requireAuth, guardAdmin, options.controller.getApplicationAdmin);
  router.post(
    "/:id/review",
    options.requireAuth,
    guardAdmin,
    validateRequest({ body: adminReviewActionSchema }),
    options.controller.reviewApplicationAdmin,
  );

  return router;
}
