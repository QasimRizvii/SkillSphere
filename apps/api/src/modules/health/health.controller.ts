import type {
  DatabaseHealthData,
  HealthCheckData,
  ReadinessCheckData,
} from "@skillsphere/shared-types";
import type { Request, Response } from "express";
import { env } from "../../config/env.js";
import { checkDatabaseHealth } from "../../database/mongo.js";
import { sendSuccess } from "../../utils/apiResponse.js";

export async function probeAiServiceHealth(): Promise<{
  status: "healthy" | "unreachable";
  latencyMs: number | null;
}> {
  const start = Date.now();
  try {
    const res = await fetch(`${env.AI_SERVICE_URL}/health`, {
      method: "GET",
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) {
      return { status: "unreachable", latencyMs: null };
    }
    return { status: "healthy", latencyMs: Date.now() - start };
  } catch {
    return { status: "unreachable", latencyMs: null };
  }
}

export function getApiHealth(_req: Request, res: Response): void {
  const payload: HealthCheckData = {
    service: "skillsphere-api",
    status: "healthy",
    environment: env.NODE_ENV,
    version: "0.1.0",
    uptimeSeconds: Math.round(process.uptime() * 100) / 100,
  };

  sendSuccess(res, {
    statusCode: 200,
    message: "SkillSphere AI API is healthy",
    data: payload,
  });
}

export async function getDatabaseHealth(_req: Request, res: Response): Promise<void> {
  const dbResult = await checkDatabaseHealth();

  const payload: DatabaseHealthData = {
    database: "mongodb",
    databaseName: dbResult.databaseName,
    status: dbResult.connected ? "healthy" : "unhealthy",
    connectionState: dbResult.connectionState,
    latencyMs: dbResult.latencyMs,
    ...(dbResult.details ? { details: dbResult.details } : {}),
  };

  if (!dbResult.connected) {
    res.status(503).json({
      success: false,
      message: "MongoDB connection is unavailable",
      data: payload,
      error: {
        code: "DATABASE_UNAVAILABLE",
        message: dbResult.details ?? "MongoDB connection is unavailable",
      },
      timestamp: new Date().toISOString(),
      ...(res.req.requestId ? { requestId: res.req.requestId } : {}),
    });
    return;
  }

  sendSuccess(res, {
    statusCode: 200,
    message: "MongoDB connection is healthy",
    data: payload,
  });
}

export async function getReadinessHealth(_req: Request, res: Response): Promise<void> {
  const [dbResult, aiResult] = await Promise.all([checkDatabaseHealth(), probeAiServiceHealth()]);

  const dbPayload: DatabaseHealthData = {
    database: "mongodb",
    databaseName: dbResult.databaseName,
    status: dbResult.connected ? "healthy" : "unhealthy",
    connectionState: dbResult.connectionState,
    latencyMs: dbResult.latencyMs,
    ...(dbResult.details ? { details: dbResult.details } : {}),
  };

  const overallStatus = !dbResult.connected
    ? "unhealthy"
    : aiResult.status === "healthy"
      ? "healthy"
      : "degraded";

  const payload: ReadinessCheckData = {
    service: "skillsphere-api",
    status: overallStatus,
    environment: env.NODE_ENV,
    version: "0.1.0",
    uptimeSeconds: Math.round(process.uptime() * 100) / 100,
    database: dbPayload,
    aiService: aiResult,
  };

  if (!dbResult.connected) {
    res.status(503).json({
      success: false,
      message: "SkillSphere AI API is not ready: database unavailable",
      data: payload,
      error: {
        code: "READINESS_UNAVAILABLE",
        message: dbResult.details ?? "MongoDB connection is unavailable",
      },
      timestamp: new Date().toISOString(),
      ...(res.req.requestId ? { requestId: res.req.requestId } : {}),
    });
    return;
  }

  sendSuccess(res, {
    statusCode: 200,
    message:
      overallStatus === "healthy"
        ? "SkillSphere AI API and dependencies are ready"
        : "SkillSphere AI API is ready (AI sidecar unreachable; deterministic fallback active)",
    data: payload,
  });
}
