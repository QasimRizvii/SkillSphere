import { describe, expect, it } from "vitest";
import { objectIdSchema, paginationQuerySchema } from "../common.js";

describe("@skillsphere/validation", () => {
  it("applies default pagination values and enforces bounds", () => {
    expect(paginationQuerySchema.parse({})).toEqual({ page: 1, limit: 20 });
    expect(() => paginationQuerySchema.parse({ page: 0, limit: 10 })).toThrow();
    expect(() => paginationQuerySchema.parse({ page: 1, limit: 101 })).toThrow();
  });

  it("validates 24-character hex ObjectId strings", () => {
    expect(objectIdSchema.safeParse("507f1f77bcf86cd799439011").success).toBe(true);
    expect(objectIdSchema.safeParse("not-an-object-id").success).toBe(false);
  });
});
