import {
  forgotPasswordSchema,
  loginSchema,
  mfaDisableSchema,
  mfaVerifyCodeSchema,
  objectIdSchema,
  registerSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from "@skillsphere/validation";
import { Router, type RequestHandler, type Router as ExpressRouter } from "express";
import { z } from "zod";
import { authRateLimiter } from "../../middleware/rateLimiter.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import { AuthController } from "./auth.controller.js";
import type { AuthService } from "./auth.service.js";

const sessionParamsSchema = z.object({
  sessionId: objectIdSchema,
});

export function createAuthRouter(options: {
  authService: AuthService;
  requireAuth: RequestHandler;
  authLimiter?: RequestHandler;
}): ExpressRouter {
  const router: ExpressRouter = Router();
  const controller = new AuthController(options.authService);
  const limiter = options.authLimiter ?? authRateLimiter;

  router.post("/register", limiter, validateRequest({ body: registerSchema }), controller.register);
  router.post("/login", limiter, validateRequest({ body: loginSchema }), controller.login);
  router.post("/refresh", limiter, controller.refresh);
  router.post("/logout", controller.logout);
  router.post("/logout-all", options.requireAuth, controller.logoutAll);

  router.get("/me", options.requireAuth, controller.me);
  router.post("/mfa/setup", options.requireAuth, controller.setupMfa);
  router.post(
    "/mfa/enable",
    options.requireAuth,
    validateRequest({ body: mfaVerifyCodeSchema }),
    controller.enableMfa,
  );
  router.post(
    "/mfa/disable",
    options.requireAuth,
    validateRequest({ body: mfaDisableSchema }),
    controller.disableMfa,
  );
  router.get("/sessions", options.requireAuth, controller.listSessions);
  router.delete("/sessions/others", options.requireAuth, controller.revokeOtherSessions);
  router.delete(
    "/sessions/:sessionId",
    options.requireAuth,
    validateRequest({ params: sessionParamsSchema }),
    controller.revokeSession,
  );

  router.post(
    "/verify-email",
    limiter,
    validateRequest({ body: verifyEmailSchema }),
    controller.verifyEmail,
  );
  router.post(
    "/resend-verification",
    limiter,
    validateRequest({ body: resendVerificationSchema }),
    controller.resendVerification,
  );
  router.post(
    "/forgot-password",
    limiter,
    validateRequest({ body: forgotPasswordSchema }),
    controller.forgotPassword,
  );
  router.post(
    "/reset-password",
    limiter,
    validateRequest({ body: resetPasswordSchema }),
    controller.resetPassword,
  );

  return router;
}
