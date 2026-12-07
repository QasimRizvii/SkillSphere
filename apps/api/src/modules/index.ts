import {
  Router,
  type NextFunction,
  type Request,
  type RequestHandler,
  type Response,
  type Router as ExpressRouter,
} from "express";
import { isPrivilegedAdminRole } from "@skillsphere/shared-types";
import type { LiveRoomProvider } from "../integrations/liveVideo/liveRoomProvider.js";
import type { PaymentGatewayProvider } from "../integrations/payments/paymentGatewayProvider.js";
import {
  createAuthMiddleware,
  createOptionalAuthMiddleware,
} from "../middleware/auth.middleware.js";
import type { RealtimeEmitter } from "../sockets/realtime.js";
import { AppError } from "../utils/appError.js";
import type { DocumentStorageProvider } from "../utils/documentStorage.js";
import { NotificationDispatcher } from "../utils/notificationDispatcher.js";
import type { AuthNotificationSender } from "./auth/auth.mailer.js";
import type { IAuthRepository } from "./auth/auth.repository.js";
import { createAuthRouter } from "./auth/auth.routes.js";
import { AuthService } from "./auth/auth.service.js";
import { BillingController } from "./billing/billing.controller.js";
import type { IBillingRepository } from "./billing/billing.repository.js";
import {
  createAdminBillingRouter,
  createAdminPaymentsRouter,
  createAdminPayoutsRouter,
  createBillingRouter,
  createPaymentsRouter,
  createSubscriptionsRouter,
  createTeacherEarningsRouter,
  createWebhooksRouter,
} from "./billing/billing.routes.js";
import { BillingService } from "./billing/billing.service.js";
import { CommunityController } from "./community/community.controller.js";
import type { ICommunityRepository } from "./community/community.repository.js";
import {
  createAdminCommunityReportsRouter,
  createCommunityReportsRouter,
  createConversationsRouter,
  createCourseCommunityRouter,
  createLiveSessionsRouter,
  createNotificationsRouter,
  createTeacherCourseAnnouncementsRouter,
  createTeacherLiveSessionsRouter,
} from "./community/community.routes.js";
import { CommunityService } from "./community/community.service.js";
import { CourseController } from "./courses/course.controller.js";
import type { ICourseRepository } from "./courses/course.repository.js";
import {
  createAdminCategoriesRouter,
  createAdminCourseReportsRouter,
  createAdminCoursesRouter,
  createCategoriesRouter,
  createPublicCoursesRouter,
  createTeacherCoursesRouter,
} from "./courses/course.routes.js";
import { CourseService } from "./courses/course.service.js";
import { healthRouter } from "./health/health.routes.js";
import { AiController } from "./ai/ai.controller.js";
import type { IAiServiceClient } from "./ai/ai.client.js";
import type { IAiRepository } from "./ai/ai.repository.js";
import { createAiRouter, createAdminAiRouter, createTeacherAiRouter } from "./ai/ai.routes.js";
import { AiService } from "./ai/ai.service.js";
import { LearningController } from "./learning/learning.controller.js";
import type { ILearningRepository } from "./learning/learning.repository.js";
import {
  createCertificatesRouter,
  createCourseEnrollmentActionRouter,
  createEnrollmentsRouter,
  createLearningRouter,
  createTeacherLearningRouter,
} from "./learning/learning.routes.js";
import { LearningService } from "./learning/learning.service.js";
import { TeacherController } from "./teachers/teacher.controller.js";
import type { ITeacherRepository } from "./teachers/teacher.repository.js";
import {
  createAdminTeacherApplicationsRouter,
  createTeacherApplicationsRouter,
  createTeachersRouter,
} from "./teachers/teacher.routes.js";
import { TeacherService } from "./teachers/teacher.service.js";
import { createUsersRouter } from "./users/users.routes.js";
import { AdminController } from "./admin/admin.controller.js";
import { AdminRepository } from "./admin/admin.repository.js";
import {
  createAdminRouter,
  createContactRouter,
  createPlatformRouter,
} from "./admin/admin.routes.js";
import { AdminService } from "./admin/admin.service.js";

export interface ApiV1Dependencies {
  authRepository: IAuthRepository;
  authNotifier: AuthNotificationSender;
  teacherRepository: ITeacherRepository;
  documentStorage: DocumentStorageProvider;
  courseRepository: ICourseRepository;
  courseMediaStorage: DocumentStorageProvider;
  learningRepository: ILearningRepository;
  aiRepository: IAiRepository;
  aiClient: IAiServiceClient;
  communityRepository: ICommunityRepository;
  liveRoomProvider: LiveRoomProvider;
  realtimeGateway: RealtimeEmitter;
  billingRepository: IBillingRepository;
  paymentGateway: PaymentGatewayProvider;
  onCommunityServiceReady?: (service: CommunityService) => void;
  authLimiter?: RequestHandler;
  aiLimiter?: RequestHandler;
}

export function createApiV1Router(deps: ApiV1Dependencies): ExpressRouter {
  const router: ExpressRouter = Router();
  const authService = new AuthService(
    deps.authRepository,
    deps.authNotifier,
    deps.courseMediaStorage,
  );
  const teacherService = new TeacherService(
    deps.teacherRepository,
    deps.authRepository,
    deps.documentStorage,
    deps.authNotifier,
  );
  const teacherController = new TeacherController(teacherService);
  const courseService = new CourseService(
    deps.courseRepository,
    deps.authRepository,
    deps.teacherRepository,
    deps.courseMediaStorage,
  );
  const courseController = new CourseController(courseService);
  const learningService = new LearningService(
    deps.learningRepository,
    deps.courseRepository,
    deps.authRepository,
    deps.courseMediaStorage,
  );
  const learningController = new LearningController(learningService);
  const aiService = new AiService(
    deps.aiRepository,
    deps.aiClient,
    deps.authRepository,
    deps.courseRepository,
    deps.learningRepository,
  );
  const aiController = new AiController(aiService);
  const communityService = new CommunityService(
    deps.communityRepository,
    deps.authRepository,
    deps.courseRepository,
    deps.learningRepository,
    deps.liveRoomProvider,
    deps.realtimeGateway,
  );
  deps.onCommunityServiceReady?.(communityService);
  const communityController = new CommunityController(communityService);
  const billingService = new BillingService(
    deps.billingRepository,
    deps.authRepository,
    deps.courseRepository,
    deps.learningRepository,
    deps.paymentGateway,
  );
  const billingController = new BillingController(billingService);
  const requireAuth = createAuthMiddleware(deps.authRepository);
  const optionalAuth = createOptionalAuthMiddleware(deps.authRepository);

  const notifications = new NotificationDispatcher(
    deps.communityRepository,
    deps.realtimeGateway,
    deps.authRepository,
  );
  const adminRepository = new AdminRepository(
    deps.authRepository,
    deps.courseRepository,
    deps.learningRepository,
    deps.billingRepository,
    deps.teacherRepository,
    deps.aiRepository,
  );
  const adminService = new AdminService(
    adminRepository,
    deps.authRepository,
    deps.courseRepository,
    deps.learningRepository,
    deps.courseMediaStorage,
    notifications,
  );
  const adminController = new AdminController(adminService);

  const settingsProvider = () => adminRepository.getSettings();
  authService.setPlatformSettingsProvider(settingsProvider);
  teacherService.setRuntimeIntegrations({
    platformSettingsProvider: settingsProvider,
    notifications,
  });
  courseService.setNotifications(notifications);
  learningService.setNotifications(notifications);
  aiService.setPlatformSettingsProvider(settingsProvider);
  billingService.setNotifications(notifications);
  billingService.setCouponProvider({
    findActiveCouponByCode: (code) => adminRepository.findActiveCouponByCode(code),
    incrementCouponUsage: (code) => adminRepository.incrementCouponUsage(code),
  });
  billingService.setTeacherCommissionProvider((teacherUserId) =>
    adminRepository.getTeacherCommissionByUserId(teacherUserId),
  );

  router.use("/health", healthRouter);
  router.use("/platform", createPlatformRouter({ controller: adminController }));
  router.use(
    "/contact",
    createContactRouter({ controller: adminController, limiter: deps.authLimiter }),
  );
  router.use("/admin", createAdminRouter({ controller: adminController, requireAuth }));

  router.use((req: Request, res: Response, next: NextFunction) => {
    const p = req.path;
    if (
      p.startsWith("/health") ||
      p.startsWith("/auth") ||
      p.startsWith("/platform") ||
      p.startsWith("/contact") ||
      p.startsWith("/admin") ||
      p.startsWith("/users/me") ||
      p.startsWith("/users/avatars") ||
      p.startsWith("/users/admin-check")
    ) {
      next();
      return;
    }
    adminRepository
      .getSettings()
      .then((settings) => {
        if (!settings.maintenanceMode) {
          next();
          return;
        }
        optionalAuth(req, res, (optErr) => {
          if (optErr) {
            next(optErr);
            return;
          }
          if (req.auth && isPrivilegedAdminRole(req.auth.adminRole)) {
            next();
            return;
          }
          next(new AppError(settings.maintenanceMessage, 503, "MAINTENANCE_MODE"));
        });
      })
      .catch(next);
  });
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
  router.use(
    "/categories",
    createCategoriesRouter({
      controller: courseController,
    }),
  );
  router.use(
    "/courses",
    createPublicCoursesRouter({
      controller: courseController,
      requireAuth,
    }),
  );
  router.use(
    "/teacher/courses",
    createTeacherCoursesRouter({
      controller: courseController,
      requireAuth,
    }),
  );
  router.use(
    "/admin/categories",
    createAdminCategoriesRouter({
      controller: courseController,
      requireAuth,
    }),
  );
  router.use(
    "/admin/courses",
    createAdminCoursesRouter({
      controller: courseController,
      requireAuth,
    }),
  );
  router.use(
    "/admin/course-reports",
    createAdminCourseReportsRouter({
      controller: courseController,
      requireAuth,
    }),
  );
  router.use(
    "/courses",
    createCourseEnrollmentActionRouter({
      controller: learningController,
      requireAuth,
    }),
  );
  router.use(
    "/enrollments",
    createEnrollmentsRouter({
      controller: learningController,
      requireAuth,
    }),
  );
  router.use(
    "/learning",
    createLearningRouter({
      controller: learningController,
      requireAuth,
      optionalAuth,
    }),
  );
  router.use(
    "/teacher/courses",
    createTeacherLearningRouter({
      controller: learningController,
      requireAuth,
    }),
  );
  router.use(
    "/certificates",
    createCertificatesRouter({
      controller: learningController,
      requireAuth,
    }),
  );
  router.use(
    "/ai",
    createAiRouter({
      controller: aiController,
      requireAuth,
      limiter: deps.aiLimiter,
    }),
  );
  router.use(
    "/teacher/ai",
    createTeacherAiRouter({
      controller: aiController,
      requireAuth,
      limiter: deps.aiLimiter,
    }),
  );
  router.use(
    "/admin/ai",
    createAdminAiRouter({
      controller: aiController,
      requireAuth,
      limiter: deps.aiLimiter,
    }),
  );
  router.use(
    "/live-sessions",
    createLiveSessionsRouter({
      controller: communityController,
      requireAuth,
      optionalAuth,
    }),
  );
  router.use(
    "/teacher/live-sessions",
    createTeacherLiveSessionsRouter({
      controller: communityController,
      requireAuth,
    }),
  );
  router.use(
    "/conversations",
    createConversationsRouter({
      controller: communityController,
      requireAuth,
    }),
  );
  router.use(
    "/courses",
    createCourseCommunityRouter({
      controller: communityController,
      requireAuth,
    }),
  );
  router.use(
    "/teacher/courses",
    createTeacherCourseAnnouncementsRouter({
      controller: communityController,
      requireAuth,
    }),
  );
  router.use(
    "/notifications",
    createNotificationsRouter({
      controller: communityController,
      requireAuth,
    }),
  );
  router.use(
    "/community",
    createCommunityReportsRouter({
      controller: communityController,
      requireAuth,
    }),
  );
  router.use(
    "/admin/community-reports",
    createAdminCommunityReportsRouter({
      controller: communityController,
      requireAuth,
    }),
  );
  router.use("/billing", createBillingRouter({ controller: billingController }));
  router.use("/payments", createPaymentsRouter({ controller: billingController, requireAuth }));
  router.use(
    "/subscriptions",
    createSubscriptionsRouter({ controller: billingController, requireAuth }),
  );
  router.use("/webhooks", createWebhooksRouter({ controller: billingController }));
  router.use(
    "/teacher/earnings",
    createTeacherEarningsRouter({ controller: billingController, requireAuth }),
  );
  router.use(
    "/admin/billing",
    createAdminBillingRouter({ controller: billingController, requireAuth }),
  );
  router.use(
    "/admin/payments",
    createAdminPaymentsRouter({ controller: billingController, requireAuth }),
  );
  router.use(
    "/admin/payouts",
    createAdminPayoutsRouter({ controller: billingController, requireAuth }),
  );

  return router;
}
