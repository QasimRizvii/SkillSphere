#!/usr/bin/env node
/**
 * Restore utility for SkillSphere JSON backups created by backup-db.mjs.
 * Usage: MONGODB_URI=... node infrastructure/scripts/restore-db.mjs <backupDir> [--replace]
 */
import fs from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB_NAME || "skillsphere_ai";
const backupDir = process.argv[2];
const replaceExisting = process.argv.includes("--replace");

if (!uri || !backupDir) {
  console.error(
    "Usage: MONGODB_URI=... node infrastructure/scripts/restore-db.mjs <backupDir> [--replace]",
  );
  process.exit(1);
}

const resolvedDir = path.resolve(backupDir);
const files = (await fs.readdir(resolvedDir)).filter(
  (f) => f.endsWith(".json") && f !== "manifest.json",
);

await mongoose.connect(uri, { dbName });

try {
  const db = mongoose.connection.db;
  for (const file of files) {
    const colName = file.replace(/\.json$/, "");
    const raw = await fs.readFile(path.join(resolvedDir, file), "utf8");
    const docs = JSON.parse(raw);
    if (!Array.isArray(docs) || docs.length === 0) continue;

    const col = db.collection(colName);
    if (replaceExisting) {
      await col.deleteMany({});
      await col.insertMany(docs, { ordered: false });
    } else {
      for (const doc of docs) {
        if (doc._id) {
          await col.updateOne({ _id: doc._id }, { $setOnInsert: doc }, { upsert: true });
        }
      }
    }
    console.info(`[SkillSphere] Restored ${docs.length} documents into ${colName}`);
  }
} finally {
  await mongoose.disconnect();
}
