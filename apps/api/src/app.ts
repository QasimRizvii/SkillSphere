import { API_V1_PREFIX } from "@skillsphere/api-contracts";
import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express, type RequestHandler } from "express";
import helmet from "helmet";
import { corsOptions } from "./config/cors.js";
import { env } from "./config/env.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { notFoundHandler } from "./middleware/notFound.js";
import { apiRateLimiter } from "./middleware/rateLimiter.js";
import { attachRequestId, requestLogger } from "./middleware/requestLogger.js";
import {
  type AuthNotificationSender,
  LoggingAuthNotificationSender,
} from "./modules/auth/auth.mailer.js";
import { type IAiServiceClient, HttpAiServiceClient } from "./modules/ai/ai.client.js";
import { type IAiRepository, MongoAiRepository } from "./modules/ai/ai.repository.js";
import {
  type IAiServiceClient,
  HttpAiServiceClient,
} from "./modules/ai/ai.client.js";
import {
  type IAiRepository,
  MongoAiRepository,
} from "./modules/ai/ai.repository.js";
import { type IAuthRepository, MongoAuthRepository } from "./modules/auth/auth.repository.js";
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
  authLimiter?: RequestHandler;
  aiLimiter?: RequestHandler;
}

export function createApp(options: CreateAppOptions = {}): Express {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  app.use(attachRequestId);
  app.use(requestLogger);
  app.use(helmet());
  app.use(cors(corsOptions));
  app.use(cookieParser());
  app.use(express.json({ limit: env.BODY_LIMIT }));
  app.use(express.urlencoded({ extended: true, limit: env.BODY_LIMIT }));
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
      authLimiter: options.authLimiter,
      aiLimiter: options.aiLimiter,
    }),
  );

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
