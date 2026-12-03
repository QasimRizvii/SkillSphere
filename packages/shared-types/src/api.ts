/**
 * Structured error detail attached to API error responses.
 */
export interface ApiErrorDetail {
  field?: string;
  message: string;
  code?: string;
}

/**
 * Standard error payload returned by all SkillSphere AI endpoints.
 */
export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: ApiErrorDetail[];
}

/**
 * Consistent envelope for all SkillSphere AI HTTP responses.
 */
export interface ApiResponse<TData = unknown, TMeta = Record<string, unknown>> {
  success: boolean;
  message: string;
  data: TData | null;
  meta?: TMeta;
  error?: ApiErrorPayload;
  timestamp: string;
  requestId?: string;
}

/**
 * Narrowed success envelope helper type.
 */
export interface ApiSuccessResponse<TData, TMeta = Record<string, unknown>> extends ApiResponse<
  TData,
  TMeta
> {
  success: true;
  data: TData;
}

/**
 * Narrowed error envelope helper type.
 */
export interface ApiErrorResponse extends ApiResponse<null> {
  success: false;
  data: null;
  error: ApiErrorPayload;
}
