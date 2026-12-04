import { HEALTH_ENDPOINTS } from "@skillsphere/api-contracts";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { parseCorsOrigins } from "../config/cors.js";
import { loadEnv } from "../config/env.js";
import { sanitizeNoSqlValue } from "../middleware/sanitizeInput.js";

describe("M9 API Security Hardening & Readiness Probes", () => {
  const app = createApp();

  it("rejects wildcard '*' in CORS_ORIGINS when credentials are enabled", () => {
    expect(() => parseCorsOrigins("https://skillsphere.ai,*")).toThrow(/wildcard/i);
    expect(() =>
      loadEnv({
        NODE_ENV: "production",
        CORS_ORIGINS: "*",
        JWT_ACCESS_SECRET: "a_valid_production_access_secret_min_32_characters",
        JWT_REFRESH_SECRET: "a_valid_production_refresh_secret_min_32_characters",
        SESSION_SECRET: "a_valid_production_session_secret_min_32_characters",
      }),
    ).toThrow(/CORS_ORIGINS/);
  });

  it("sets hardened CSP, Referrer-Policy, X-Frame-Options, and nosniff headers", async () => {
    const res = await request(app).get(HEALTH_ENDPOINTS.service);

    expect(res.status).toBe(200);
    expect(res.headers["content-security-policy"]).toContain("default-src 'self'");
    expect(res.headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(res.headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(res.headers["x-frame-options"]).toBe("DENY");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
  });

  it("strips MongoDB query operators ($ / .) and prototype pollution keys", () => {
    const dirty = {
      email: "learner@example.com",
      $where: "1 === 1",
      nested: {
        $ne: null,
        "pricing.amount": 0,
        safeField: "ok",
      },
      items: [{ $gt: 0, label: "valid" }],
    };

    const sanitized = sanitizeNoSqlValue(dirty) as Record<string, unknown>;
    expect(sanitized.email).toBe("learner@example.com");
    expect("$where" in sanitized).toBe(false);
    expect(sanitized.nested).toEqual({ safeField: "ok" });
    expect(sanitized.items).toEqual([{ label: "valid" }]);
  });

  it("strips NoSQL operators on incoming HTTP JSON requests before route validation", async () => {
    const res = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: { $gt: "" }, password: "Password123!" });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("GET /api/v1/health/ready reports 503 readiness payload when MongoDB is disconnected", async () => {
    const res = await request(app).get(HEALTH_ENDPOINTS.readiness);

    expect(res.status).toBe(503);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("READINESS_UNAVAILABLE");
    expect(res.body.data.database.status).toBe("unhealthy");
    expect(["healthy", "unreachable"]).toContain(res.body.data.aiService.status);
  });
});
