import { changePasswordSchema, updateProfileSchema } from "@skillsphere/validation";
import { Router, type RequestHandler, type Router as ExpressRouter } from "express";
import multer from "multer";
import { requireAdmin, requireCapability } from "../../middleware/auth.middleware.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import { MAX_COURSE_THUMBNAIL_BYTES } from "../../utils/documentStorage.js";
import type { AuthService } from "../auth/auth.service.js";
import { UsersController } from "./users.controller.js";

const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_COURSE_THUMBNAIL_BYTES,
    files: 1,
  },
});

export function createUsersRouter(options: {
  authService: AuthService;
  requireAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  const controller = new UsersController(options.authService);

  router.get("/avatars/:storageKey", controller.getAvatar);
  router.get("/me", options.requireAuth, controller.getMe);
  router.patch(
    "/me",
    options.requireAuth,
    validateRequest({ body: updateProfileSchema }),
    controller.updateMe,
  );
  router.post(
    "/me/avatar",
    options.requireAuth,
    avatarUpload.single("avatar"),
    controller.uploadAvatar,
  );
  router.delete("/me/avatar", options.requireAuth, controller.removeAvatar);
  router.post(
    "/me/change-password",
    options.requireAuth,
    validateRequest({ body: changePasswordSchema }),
    controller.changePassword,
  );

  router.get(
    "/teacher-check",
    options.requireAuth,
    requireCapability("teacher"),
    controller.teacherCapabilityCheck,
  );
  router.get("/admin-check", options.requireAuth, requireAdmin(), controller.adminAccessCheck);

  return router;
}
