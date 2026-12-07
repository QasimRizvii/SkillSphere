import { ALL_ADMIN_PERMISSIONS } from "@skillsphere/shared-types";
import { emailSchema, fullNameSchema, passwordSchema } from "@skillsphere/validation";
import mongoose from "mongoose";
import { UserModel } from "../database/models/index.js";
import { connectToDatabase, disconnectFromDatabase } from "../database/mongo.js";
import { hashPassword } from "../utils/password.js";
import { recordAuditEvent } from "../utils/securityAudit.js";

export interface BootstrapAdminOptions {
  email: string;
  password: string;
  fullName: string;
}

export async function ensureAdminAccount(input: BootstrapAdminOptions): Promise<{
  id: string;
  email: string;
  fullName: string;
  created: boolean;
}> {
  const email = emailSchema.parse(input.email);
  const password = passwordSchema.parse(input.password);
  const fullName = fullNameSchema.parse(input.fullName);
  const passwordHash = await hashPassword(password);

  const existing = await UserModel.findOne({ email });
  if (existing) {
    existing.fullName = fullName;
    existing.passwordHash = passwordHash;
    existing.adminRole = "super_admin";
    existing.adminPermissions = [...ALL_ADMIN_PERMISSIONS];
    existing.capabilities = { learner: true, teacher: true };
    existing.teacherStatus = "approved";
    existing.status = "active";
    existing.isEmailVerified = true;
    existing.emailVerifiedAt = existing.emailVerifiedAt ?? new Date();
    existing.failedLoginAttempts = 0;
    existing.lockedUntil = null;
    await existing.save();

    await recordAuditEvent({
      actorId: existing._id.toString(),
      actorEmail: existing.email,
      actorRole: "super_admin",
      action: "admin.bootstrapped",
      targetType: "user",
      targetId: existing._id.toString(),
      status: "success",
      metadata: { mode: "promoted_existing" },
    });

    return {
      id: existing._id.toString(),
      email: existing.email,
      fullName: existing.fullName,
      created: false,
    };
  }

  const created = await UserModel.create({
    fullName,
    email,
    passwordHash,
    adminRole: "super_admin",
    adminPermissions: [...ALL_ADMIN_PERMISSIONS],
    capabilities: { learner: true, teacher: true },
    teacherStatus: "approved",
    status: "active",
    isEmailVerified: true,
    emailVerifiedAt: new Date(),
  });

  await recordAuditEvent({
    actorId: created._id.toString(),
    actorEmail: created.email,
    actorRole: "super_admin",
    action: "admin.bootstrapped",
    targetType: "user",
    targetId: created._id.toString(),
    status: "success",
    metadata: { mode: "created_new" },
  });

  return {
    id: created._id.toString(),
    email: created.email,
    fullName: created.fullName,
    created: true,
  };
}

async function runCli(): Promise<void> {
  const email = process.env.ADMIN_BOOTSTRAP_EMAIL ?? process.env.OWNER_BOOTSTRAP_EMAIL;
  const password = process.env.ADMIN_BOOTSTRAP_PASSWORD ?? process.env.OWNER_BOOTSTRAP_PASSWORD;
  const fullName =
    process.env.ADMIN_BOOTSTRAP_NAME ??
    process.env.OWNER_BOOTSTRAP_NAME ??
    "SkillSphere Primary Admin";

  if (!email || !password) {
    throw new Error(
      "Set ADMIN_BOOTSTRAP_EMAIL and ADMIN_BOOTSTRAP_PASSWORD in your environment before running bootstrap:admin.",
    );
  }

  await connectToDatabase();
  try {
    const result = await ensureAdminAccount({ email, password, fullName });
    console.info(
      `[SkillSphere] Primary super_admin account ${result.created ? "created" : "updated"}: ${result.email} (${result.id})`,
    );
  } finally {
    await disconnectFromDatabase();
  }
}

const isCli =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  process.argv[1]?.includes("bootstrapAdmin");

if (isCli && mongoose.connection.readyState !== 1) {
  runCli().catch((err) => {
    console.error("[SkillSphere] Admin bootstrap failed:", err);
    process.exit(1);
  });
}
