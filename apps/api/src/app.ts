import type { Server as HttpServer } from "node:http";
import { API_V1_PREFIX } from "@skillsphere/api-contracts";
import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express, type RequestHandler } from "express";
import helmet from "helmet";
import { corsOptions, parseCorsOrigins } from "./config/cors.js";
import { env } from "./config/env.js";
import {
  ConfigurableLiveRoomProvider,
  type LiveRoomProvider,
} from "./integrations/liveVideo/liveRoomProvider.js";
import {
  ConfigurablePaymentGatewayProvider,
  type PaymentGatewayProvider,
} from "./integrations/payments/paymentGatewayProvider.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { notFoundHandler } from "./middleware/notFound.js";
import { apiRateLimiter } from "./middleware/rateLimiter.js";
import { attachRequestId, requestLogger } from "./middleware/requestLogger.js";
import { sanitizeMongoInput } from "./middleware/sanitizeInput.js";
import { type IAiServiceClient, HttpAiServiceClient } from "./modules/ai/ai.client.js";
import { type IAiRepository, MongoAiRepository } from "./modules/ai/ai.repository.js";
import {
  type AuthNotificationSender,
  LoggingAuthNotificationSender,
} from "./modules/auth/auth.mailer.js";
import { type IAuthRepository, MongoAuthRepository } from "./modules/auth/auth.repository.js";
import {
  type IBillingRepository,
  MongoBillingRepository,
} from "./modules/billing/billing.repository.js";
import {
  type ICommunityRepository,
  MongoCommunityRepository,
} from "./modules/community/community.repository.js";
import type { CommunityService } from "./modules/community/community.service.js";
import {
  type ICourseRepository,
  MongoCourseRepository,
} from "./modules/courses/course.repository.js";
import { createApiV1Router } from "./modules/index.js";
import {
  type ILearningRepository,
  MongoLearningRepository,
} from "./modules/learning/learning.repository.js";
import {
  type ITeacherRepository,
  MongoTeacherRepository,
} from "./modules/teachers/teacher.repository.js";
import { MutableRealtimeGateway } from "./sockets/realtime.js";
import {
  type DocumentStorageProvider,
  LocalCourseMediaStorage,
  LocalPrivateDocumentStorage,
} from "./utils/documentStorage.js";

export interface CreateAppOptions {
  authRepository?: IAuthRepository;
  authNotifier?: AuthNotificationSender;
  teacherRepository?: ITeacherRepository;
  documentStorage?: DocumentStorageProvider;
  courseRepository?: ICourseRepository;
  courseMediaStorage?: DocumentStorageProvider;
  learningRepository?: ILearningRepository;
  aiRepository?: IAiRepository;
  aiClient?: IAiServiceClient;
  communityRepository?: ICommunityRepository;
  liveRoomProvider?: LiveRoomProvider;
  realtimeGateway?: MutableRealtimeGateway;
  billingRepository?: IBillingRepository;
  paymentGateway?: PaymentGatewayProvider;
  authLimiter?: RequestHandler;
  aiLimiter?: RequestHandler;
}

export function createAppWithRealtime(options: CreateAppOptions = {}): {
  app: Express;
  attachRealtime: (server: HttpServer) => void;
  realtimeGateway: MutableRealtimeGateway;
} {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  app.use(attachRequestId);
  app.use(requestLogger);
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          baseUri: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
          imgSrc: ["'self'", "data:", "blob:", "https://cdn.razorpay.com"],
          scriptSrc: ["'self'", "https://checkout.razorpay.com", "https://cdn.razorpay.com"],
          frameSrc: ["'self'", "https://api.razorpay.com", "https://checkout.razorpay.com"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          connectSrc: [
            "'self'",
            "https://api.razorpay.com",
            "https://checkout.razorpay.com",
            "https://lumberjack.razorpay.com",
            env.WEB_URL,
            env.API_URL,
            ...parseCorsOrigins(env.CORS_ORIGINS),
          ],
          formAction: ["'self'"],
          upgradeInsecureRequests: env.NODE_ENV === "production" ? [] : null,
        },
      },
      strictTransportSecurity:
        env.NODE_ENV === "production"
          ? { maxAge: 31_536_000, includeSubDomains: true, preload: false }
          : false,
      referrerPolicy: { policy: "strict-origin-when-cross-origin" },
      xContentTypeOptions: true,
      xFrameOptions: { action: "deny" },
      // Allow cross-origin image/media embeds (e.g. web on :5173 fetching uploaded avatars/thumbnails from API on :4000).
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  );
  app.use(cors(corsOptions));
  app.use(cookieParser());
  app.use(
    express.json({
      limit: env.BODY_LIMIT,
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: string }).rawBody = buf.toString("utf8");
      },
    }),
  );
  app.use(express.urlencoded({ extended: true, limit: env.BODY_LIMIT }));
  app.use(sanitizeMongoInput);
  app.use(API_V1_PREFIX, apiRateLimiter);

  const authRepository = options.authRepository ?? new MongoAuthRepository();
  const authNotifier = options.authNotifier ?? new LoggingAuthNotificationSender();
  const teacherRepository = options.teacherRepository ?? new MongoTeacherRepository();
  const documentStorage = options.documentStorage ?? new LocalPrivateDocumentStorage();
  const courseRepository = options.courseRepository ?? new MongoCourseRepository();
  const courseMediaStorage = options.courseMediaStorage ?? new LocalCourseMediaStorage();
  const learningRepository =
    options.learningRepository ?? new MongoLearningRepository(courseRepository);
  const aiRepository = options.aiRepository ?? new MongoAiRepository();
  const aiClient = options.aiClient ?? new HttpAiServiceClient();
  const communityRepository =
    options.communityRepository ?? new MongoCommunityRepository(authRepository, courseRepository);
  const liveRoomProvider = options.liveRoomProvider ?? new ConfigurableLiveRoomProvider();
  const realtimeGateway = options.realtimeGateway ?? new MutableRealtimeGateway();
  const billingRepository =
    options.billingRepository ?? new MongoBillingRepository(authRepository, courseRepository);
  const paymentGateway = options.paymentGateway ?? new ConfigurablePaymentGatewayProvider();
  let communityServiceRef: CommunityService | null = null;

  app.use(
    API_V1_PREFIX,
    createApiV1Router({
      authRepository,
      authNotifier,
      teacherRepository,
      documentStorage,
      courseRepository,
      courseMediaStorage,
      learningRepository,
      aiRepository,
      aiClient,
      communityRepository,
      liveRoomProvider,
      realtimeGateway,
      billingRepository,
      paymentGateway,
      onCommunityServiceReady: (service) => {
        communityServiceRef = service;
      },
      authLimiter: options.authLimiter,
      aiLimiter: options.aiLimiter,
    }),
  );

  app.use(notFoundHandler);
  app.use(errorHandler);

  const attachRealtime = (httpServer: HttpServer) => {
    realtimeGateway.attach(httpServer, {
      authRepository,
      communityRepository,
      courseRepository,
      learningRepository,
      onSendMessage: async (userId, conversationId, body) => {
        if (!communityServiceRef) {
          throw new Error("Community service unavailable");
        }
        return communityServiceRef.sendMessage(userId, conversationId, { body });
      },
    });
  };

  return { app, attachRealtime, realtimeGateway };
}

export function createApp(options: CreateAppOptions = {}): Express {
  return createAppWithRealtime(options).app;
}
