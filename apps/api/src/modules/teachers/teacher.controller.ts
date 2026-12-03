import {
  adminReviewActionSchema,
  adminTeacherApplicationsQuerySchema,
  upsertTeacherApplicationSchema,
  verificationDocumentTypeSchema,
} from "@skillsphere/validation";
import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/apiResponse.js";
import { AppError } from "../../utils/appError.js";
import type { TeacherService } from "./teacher.service.js";

export class TeacherController {
  constructor(private readonly teacherService: TeacherService) {}

  public getMyApplication = async (req: Request, res: Response): Promise<void> => {
    const payload = await this.teacherService.getMyApplication(req.auth!.userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Teacher application status retrieved",
      data: payload,
    });
  };

  public upsertMyApplication = async (req: Request, res: Response): Promise<void> => {
    const input = upsertTeacherApplicationSchema.parse(req.body);
    const application = await this.teacherService.upsertMyApplication(req.auth!.userId, input);
    sendSuccess(res, {
      statusCode: 200,
      message: "Teacher application saved",
      data: { application },
    });
  };

  public uploadDocument = async (req: Request, res: Response): Promise<void> => {
    const parsedType = verificationDocumentTypeSchema.safeParse(req.body?.documentType);
    if (!parsedType.success) {
      throw new AppError(
        "Valid documentType is required (id_proof, degree, certificate, cv, other)",
        400,
        "VALIDATION_ERROR",
      );
    }

    const application = await this.teacherService.uploadDocument(
      req.auth!.userId,
      req.file,
      parsedType.data,
    );

    sendSuccess(res, {
      statusCode: 201,
      message: "Verification document uploaded",
      data: { application },
    });
  };

  public removeDocument = async (req: Request, res: Response): Promise<void> => {
    const documentId = String(req.params.documentId ?? "").trim();
    if (!documentId) {
      throw new AppError("Document ID is required", 400, "VALIDATION_ERROR");
    }

    const application = await this.teacherService.removeDocument(req.auth!.userId, documentId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Verification document removed",
      data: { application },
    });
  };

  public submitMyApplication = async (req: Request, res: Response): Promise<void> => {
    const application = await this.teacherService.submitMyApplication(req.auth!.userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Teacher application submitted for review",
      data: { application },
    });
  };

  public downloadDocument = async (req: Request, res: Response): Promise<void> => {
    const applicationId = String(req.params.id ?? "").trim();
    const documentId = String(req.params.documentId ?? "").trim();
    if (!applicationId || !documentId) {
      throw new AppError("Application ID and document ID are required", 400, "VALIDATION_ERROR");
    }

    const file = await this.teacherService.downloadDocument(applicationId, documentId, {
      userId: req.auth!.userId,
      adminRole: req.auth!.adminRole,
    });

    const safeDownloadName = file.originalName.replace(/["\r\n]/g, "_");
    res.setHeader("Content-Type", file.mimeType);
    res.setHeader("Content-Disposition", `attachment; filename="${safeDownloadName}"`);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");
    res.status(200).send(file.buffer);
  };

  public getMyTeacherProfile = async (req: Request, res: Response): Promise<void> => {
    const teacherProfile = await this.teacherService.getTeacherProfile(req.auth!.userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Teacher profile retrieved",
      data: { teacherProfile },
    });
  };

  public getPublicTeacherProfile = async (req: Request, res: Response): Promise<void> => {
    const userId = String(req.params.userId ?? "").trim();
    if (!userId) {
      throw new AppError("Teacher user ID is required", 400, "VALIDATION_ERROR");
    }

    const teacherProfile = await this.teacherService.getTeacherProfile(userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Public teacher profile retrieved",
      data: { teacherProfile },
    });
  };

  public listApplicationsAdmin = async (req: Request, res: Response): Promise<void> => {
    const query = adminTeacherApplicationsQuerySchema.parse(req.query);
    const result = await this.teacherService.listApplicationsAdmin(query);
    sendSuccess(res, {
      statusCode: 200,
      message: "Teacher applications retrieved",
      data: result,
    });
  };

  public getApplicationAdmin = async (req: Request, res: Response): Promise<void> => {
    const applicationId = String(req.params.id ?? "").trim();
    if (!applicationId) {
      throw new AppError("Application ID is required", 400, "VALIDATION_ERROR");
    }

    const result = await this.teacherService.getApplicationAdmin(applicationId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Teacher application retrieved",
      data: result,
    });
  };

  public reviewApplicationAdmin = async (req: Request, res: Response): Promise<void> => {
    const applicationId = String(req.params.id ?? "").trim();
    if (!applicationId) {
      throw new AppError("Application ID is required", 400, "VALIDATION_ERROR");
    }

    const input = adminReviewActionSchema.parse(req.body);
    const result = await this.teacherService.reviewApplicationAdmin(
      applicationId,
      req.auth!.userId,
      input,
    );

    sendSuccess(res, {
      statusCode: 200,
      message: "Teacher application review recorded",
      data: result,
    });
  };
}
