import { describe, expect, it } from "vitest";
import { API_V1_PREFIX, HEALTH_ENDPOINTS, healthCheckDataSchema } from "../health.js";

describe("@skillsphere/api-contracts", () => {
  it("exposes expected v1 health endpoint paths", () => {
    expect(API_V1_PREFIX).toBe("/api/v1");
    expect(HEALTH_ENDPOINTS.service).toBe("/api/v1/health");
    expect(HEALTH_ENDPOINTS.database).toBe("/api/v1/health/database");
  });

  it("validates health check payloads with shared schema", () => {
    const parsed = healthCheckDataSchema.safeParse({
      service: "skillsphere-api",
      status: "healthy",
      environment: "test",
      version: "0.1.0",
      uptimeSeconds: 1.25,
    });
    expect(parsed.success).toBe(true);
  });
});
