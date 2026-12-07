import { ALL_ADMIN_PERMISSIONS } from "@skillsphere/shared-types";
import mongoose from "mongoose";
import { afterEach, describe, expect, it, vi } from "vitest";
import { UserModel } from "../database/models/index.js";
import { ensureAdminAccount } from "../scripts/bootstrapAdmin.js";
import { verifyPassword } from "../utils/password.js";

describe("bootstrapAdmin ensureAdminAccount", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("creates a verified super_admin with argon2 password hash and all 12 permissions", async () => {
    vi.spyOn(UserModel, "findOne").mockResolvedValue(null);
    let persistedPayload: Record<string, unknown> | null = null;
    vi.spyOn(UserModel, "create").mockImplementation((async (doc: Record<string, unknown>) => {
      persistedPayload = doc;
      return {
        _id: new mongoose.Types.ObjectId("65f1f77bcf86cd7994390999"),
        email: doc.email,
        fullName: doc.fullName,
      };
    }) as never);

    const result = await ensureAdminAccount({
      email: "Admin.Test@Example.com",
      password: "Str0ng!TempPassword",
    });

    expect(result.created).toBe(true);
    expect(result.email).toBe("admin.test@example.com");
    expect(result.adminRole).toBe("super_admin");
    expect(result.permissionsCount).toBe(12);
    expect(persistedPayload).not.toBeNull();
    expect(persistedPayload!.adminRole).toBe("super_admin");
    expect(persistedPayload!.adminPermissions).toEqual([...ALL_ADMIN_PERMISSIONS]);
    expect(persistedPayload!.isEmailVerified).toBe(true);
    expect(persistedPayload!.passwordHash).not.toBe("Str0ng!TempPassword");
    expect(
      await verifyPassword(String(persistedPayload!.passwordHash), "Str0ng!TempPassword"),
    ).toBe(true);
  });

  it("idempotently promotes an existing account without overwriting its name", async () => {
    const existingDoc = {
      _id: new mongoose.Types.ObjectId("65f1f77bcf86cd7994390888"),
      email: "existing.user@example.com",
      fullName: "Existing Educator Name",
      passwordHash: "old_hash",
      adminRole: "none",
      adminPermissions: [] as string[],
      capabilities: { learner: true, teacher: false },
      teacherStatus: "none",
      status: "active",
      isEmailVerified: false,
      emailVerifiedAt: null as Date | null,
      failedLoginAttempts: 4,
      lockedUntil: new Date(Date.now() + 60_000),
      save: vi.fn(async () => undefined),
    };

    vi.spyOn(UserModel, "findOne").mockResolvedValue(existingDoc as never);
    const createSpy = vi.spyOn(UserModel, "create");

    const result = await ensureAdminAccount({
      email: "existing.user@example.com",
      password: "Updated!Password9",
    });

    expect(createSpy).not.toHaveBeenCalled();
    expect(existingDoc.save).toHaveBeenCalledTimes(1);
    expect(result.created).toBe(false);
    expect(result.fullName).toBe("Existing Educator Name");
    expect(existingDoc.adminRole).toBe("super_admin");
    expect(existingDoc.adminPermissions).toHaveLength(12);
    expect(existingDoc.failedLoginAttempts).toBe(0);
    expect(existingDoc.lockedUntil).toBeNull();
    expect(await verifyPassword(existingDoc.passwordHash, "Updated!Password9")).toBe(true);
  });
});
