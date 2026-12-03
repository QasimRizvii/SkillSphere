import { describe, expect, it } from "vitest";
import type { ApiResponse, PaginationMeta } from "../index.js";

describe("@skillsphere/shared-types", () => {
  it("supports typed API response envelopes and pagination metadata", () => {
    const pagination: PaginationMeta = {
      page: 1,
      limit: 20,
      totalItems: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPreviousPage: false,
    };

    const envelope: ApiResponse<{ pagination: PaginationMeta }> = {
      success: true,
      message: "OK",
      data: { pagination },
      timestamp: new Date().toISOString(),
    };

    expect(envelope.success).toBe(true);
    expect(envelope.data?.pagination.limit).toBe(20);
  });
});
