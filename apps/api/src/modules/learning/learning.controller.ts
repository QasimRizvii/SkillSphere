import {
  submitAssessmentAttemptSchema,
  updateLessonProgressSchema,
  upsertAssessmentSchema,
} from "@skillsphere/validation";
import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/apiResponse.js";
import { AppError } from "../../utils/appError.js";
import type { LearningService } from "./learning.service.js";

export class LearningController {
  constructor(private readonly learningService: LearningService) {}

  public enrollInCourse = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    if (!courseId) throw new AppError("Course ID is required", 400, "VALIDATION_ERROR");

    const enrollment = await this.learningService.enrollInCourse(req.auth!.userId, courseId);
    sendSuccess(res, {
      statusCode: 201,
      message: "Enrolled in course",
      data: { enrollment },
    });
  };

  public listMyEnrollments = async (req: Request, res: Response): Promise<void> => {
    const enrollments = await this.learningService.listMyEnrollments(req.auth!.userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Enrollments retrieved",
      data: { enrollments },
    });
  };

  public getCoursePlayer = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    if (!courseId) throw new AppError("Course ID is required", 400, "VALIDATION_ERROR");

    const payload = await this.learningService.getCoursePlayer(req.auth!.userId, courseId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Learning player loaded",
      data: payload,
    });
  };

  public getLessonMedia = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const lessonId = String(req.params.lessonId ?? "").trim();
    if (!courseId || !lessonId) {
      throw new AppError("Course ID and lesson ID are required", 400, "VALIDATION_ERROR");
    }

    const media = await this.learningService.getLessonMedia(courseId, lessonId, req.auth?.userId);
    res.setHeader("Content-Type", media.mimeType);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");
    res.status(200).send(media.buffer);
  };

  public updateLessonProgress = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const lessonId = String(req.params.lessonId ?? "").trim();
    if (!courseId || !lessonId) {
      throw new AppError("Course ID and lesson ID are required", 400, "VALIDATION_ERROR");
    }

    const input = updateLessonProgressSchema.parse(req.body);
    const result = await this.learningService.updateLessonProgress(
      req.auth!.userId,
      courseId,
      lessonId,
      input,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Lesson progress updated",
      data: result,
    });
  };

  public upsertTeacherAssessment = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const lessonId = String(req.params.lessonId ?? "").trim();
    if (!courseId || !lessonId) {
      throw new AppError("Course ID and lesson ID are required", 400, "VALIDATION_ERROR");
    }

    const input = upsertAssessmentSchema.parse(req.body);
    const assessment = await this.learningService.upsertTeacherAssessment(
      req.auth!.userId,
      courseId,
      lessonId,
      input,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Lesson assessment saved",
      data: { assessment },
    });
  };

  public getTeacherAssessment = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const lessonId = String(req.params.lessonId ?? "").trim();
    if (!courseId || !lessonId) {
      throw new AppError("Course ID and lesson ID are required", 400, "VALIDATION_ERROR");
    }

    const assessment = await this.learningService.getTeacherAssessment(
      req.auth!.userId,
      courseId,
      lessonId,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Teacher assessment retrieved",
      data: { assessment },
    });
  };

  public getLearnerAssessment = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const lessonId = String(req.params.lessonId ?? "").trim();
    if (!courseId || !lessonId) {
      throw new AppError("Course ID and lesson ID are required", 400, "VALIDATION_ERROR");
    }

    const assessment = await this.learningService.getLearnerAssessment(
      req.auth!.userId,
      courseId,
      lessonId,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Assessment loaded",
      data: { assessment },
    });
  };

  public submitAssessmentAttempt = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const lessonId = String(req.params.lessonId ?? "").trim();
    if (!courseId || !lessonId) {
      throw new AppError("Course ID and lesson ID are required", 400, "VALIDATION_ERROR");
    }

    const input = submitAssessmentAttemptSchema.parse(req.body);
    const attempt = await this.learningService.submitAssessmentAttempt(
      req.auth!.userId,
      courseId,
      lessonId,
      input,
    );
    sendSuccess(res, {
      statusCode: 201,
      message: "Assessment attempt graded",
      data: { attempt },
    });
  };

  public getCourseEngagement = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    if (!courseId) throw new AppError("Course ID is required", 400, "VALIDATION_ERROR");

    const engagement = await this.learningService.getCourseEngagement(req.auth!.userId, courseId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Course engagement metrics retrieved",
      data: { engagement },
    });
  };

  public listMyCertificates = async (req: Request, res: Response): Promise<void> => {
    const certificates = await this.learningService.listMyCertificates(req.auth!.userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Certificates retrieved",
      data: { certificates },
    });
  };

  public verifyCertificate = async (req: Request, res: Response): Promise<void> => {
    const certificateNumber = String(req.params.certificateNumber ?? "").trim();
    if (!certificateNumber) {
      throw new AppError("Certificate number is required", 400, "VALIDATION_ERROR");
    }

    const certificate = await this.learningService.verifyCertificate(certificateNumber);
    sendSuccess(res, {
      statusCode: 200,
      message: "Certificate verified",
      data: { certificate },
    });
  };
}
