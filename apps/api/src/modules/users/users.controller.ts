import type { Request, Response } from "express";
import { AppError } from "../../utils/appError.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import type { AuthService } from "../auth/auth.service.js";

export class UsersController {
  constructor(private readonly authService: AuthService) {}

  public getMe = async (req: Request, res: Response): Promise<void> => {
    const user = await this.authService.getCurrentUser(req.auth!.userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "User profile retrieved",
      data: { user },
    });
  };

  public updateMe = async (req: Request, res: Response): Promise<void> => {
    const user = await this.authService.updateProfile(req.auth!.userId, req.body);
    sendSuccess(res, {
      statusCode: 200,
      message: "User profile updated",
      data: { user },
    });
  };

  public uploadAvatar = async (req: Request, res: Response): Promise<void> => {
    const user = await this.authService.uploadAvatar(req.auth!.userId, req.file);
    sendSuccess(res, {
      statusCode: 200,
      message: "Profile photo updated",
      data: { user },
    });
  };

  public removeAvatar = async (req: Request, res: Response): Promise<void> => {
    const user = await this.authService.removeAvatar(req.auth!.userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Profile photo removed",
      data: { user },
    });
  };

  public getAvatar = async (req: Request, res: Response): Promise<void> => {
    const storageKey = String(req.params.storageKey ?? "").trim();
    if (!storageKey) {
      throw new AppError("Avatar storage key is required", 400, "VALIDATION_ERROR");
    }
    const file = await this.authService.getAvatarFile(storageKey);
    res.setHeader("Content-Type", file.mimeType);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.status(200).send(file.buffer);
  };

  public changePassword = async (req: Request, res: Response): Promise<void> => {
    await this.authService.changePassword(req.auth!.userId, req.auth!.sessionId, req.body);
    sendSuccess(res, {
      statusCode: 200,
      message: "Password changed successfully",
      data: { changed: true },
    });
  };

  public teacherCapabilityCheck = async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, {
      statusCode: 200,
      message: "Teacher capability verified",
      data: {
        userId: req.auth!.userId,
        capability: "teacher",
        authorized: true,
      },
    });
  };

  public adminAccessCheck = async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, {
      statusCode: 200,
      message: "Administrator access verified",
      data: {
        userId: req.auth!.userId,
        adminRole: req.auth!.adminRole,
        authorized: true,
      },
    });
  };
}
