import type {
  AuthSessionApiResponse,
  SessionsListApiResponse,
  UserProfileApiResponse,
} from "@skillsphere/api-contracts";
import type {
  ApiResponse,
  AuthSessionDto,
  AuthSessionPayload,
  PublicUserDto,
} from "@skillsphere/shared-types";
import type {
  ChangePasswordInput,
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResendVerificationInput,
  ResetPasswordInput,
  UpdateProfileInput,
  VerifyEmailInput,
} from "@skillsphere/validation";
import { apiClient } from "@/services/apiClient";

export async function registerUser(input: RegisterInput): Promise<AuthSessionPayload> {
  const response = await apiClient.post<AuthSessionApiResponse>("/auth/register", input);
  if (!response.data.data) {
    throw new Error("Registration did not return a session payload");
  }
  return response.data.data;
}

export async function loginUser(input: LoginInput): Promise<AuthSessionPayload> {
  const response = await apiClient.post<AuthSessionApiResponse>("/auth/login", input);
  if (!response.data.data) {
    throw new Error("Login did not return a session payload");
  }
  return response.data.data;
}

let inFlightRefresh: Promise<AuthSessionPayload> | null = null;

export async function refreshSession(): Promise<AuthSessionPayload> {
  if (!inFlightRefresh) {
    inFlightRefresh = apiClient
      .post<AuthSessionApiResponse>("/auth/refresh", {})
      .then((response) => {
        if (!response.data.data) {
          throw new Error("Refresh did not return a session payload");
        }
        return response.data.data;
      })
      .finally(() => {
        inFlightRefresh = null;
      });
  }
  return inFlightRefresh;
}

export async function logoutUser(): Promise<void> {
  await apiClient.post("/auth/logout", {});
}

export async function logoutAllSessions(): Promise<void> {
  await apiClient.post("/auth/logout-all", {});
}

export async function fetchCurrentUser(): Promise<PublicUserDto> {
  const response = await apiClient.get<UserProfileApiResponse>("/auth/me");
  if (!response.data.data) {
    throw new Error("User profile payload was empty");
  }
  return response.data.data.user;
}

export async function fetchActiveSessions(): Promise<AuthSessionDto[]> {
  const response = await apiClient.get<SessionsListApiResponse>("/auth/sessions");
  return response.data.data?.sessions ?? [];
}

export async function revokeActiveSession(sessionId: string): Promise<void> {
  await apiClient.delete(`/auth/sessions/${sessionId}`);
}

export async function verifyEmailToken(input: VerifyEmailInput): Promise<PublicUserDto> {
  const response = await apiClient.post<ApiResponse<{ verified: boolean; user: PublicUserDto }>>(
    "/auth/verify-email",
    input,
  );
  if (!response.data.data?.user) {
    throw new Error("Email verification response was empty");
  }
  return response.data.data.user;
}

export async function resendVerificationEmail(input: ResendVerificationInput): Promise<string> {
  const response = await apiClient.post<ApiResponse<{ accepted: boolean }>>(
    "/auth/resend-verification",
    input,
  );
  return response.data.message;
}

export async function requestPasswordReset(input: ForgotPasswordInput): Promise<string> {
  const response = await apiClient.post<ApiResponse<{ accepted: boolean }>>(
    "/auth/forgot-password",
    input,
  );
  return response.data.message;
}

export async function resetPasswordWithToken(input: ResetPasswordInput): Promise<string> {
  const response = await apiClient.post<ApiResponse<{ reset: boolean }>>(
    "/auth/reset-password",
    input,
  );
  return response.data.message;
}

export async function updateUserProfile(input: UpdateProfileInput): Promise<PublicUserDto> {
  const response = await apiClient.patch<UserProfileApiResponse>("/users/me", input);
  if (!response.data.data?.user) {
    throw new Error("Updated profile response was empty");
  }
  return response.data.data.user;
}

export async function changeUserPassword(input: ChangePasswordInput): Promise<string> {
  const response = await apiClient.post<ApiResponse<{ changed: boolean }>>(
    "/users/me/change-password",
    input,
  );
  return response.data.message;
}
