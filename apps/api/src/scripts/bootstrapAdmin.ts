import { ALL_ADMIN_PERMISSIONS } from "@skillsphere/shared-types";
import { emailSchema, fullNameSchema, passwordSchema } from "@skillsphere/validation";
import mongoose from "mongoose";
import { env } from "../config/env.js";
import { UserModel } from "../database/models/index.js";
import { connectToDatabase, disconnectFromDatabase } from "../database/mongo.js";
import { hashPassword } from "../utils/password.js";
import { recordAuditEvent } from "../utils/securityAudit.js";

export interface BootstrapAdminOptions {
  email: string;
  password: string;
  fullName?: string;
}

export async function ensureAdminAccount(input: BootstrapAdminOptions): Promise<{
  id: string;
  email: string;
  fullName: string;
  adminRole: "super_admin";
  permissionsCount: number;
  created: boolean;
}> {
  const email = emailSchema.parse(input.email);
  const password = passwordSchema.parse(input.password);
  const explicitName = input.fullName?.trim()
    ? fullNameSchema.parse(input.fullName.trim())
    : undefined;
  const passwordHash = await hashPassword(password);

  const existing = await UserModel.findOne({ email });
  if (existing) {
    if (explicitName) {
      existing.fullName = explicitName;
    }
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
      adminRole: "super_admin",
      permissionsCount: ALL_ADMIN_PERMISSIONS.length,
      created: false,
    };
  }

  const createdFullName = explicitName ?? "SkillSphere Primary Admin";
  const created = await UserModel.create({
    fullName: createdFullName,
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
    adminRole: "super_admin",
    permissionsCount: ALL_ADMIN_PERMISSIONS.length,
    created: true,
  };
}

async function runCli(): Promise<void> {
  const email =
    process.env.ADMIN_EMAIL ??
    process.env.ADMIN_BOOTSTRAP_EMAIL ??
    process.env.OWNER_BOOTSTRAP_EMAIL;
  const password =
    process.env.ADMIN_PASSWORD ??
    process.env.ADMIN_BOOTSTRAP_PASSWORD ??
    process.env.OWNER_BOOTSTRAP_PASSWORD;
  const fullName =
    process.env.ADMIN_NAME ?? process.env.ADMIN_BOOTSTRAP_NAME ?? process.env.OWNER_BOOTSTRAP_NAME;

  if (!email || !password) {
    throw new Error(
      "Set ADMIN_EMAIL and ADMIN_PASSWORD (or ADMIN_BOOTSTRAP_EMAIL and ADMIN_BOOTSTRAP_PASSWORD) before running bootstrap:admin.",
    );
  }

  const isPreviewTarget = process.argv.includes("--preview");
  const targetUri = isPreviewTarget
    ? "mongodb://127.0.0.1:27018/skillsphere_preview"
    : env.MONGODB_URI;
  const targetDbName = isPreviewTarget ? "skillsphere_preview" : env.MONGODB_DB_NAME;

  const connected = await connectToDatabase(targetUri, targetDbName);
  if (!connected) {
    throw new Error(`Could not connect to MongoDB database "${targetDbName}".`);
  }

  try {
    const result = await ensureAdminAccount({ email, password, fullName });
    console.info(
      `[SkillSphere] Primary super_admin account ${result.created ? "created" : "updated"} in "${targetDbName}": ${result.email} (${result.id}) with ${result.permissionsCount} permissions.`,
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
    const message = err instanceof Error ? err.message : "Admin bootstrap failed";
    console.error("[SkillSphere] Admin bootstrap failed:", message);
    process.exit(1);
  });
}
