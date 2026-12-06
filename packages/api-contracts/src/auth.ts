import type {
  ApiResponse,
  AuthSessionDto,
  AuthSessionPayload,
  MfaSetupPayload,
  PublicUserDto,
  VerificationStatusPayload,
} from "@skillsphere/shared-types";
import { API_V1_PREFIX } from "./health.js";

export const AUTH_ENDPOINTS = {
  register: `${API_V1_PREFIX}/auth/register`,
  login: `${API_V1_PREFIX}/auth/login`,
  refresh: `${API_V1_PREFIX}/auth/refresh`,
  logout: `${API_V1_PREFIX}/auth/logout`,
  logoutAll: `${API_V1_PREFIX}/auth/logout-all`,
  me: `${API_V1_PREFIX}/auth/me`,
  mfaSetup: `${API_V1_PREFIX}/auth/mfa/setup`,
  mfaEnable: `${API_V1_PREFIX}/auth/mfa/enable`,
  mfaDisable: `${API_V1_PREFIX}/auth/mfa/disable`,
  verifyEmail: `${API_V1_PREFIX}/auth/verify-email`,
  resendVerification: `${API_V1_PREFIX}/auth/resend-verification`,
  forgotPassword: `${API_V1_PREFIX}/auth/forgot-password`,
  resetPassword: `${API_V1_PREFIX}/auth/reset-password`,
  sessions: `${API_V1_PREFIX}/auth/sessions`,
  revokeOtherSessions: `${API_V1_PREFIX}/auth/sessions/others`,
} as const;

export const USER_ENDPOINTS = {
  me: `${API_V1_PREFIX}/users/me`,
  avatar: `${API_V1_PREFIX}/users/me/avatar`,
  changePassword: `${API_V1_PREFIX}/users/me/change-password`,
  teacherCheck: `${API_V1_PREFIX}/users/teacher-check`,
  adminCheck: `${API_V1_PREFIX}/users/admin-check`,
} as const;

export type AuthSessionApiResponse = ApiResponse<AuthSessionPayload>;
export type MfaSetupApiResponse = ApiResponse<MfaSetupPayload>;
export type UserProfileApiResponse = ApiResponse<{ user: PublicUserDto }>;
export type SessionsListApiResponse = ApiResponse<{ sessions: AuthSessionDto[] }>;
export type VerificationApiResponse = ApiResponse<VerificationStatusPayload>;
