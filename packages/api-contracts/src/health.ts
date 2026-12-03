import { z } from "zod";
import type { ApiResponse, DatabaseHealthData, HealthCheckData } from "@skillsphere/shared-types";
import { nonEmptyStringSchema } from "@skillsphere/validation";

/**
 * Base path prefix for v1 API endpoints.
 */
export const API_V1_PREFIX = "/api/v1" as const;

/**
 * Canonical health endpoint paths.
 */
export const HEALTH_ENDPOINTS = {
  service: `${API_V1_PREFIX}/health`,
  database: `${API_V1_PREFIX}/health/database`,
} as const;

export const serviceHealthStatusSchema = z.enum(["healthy", "degraded", "unhealthy"]);

export const healthCheckDataSchema = z.object({
  service: nonEmptyStringSchema,
  status: serviceHealthStatusSchema,
  environment: nonEmptyStringSchema,
  version: nonEmptyStringSchema,
  uptimeSeconds: z.number().nonnegative(),
});

export const databaseHealthDataSchema = z.object({
  database: z.literal("mongodb"),
  databaseName: nonEmptyStringSchema,
  status: serviceHealthStatusSchema,
  connectionState: z.enum(["connected", "connecting", "disconnecting", "disconnected"]),
  latencyMs: z.number().nonnegative().nullable(),
  details: z.string().optional(),
});

export type HealthCheckApiResponse = ApiResponse<HealthCheckData>;
export type DatabaseHealthApiResponse = ApiResponse<DatabaseHealthData>;
