import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/apiResponse.js";
import {
  clearRefreshTokenCookie,
  REFRESH_COOKIE_NAME,
  setRefreshTokenCookie,
} from "../../utils/cookies.js";
import type { AuthService, RequestMetadata } from "./auth.service.js";

function extractMetadata(req: Request): RequestMetadata {
  return {
    userAgent: req.header("user-agent") ?? "unknown",
    ipAddress: req.ip ?? req.socket.remoteAddress ?? "unknown",
  };
}

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  public register = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.register(req.body, extractMetadata(req));
    setRefreshTokenCookie(res, result.refreshToken, result.refreshExpiresAt);
    sendSuccess(res, {
      statusCode: 201,
      message: "Account registered successfully",
      data: result.sessionPayload,
    });
  };

  public login = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.login(req.body, extractMetadata(req));
    if ("mfaRequired" in result) {
      sendSuccess(res, {
        statusCode: 200,
        message: result.message,
        data: result,
      });
      return;
    }
    setRefreshTokenCookie(res, result.refreshToken, result.refreshExpiresAt);
    sendSuccess(res, {
      statusCode: 200,
      message: "Signed in successfully",
      data: result.sessionPayload,
    });
  };

  public refresh = async (req: Request, res: Response): Promise<void> => {
    const rawCookie = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    try {
      const result = await this.authService.refreshSession(rawCookie);
      setRefreshTokenCookie(res, result.refreshToken, result.refreshExpiresAt);
      sendSuccess(res, {
        statusCode: 200,
        message: "Session refreshed",
        data: result.sessionPayload,
      });
    } catch (error) {
      clearRefreshTokenCookie(res);
      throw error;
    }
  };

  public logout = async (req: Request, res: Response): Promise<void> => {
    const rawCookie = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    await this.authService.logout({
      sessionId: req.auth?.sessionId,
      rawRefreshToken: rawCookie,
    });
    clearRefreshTokenCookie(res);
    sendSuccess(res, {
      statusCode: 200,
      message: "Signed out successfully",
      data: { loggedOut: true },
    });
  };

  public logoutAll = async (req: Request, res: Response): Promise<void> => {
    await this.authService.logoutAll(req.auth!.userId);
    clearRefreshTokenCookie(res);
    sendSuccess(res, {
      statusCode: 200,
      message: "Signed out from all sessions",
      data: { loggedOutAll: true },
    });
  };

  public me = async (req: Request, res: Response): Promise<void> => {
    const user = await this.authService.getCurrentUser(req.auth!.userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Authenticated user profile retrieved",
      data: { user },
    });
  };

  public listSessions = async (req: Request, res: Response): Promise<void> => {
    const sessions = await this.authService.listSessions(req.auth!.userId, req.auth!.sessionId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Active sessions retrieved",
      data: { sessions },
    });
  };

  public revokeSession = async (req: Request, res: Response): Promise<void> => {
    const sessionId = String(req.params.sessionId ?? "");
    await this.authService.revokeOwnedSession(req.auth!.userId, sessionId);
    if (sessionId === req.auth!.sessionId) {
      clearRefreshTokenCookie(res);
    }
    sendSuccess(res, {
      statusCode: 200,
      message: "Session revoked",
      data: { revoked: true },
    });
  };

  public revokeOtherSessions = async (req: Request, res: Response): Promise<void> => {
    await this.authService.revokeOtherSessions(req.auth!.userId, req.auth!.sessionId);
    sendSuccess(res, {
      statusCode: 200,
      message: "All other sessions revoked",
      data: { revokedOthers: true },
    });
  };

  public verifyEmail = async (req: Request, res: Response): Promise<void> => {
    const user = await this.authService.verifyEmail(req.body.token);
    sendSuccess(res, {
      statusCode: 200,
      message: "Email verified successfully",
      data: { verified: true, user },
    });
  };

  public resendVerification = async (req: Request, res: Response): Promise<void> => {
    await this.authService.resendVerification(req.body.email);
    sendSuccess(res, {
      statusCode: 200,
      message:
        "If an unverified account matches that email, a verification message has been dispatched.",
      data: { accepted: true },
    });
  };

  public forgotPassword = async (req: Request, res: Response): Promise<void> => {
    await this.authService.requestPasswordReset(req.body.email);
    sendSuccess(res, {
      statusCode: 200,
      message: "If an account matches that email, password reset instructions have been sent.",
      data: { accepted: true },
    });
  };

  public resetPassword = async (req: Request, res: Response): Promise<void> => {
    await this.authService.resetPassword(req.body);
    clearRefreshTokenCookie(res);
    sendSuccess(res, {
      statusCode: 200,
      message: "Password updated successfully. Please sign in with your new password.",
      data: { reset: true },
    });
  };

  public setupMfa = async (req: Request, res: Response): Promise<void> => {
    const setup = await this.authService.setupMfa(req.auth!.userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Authenticator setup initiated",
      data: setup,
    });
  };

  public enableMfa = async (req: Request, res: Response): Promise<void> => {
    const payload = await this.authService.enableMfa(req.auth!.userId, req.body.code);
    sendSuccess(res, {
      statusCode: 200,
      message: "Two-factor authentication enabled",
      data: payload,
    });
  };

  public disableMfa = async (req: Request, res: Response): Promise<void> => {
    const user = await this.authService.disableMfa(
      req.auth!.userId,
      req.body.currentPassword,
      req.body.code,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Two-factor authentication disabled",
      data: { user },
    });
  };
}
