import { describe, expect, it } from "vitest";
import { passwordSchema, registerSchema, updateProfileSchema } from "../auth.js";

describe("@skillsphere/validation auth schemas", () => {
  it("enforces strong password requirements", () => {
    expect(passwordSchema.safeParse("StrongPass1!").success).toBe(true);
    expect(passwordSchema.safeParse("weak").success).toBe(false);
    expect(passwordSchema.safeParse("NoNumberOrSpecial").success).toBe(false);
  });

  it("rejects unexpected privilege escalation fields via strict registerSchema", () => {
    const result = registerSchema.safeParse({
      fullName: "Amina Rahman",
      email: "amina@example.com",
      password: "StrongPassword1!",
      adminRole: "super_admin",
    });
    expect(result.success).toBe(false);
  });

  it("rejects non-http(s) avatarUrl and unknown fields in updateProfileSchema", () => {
    expect(updateProfileSchema.safeParse({ avatarUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(
      updateProfileSchema.safeParse({ capabilities: { learner: true, teacher: true } }).success,
    ).toBe(false);
    expect(
      updateProfileSchema.safeParse({
        fullName: "Amina Rahman",
        headline: "Cloud Engineer",
        avatarUrl: "https://example.com/avatar.png",
      }).success,
    ).toBe(true);
  });
});
