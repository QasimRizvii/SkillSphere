import type { ApiErrorResponse, AuthSessionPayload } from "@skillsphere/shared-types";
import type { AuthSessionApiResponse } from "@skillsphere/api-contracts";
import axios, { type AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from "axios";
import { webEnv } from "@/constants/env";
import { useAuthStore } from "@/store/authStore";

export class ApiClientError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, statusCode: number, code = "API_ERROR") {
    super(message);
    this.name = "ApiClientError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

export const apiClient: AxiosInstance = axios.create({
  baseURL: webEnv.VITE_API_URL,
  timeout: 10_000,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

let activeRefreshPromise: Promise<AuthSessionPayload | null> | null = null;

/**
 * Single shared refresh lock across App initialization, AuthService, and 401 retry interceptor
 * so concurrent calls never send duplicate rotating refresh cookies.
 */
export async function refreshAccessTokenOnce(): Promise<AuthSessionPayload | null> {
  if (!activeRefreshPromise) {
    activeRefreshPromise = axios
      .post<AuthSessionApiResponse>(
        `${webEnv.VITE_API_URL}/auth/refresh`,
        {},
        {
          withCredentials: true,
          timeout: 15_000,
        },
      )
      .then((res) => {
        const data = res.data.data;
        if (data) {
          useAuthStore.getState().setSession({
            accessToken: data.accessToken,
            user: data.user,
          });
          return data;
        }
        return null;
      })
      .catch(() => {
        useAuthStore.getState().clearSession();
        return null;
      })
      .finally(() => {
        activeRefreshPromise = null;
      });
  }

  return activeRefreshPromise;
}

apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (typeof FormData !== "undefined" && config.data instanceof FormData && config.headers) {
    delete config.headers["Content-Type"];
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorResponse>) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;
    const statusCode = error.response?.status ?? 0;
    const requestUrl = originalRequest?.url ?? "";
    const isAuthMutation =
      requestUrl.includes("/auth/login") ||
      requestUrl.includes("/auth/register") ||
      requestUrl.includes("/auth/refresh");

    if (
      statusCode === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isAuthMutation &&
      useAuthStore.getState().accessToken
    ) {
      originalRequest._retry = true;
      const refreshed = await refreshAccessTokenOnce();
      if (refreshed?.accessToken) {
        originalRequest.headers.Authorization = `Bearer ${refreshed.accessToken}`;
        return apiClient(originalRequest);
      }
    }

    const apiPayload = error.response?.data?.error;
    const message = apiPayload?.message ?? error.message ?? "Unexpected network error";
    const code = apiPayload?.code ?? "NETWORK_ERROR";
    return Promise.reject(new ApiClientError(message, statusCode, code));
  },
);
