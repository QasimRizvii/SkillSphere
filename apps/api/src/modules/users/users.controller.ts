import type { Request, Response } from "express";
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
