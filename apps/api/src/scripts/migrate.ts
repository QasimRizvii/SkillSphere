import { ALL_ADMIN_PERMISSIONS } from "@skillsphere/shared-types";
import mongoose from "mongoose";
import { seedDefaultCategories } from "../database/defaultCategories.js";
import {
  CourseModel,
  DEFAULT_FEATURE_FLAGS,
  DEFAULT_PLATFORM_CMS_CONTENT,
  FeatureFlagModel,
  PlatformContentModel,
  PlatformSettingsModel,
  UserModel,
} from "../database/models/index.js";
import { connectToDatabase, disconnectFromDatabase } from "../database/mongo.js";

export async function runDatabaseMigrations(): Promise<{
  usersBackfilled: number;
  legacyOwnersMigrated: number;
  coursesBackfilled: number;
  featureFlagsSeeded: number;
  categoriesSeeded: number;
  indexesSynced: number;
}> {
  const userRes = await UserModel.updateMany(
    { mfaEnabled: { $exists: false } },
    {
      $set: {
        mfaEnabled: false,
        mfaSecretEncrypted: null,
        mfaPendingSecretEncrypted: null,
        mfaBackupCodesHash: [],
      },
    },
  );

  const courseCertRes = await CourseModel.updateMany(
    { certificateSettings: { $exists: false } },
    {
      $set: {
        certificateSettings: {
          requireAllMandatoryLessons: true,
          requireAllQuizzesPassed: true,
          minimumQuizPassingPercent: 70,
          requireFinalAssessment: false,
          finalAssessmentLessonId: null,
        },
      },
    },
  );

  await CourseModel.updateMany(
    { "sections.lessons.isMandatory": { $exists: false } },
    { $set: { "sections.$[].lessons.$[les].isMandatory": true } },
    { arrayFilters: [{ "les.isMandatory": { $exists: false } }] },
  ).catch(() => {});

  await PlatformSettingsModel.updateOne(
    { key: "default" },
    { $setOnInsert: { key: "default" } },
    { upsert: true },
  );

  await PlatformContentModel.updateOne(
    { key: "default" },
    {
      $setOnInsert: {
        key: "default",
        draft: DEFAULT_PLATFORM_CMS_CONTENT,
        published: DEFAULT_PLATFORM_CMS_CONTENT,
      },
    },
    { upsert: true },
  );

  const legacyOwnerRes = await UserModel.updateMany(
    { adminRole: "owner" },
    {
      $set: {
        adminRole: "super_admin",
        adminPermissions: [...ALL_ADMIN_PERMISSIONS],
      },
    },
  );

  await UserModel.updateMany(
    {
      adminRole: "super_admin",
      $or: [{ adminPermissions: { $exists: false } }, { adminPermissions: { $size: 0 } }],
    },
    {
      $set: {
        adminPermissions: [...ALL_ADMIN_PERMISSIONS],
      },
    },
  );

  let featureFlagsSeeded = 0;
  for (const flag of DEFAULT_FEATURE_FLAGS) {
    const upserted = await FeatureFlagModel.updateOne(
      { key: flag.key },
      { $setOnInsert: flag },
      { upsert: true },
    );
    featureFlagsSeeded += upserted.upsertedCount ?? 0;
  }

  const categoriesSeeded = await seedDefaultCategories();

  const models = Object.values(mongoose.models);
  await Promise.all(models.map((m) => m.syncIndexes()));

  return {
    usersBackfilled: userRes.modifiedCount ?? 0,
    legacyOwnersMigrated: legacyOwnerRes.modifiedCount ?? 0,
    coursesBackfilled: courseCertRes.modifiedCount ?? 0,
    featureFlagsSeeded,
    categoriesSeeded,
    indexesSynced: models.length,
  };
}

async function main() {
  const isPreview = process.argv.includes("--preview");
  const connected = isPreview
    ? await connectToDatabase(
        "mongodb://127.0.0.1:27018/skillsphere_preview",
        "skillsphere_preview",
      )
    : await connectToDatabase();
  if (!connected) {
    throw new Error("Could not connect to MongoDB for migrations");
  }
  try {
    const summary = await runDatabaseMigrations();
    console.info("[SkillSphere] Migration completed safely:", summary);
  } finally {
    await disconnectFromDatabase();
  }
}

const isCli =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  process.argv[1]?.includes("migrate");

if (isCli && mongoose.connection.readyState !== 1) {
  main().catch((err) => {
    console.error("[SkillSphere] Migration failed:", err);
    process.exit(1);
  });
}
