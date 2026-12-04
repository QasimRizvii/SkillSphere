/**
 * Overall status reported by service health checks.
 */
export type ServiceHealthStatus = "healthy" | "degraded" | "unhealthy";

/**
 * Database connection state reported by database health checks.
 */
export type DatabaseConnectionState = "connected" | "connecting" | "disconnecting" | "disconnected";

/**
 * Payload for GET /api/v1/health.
 */
export interface HealthCheckData {
  service: string;
  status: ServiceHealthStatus;
  environment: string;
  version: string;
  uptimeSeconds: number;
}

/**
 * Payload for GET /api/v1/health/database.
 */
export interface DatabaseHealthData {
  database: "mongodb";
  databaseName: string;
  status: ServiceHealthStatus;
  connectionState: DatabaseConnectionState;
  latencyMs: number | null;
  details?: string;
}

/**
 * Payload for GET /api/v1/health/ready.
 */
export interface ReadinessCheckData {
  service: string;
  status: ServiceHealthStatus;
  environment: string;
  version: string;
  uptimeSeconds: number;
  database: DatabaseHealthData;
  aiService: {
    status: "healthy" | "unreachable";
    latencyMs: number | null;
  };
}
