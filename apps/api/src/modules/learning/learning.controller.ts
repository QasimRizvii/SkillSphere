import {
  gradeAssignmentSubmissionSchema,
  submitAssessmentAttemptSchema,
  submitAssignmentSchema,
  updateLessonProgressSchema,
  upsertAssessmentSchema,
  upsertAssignmentSchema,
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

  public getStudentDashboard = async (req: Request, res: Response): Promise<void> => {
    const dashboard = await this.learningService.getStudentLearningDashboard(req.auth!.userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Student learning dashboard retrieved",
      data: dashboard,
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
    const totalLength = media.buffer.length;
    res.setHeader("Content-Type", media.mimeType);
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");

    const rangeHeader = req.header("range");
    if (rangeHeader && rangeHeader.startsWith("bytes=") && totalLength > 0) {
      const [startStr, endStr] = rangeHeader.slice("bytes=".length).split("-");
      const start = Math.max(0, Number.parseInt(startStr ?? "0", 10) || 0);
      const end = endStr
        ? Math.min(totalLength - 1, Number.parseInt(endStr, 10) || totalLength - 1)
        : totalLength - 1;
      if (start <= end && start < totalLength) {
        const chunk = media.buffer.subarray(start, end + 1);
        res.setHeader("Content-Range", `bytes ${start}-${end}/${totalLength}`);
        res.setHeader("Content-Length", String(chunk.length));
        res.status(206).send(chunk);
        return;
      }
    }

    res.setHeader("Content-Length", String(totalLength));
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

  public downloadCertificatePdf = async (req: Request, res: Response): Promise<void> => {
    const certificateNumber = String(req.params.certificateNumber ?? "").trim();
    if (!certificateNumber) {
      throw new AppError("Certificate number is required", 400, "VALIDATION_ERROR");
    }

    const pdf = await this.learningService.getCertificatePdf(certificateNumber);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${pdf.filename}"`);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");
    res.status(200).send(pdf.buffer);
  };

  public getTeacherAssignment = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const lessonId = String(req.params.lessonId ?? "").trim();
    if (!courseId || !lessonId) {
      throw new AppError("Course ID and lesson ID are required", 400, "VALIDATION_ERROR");
    }

    const assignment = await this.learningService.getTeacherAssignment(
      req.auth!.userId,
      courseId,
      lessonId,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Teacher assignment retrieved",
      data: { assignment },
    });
  };

  public upsertTeacherAssignment = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const lessonId = String(req.params.lessonId ?? "").trim();
    if (!courseId || !lessonId) {
      throw new AppError("Course ID and lesson ID are required", 400, "VALIDATION_ERROR");
    }

    const input = upsertAssignmentSchema.parse(req.body);
    const assignment = await this.learningService.upsertTeacherAssignment(
      req.auth!.userId,
      courseId,
      lessonId,
      input,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Lesson assignment saved",
      data: { assignment },
    });
  };

  public getLearnerAssignment = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const lessonId = String(req.params.lessonId ?? "").trim();
    if (!courseId || !lessonId) {
      throw new AppError("Course ID and lesson ID are required", 400, "VALIDATION_ERROR");
    }

    const view = await this.learningService.getLearnerAssignment(
      req.auth!.userId,
      courseId,
      lessonId,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Assignment loaded",
      data: view,
    });
  };

  public submitLearnerAssignment = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const lessonId = String(req.params.lessonId ?? "").trim();
    if (!courseId || !lessonId) {
      throw new AppError("Course ID and lesson ID are required", 400, "VALIDATION_ERROR");
    }

    const parsedBody = submitAssignmentSchema.parse(req.body ?? {});
    const submission = await this.learningService.submitLearnerAssignment(
      req.auth!.userId,
      courseId,
      lessonId,
      {
        textResponse: parsedBody.textResponse,
        ...(req.file
          ? {
              file: {
                originalname: req.file.originalname,
                mimetype: req.file.mimetype,
                size: req.file.size,
                buffer: req.file.buffer,
              },
            }
          : {}),
      },
    );
    sendSuccess(res, {
      statusCode: 201,
      message: "Assignment submitted",
      data: { submission },
    });
  };

  private sendProtectedAttachment(
    res: Response,
    asset: { buffer: Buffer; mimeType: string; filename: string },
  ): void {
    res.setHeader("Content-Type", asset.mimeType);
    res.setHeader("Content-Disposition", `attachment; filename="${asset.filename}"`);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");
    res.status(200).send(asset.buffer);
  }

  public getLearnerAssignmentAttachment = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const lessonId = String(req.params.lessonId ?? "").trim();
    if (!courseId || !lessonId) {
      throw new AppError("Course ID and lesson ID are required", 400, "VALIDATION_ERROR");
    }
    const asset = await this.learningService.getLearnerAssignmentAttachment(
      req.auth!.userId,
      courseId,
      lessonId,
    );
    this.sendProtectedAttachment(res, asset);
  };

  public listTeacherAssignmentSubmissions = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    if (!courseId) throw new AppError("Course ID is required", 400, "VALIDATION_ERROR");

    const submissions = await this.learningService.listTeacherAssignmentSubmissions(
      req.auth!.userId,
      courseId,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Course assignment submissions retrieved",
      data: { submissions },
    });
  };

  public gradeTeacherAssignmentSubmission = async (req: Request, res: Response): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const submissionId = String(req.params.submissionId ?? "").trim();
    if (!courseId || !submissionId) {
      throw new AppError("Course ID and submission ID are required", 400, "VALIDATION_ERROR");
    }
    const input = gradeAssignmentSubmissionSchema.parse(req.body);
    const submission = await this.learningService.gradeTeacherAssignmentSubmission(
      req.auth!.userId,
      courseId,
      submissionId,
      input,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Assignment submission graded",
      data: { submission },
    });
  };

  public getTeacherAssignmentSubmissionAttachment = async (
    req: Request,
    res: Response,
  ): Promise<void> => {
    const courseId = String(req.params.courseId ?? "").trim();
    const submissionId = String(req.params.submissionId ?? "").trim();
    if (!courseId || !submissionId) {
      throw new AppError("Course ID and submission ID are required", 400, "VALIDATION_ERROR");
    }
    const asset = await this.learningService.getTeacherAssignmentSubmissionAttachment(
      req.auth!.userId,
      courseId,
      submissionId,
    );
    this.sendProtectedAttachment(res, asset);
  };
}
