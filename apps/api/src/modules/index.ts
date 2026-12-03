import { Router, type RequestHandler, type Router as ExpressRouter } from "express";
import { createAuthMiddleware } from "../middleware/auth.middleware.js";
import type { DocumentStorageProvider } from "../utils/documentStorage.js";
import type { AuthNotificationSender } from "./auth/auth.mailer.js";
import type { IAuthRepository } from "./auth/auth.repository.js";
import { createAuthRouter } from "./auth/auth.routes.js";
import { AuthService } from "./auth/auth.service.js";
import { healthRouter } from "./health/health.routes.js";
import { TeacherController } from "./teachers/teacher.controller.js";
import type { ITeacherRepository } from "./teachers/teacher.repository.js";
import {
  createAdminTeacherApplicationsRouter,
  createTeacherApplicationsRouter,
  createTeachersRouter,
} from "./teachers/teacher.routes.js";
import { TeacherService } from "./teachers/teacher.service.js";
import { createUsersRouter } from "./users/users.routes.js";

export interface ApiV1Dependencies {
  authRepository: IAuthRepository;
  authNotifier: AuthNotificationSender;
  teacherRepository: ITeacherRepository;
  documentStorage: DocumentStorageProvider;
  authLimiter?: RequestHandler;
}

export function createApiV1Router(deps: ApiV1Dependencies): ExpressRouter {
  const router: ExpressRouter = Router();
  const authService = new AuthService(deps.authRepository, deps.authNotifier);
  const teacherService = new TeacherService(
    deps.teacherRepository,
    deps.authRepository,
    deps.documentStorage,
    deps.authNotifier,
  );
  const teacherController = new TeacherController(teacherService);
  const requireAuth = createAuthMiddleware(deps.authRepository);

  router.use("/health", healthRouter);
  router.use(
    "/auth",
    createAuthRouter({
      authService,
      requireAuth,
      authLimiter: deps.authLimiter,
    }),
  );
  router.use(
    "/users",
    createUsersRouter({
      authService,
      requireAuth,
    }),
  );
  router.use(
    "/teacher-applications",
    createTeacherApplicationsRouter({
      controller: teacherController,
      requireAuth,
    }),
  );
  router.use(
    "/teachers",
    createTeachersRouter({
      controller: teacherController,
      requireAuth,
    }),
  );
  router.use(
    "/admin/teacher-applications",
    createAdminTeacherApplicationsRouter({
      controller: teacherController,
      requireAuth,
    }),
  );

  return router;
}
