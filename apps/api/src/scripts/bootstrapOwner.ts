import { emailSchema, fullNameSchema, passwordSchema } from "@skillsphere/validation";
import mongoose from "mongoose";
import { UserModel } from "../database/models/index.js";
import { connectToDatabase, disconnectFromDatabase } from "../database/mongo.js";
import { hashPassword } from "../utils/password.js";
import { recordAuditEvent } from "../utils/securityAudit.js";

export interface BootstrapOwnerOptions {
  email: string;
  password: string;
  fullName: string;
}

export async function ensureOwnerAccount(input: BootstrapOwnerOptions): Promise<{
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
    existing.adminRole = "owner";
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
      actorRole: "owner",
      action: "owner.bootstrapped",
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
    adminRole: "owner",
    capabilities: { learner: true, teacher: true },
    teacherStatus: "approved",
    status: "active",
    isEmailVerified: true,
    emailVerifiedAt: new Date(),
  });

  await recordAuditEvent({
    actorId: created._id.toString(),
    actorEmail: created.email,
    actorRole: "owner",
    action: "owner.bootstrapped",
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
  const email = process.env.OWNER_BOOTSTRAP_EMAIL;
  const password = process.env.OWNER_BOOTSTRAP_PASSWORD;
  const fullName = process.env.OWNER_BOOTSTRAP_NAME ?? "SkillSphere Founder";

  if (!email || !password) {
    throw new Error(
      "Set OWNER_BOOTSTRAP_EMAIL and OWNER_BOOTSTRAP_PASSWORD in your environment before running bootstrap:owner.",
    );
  }

  await connectToDatabase();
  try {
    const result = await ensureOwnerAccount({ email, password, fullName });
    console.info(
      `[SkillSphere] Owner account ${result.created ? "created" : "updated"}: ${result.email} (${result.id})`,
    );
  } finally {
    await disconnectFromDatabase();
  }
}

const executedDirectly =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  process.argv[1]?.includes("bootstrapOwner");

if (executedDirectly && mongoose.connection.readyState !== 1) {
  runCli().catch((error) => {
    console.error("[SkillSphere] Owner bootstrap failed:", error);
    process.exit(1);
  });
}
