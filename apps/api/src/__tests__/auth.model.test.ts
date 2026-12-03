import { describe, expect, it } from "vitest";
import { AuthTokenModel, SessionModel, UserModel } from "../database/models/index.js";

describe("M2 Mongoose User, Session & AuthToken Schemas", () => {
  it("enforces secure defaults and strips sensitive fields in UserModel toJSON", () => {
    const user = new UserModel({
      fullName: "Amina Rahman",
      email: "AMINA@EXAMPLE.COM",
      passwordHash: "$argon2id$v=19$m=65536,t=3,p=1$salt$hash",
      failedLoginAttempts: 3,
      lockedUntil: new Date(Date.now() + 60_000),
    });

    const validationError = user.validateSync();
    expect(validationError).toBeUndefined();
    expect(user.email).toBe("amina@example.com");
    expect(user.capabilities).toEqual({ learner: true, teacher: false });
    expect(user.teacherStatus).toBe("none");
    expect(user.adminRole).toBe("none");
    expect(user.isEmailVerified).toBe(false);
    expect(user.status).toBe("active");

    const serialized = user.toJSON() as unknown as Record<string, unknown>;
    expect(serialized.passwordHash).toBeUndefined();
    expect(serialized.failedLoginAttempts).toBeUndefined();
    expect(serialized.lockedUntil).toBeUndefined();
    expect(serialized.email).toBe("amina@example.com");
  });

  it("defines unique and TTL indexes on UserModel, SessionModel, and AuthTokenModel", () => {
    const userIndexes = UserModel.schema.indexes();
    expect(userIndexes.some(([spec, opts]) => spec.email === 1 && opts.unique === true)).toBe(true);

    const sessionIndexes = SessionModel.schema.indexes();
    expect(
      sessionIndexes.some(([spec, opts]) => spec.refreshTokenHash === 1 && opts.unique === true),
    ).toBe(true);
    expect(
      sessionIndexes.some(([spec, opts]) => spec.expiresAt === 1 && opts.expireAfterSeconds === 0),
    ).toBe(true);

    const tokenIndexes = AuthTokenModel.schema.indexes();
    expect(tokenIndexes.some(([spec, opts]) => spec.tokenHash === 1 && opts.unique === true)).toBe(
      true,
    );
    expect(
      tokenIndexes.some(([spec, opts]) => spec.expiresAt === 1 && opts.expireAfterSeconds === 0),
    ).toBe(true);
  });
});
