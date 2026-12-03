import { HEALTH_ENDPOINTS } from "@skillsphere/api-contracts";
import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { createApp } from "../app.js";
import { errorHandler } from "../middleware/errorHandler.js";
import { validateRequest } from "../middleware/validateRequest.js";

describe("SkillSphere AI API Foundation", () => {
  const app = createApp();

  it("GET /api/v1/health returns real healthy service metadata and security headers", async () => {
    const response = await request(app).get(HEALTH_ENDPOINTS.service);

    expect(response.status).toBe(200);
    expect(response.headers["x-powered-by"]).toBeUndefined();
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["x-request-id"]).toBeTruthy();

    expect(response.body.success).toBe(true);
    expect(response.body.data).toMatchObject({
      service: "skillsphere-api",
      status: "healthy",
      version: "0.1.0",
    });
    expect(typeof response.body.data.uptimeSeconds).toBe("number");
  });

  it("GET /api/v1/health/database accurately reports disconnected state when MongoDB is not connected", async () => {
    const response = await request(app).get(HEALTH_ENDPOINTS.database);

    expect(response.status).toBe(503);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe("DATABASE_UNAVAILABLE");
    expect(response.body.data).toMatchObject({
      database: "mongodb",
      status: "unhealthy",
      connectionState: "disconnected",
      latencyMs: null,
    });
  });

  it("returns structured 404 JSON for unknown routes", async () => {
    const response = await request(app).get("/api/v1/does-not-exist");

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe("ROUTE_NOT_FOUND");
  });

  it("validates requests cleanly with validateRequest middleware", async () => {
    const testApp = express();
    testApp.use(express.json());
    testApp.post(
      "/validate-test",
      validateRequest({
        body: z.object({ title: z.string().min(3) }),
      }),
      (_req, res) => {
        res.status(200).json({ ok: true });
      },
    );
    testApp.use(errorHandler);

    const invalidRes = await request(testApp).post("/validate-test").send({ title: "ab" });
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.error.code).toBe("VALIDATION_ERROR");

    const validRes = await request(testApp).post("/validate-test").send({ title: "SkillSphere" });
    expect(validRes.status).toBe(200);
    expect(validRes.body).toEqual({ ok: true });
  });
});
