import type {
  ApiErrorDetail,
  ApiErrorResponse,
  ApiSuccessResponse,
} from "@skillsphere/shared-types";
import type { Response } from "express";

export function sendSuccess<TData, TMeta = Record<string, unknown>>(
  res: Response,
  options: {
    statusCode?: number;
    message: string;
    data: TData;
    meta?: TMeta;
  },
): Response<ApiSuccessResponse<TData, TMeta>> {
  const { statusCode = 200, message, data, meta } = options;
  const payload: ApiSuccessResponse<TData, TMeta> = {
    success: true,
    message,
    data,
    timestamp: new Date().toISOString(),
    ...(meta !== undefined ? { meta } : {}),
    ...(res.req.requestId ? { requestId: res.req.requestId } : {}),
  };
  return res.status(statusCode).json(payload);
}

export function sendError(
  res: Response,
  options: {
    statusCode: number;
    code: string;
    message: string;
    details?: ApiErrorDetail[];
  },
): Response<ApiErrorResponse> {
  const { statusCode, code, message, details } = options;
  const payload: ApiErrorResponse = {
    success: false,
    message,
    data: null,
    error: {
      code,
      message,
      ...(details && details.length > 0 ? { details } : {}),
    },
    timestamp: new Date().toISOString(),
    ...(res.req.requestId ? { requestId: res.req.requestId } : {}),
  };
  return res.status(statusCode).json(payload);
}
