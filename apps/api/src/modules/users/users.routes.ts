import { changePasswordSchema, updateProfileSchema } from "@skillsphere/validation";
import { Router, type RequestHandler, type Router as ExpressRouter } from "express";
import { requireAdmin, requireCapability } from "../../middleware/auth.middleware.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import type { AuthService } from "../auth/auth.service.js";
import { UsersController } from "./users.controller.js";

export function createUsersRouter(options: {
  authService: AuthService;
  requireAuth: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  const controller = new UsersController(options.authService);

  router.get("/me", options.requireAuth, controller.getMe);
  router.patch(
    "/me",
    options.requireAuth,
    validateRequest({ body: updateProfileSchema }),
    controller.updateMe,
  );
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
