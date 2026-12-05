import mongoose from "mongoose";
import {
  CourseModel,
  DEFAULT_PLATFORM_CMS_CONTENT,
  PlatformContentModel,
  PlatformSettingsModel,
  UserModel,
} from "../database/models/index.js";
import { connectToDatabase, disconnectFromDatabase } from "../database/mongo.js";

export async function runDatabaseMigrations(): Promise<{
  usersBackfilled: number;
  coursesBackfilled: number;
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

  const models = Object.values(mongoose.models);
  await Promise.all(models.map((m) => m.syncIndexes()));

  return {
    usersBackfilled: userRes.modifiedCount ?? 0,
    coursesBackfilled: courseCertRes.modifiedCount ?? 0,
    indexesSynced: models.length,
  };
}

async function main() {
  await connectToDatabase();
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
