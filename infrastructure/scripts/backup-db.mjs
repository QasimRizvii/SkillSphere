#!/usr/bin/env node
/**
 * Non-destructive MongoDB JSON backup utility for SkillSphere.
 * Exports every collection into timestamped JSON snapshots under infrastructure/backups/.
 * Usage: MONGODB_URI=... node infrastructure/scripts/backup-db.mjs [outputDir]
 */
import fs from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB_NAME || "skillsphere_ai";

if (!uri) {
  console.error("Error: MONGODB_URI environment variable is required.");
  process.exit(1);
}

const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
const outDir = path.resolve(process.argv[2] || `infrastructure/backups/backup-${timestamp}`);

await fs.mkdir(outDir, { recursive: true });
await mongoose.connect(uri, { dbName });

try {
  const db = mongoose.connection.db;
  const collections = await db.listCollections().toArray();
  const manifest = { createdAt: new Date().toISOString(), dbName, collections: {} };

  for (const col of collections) {
    const docs = await db.collection(col.name).find({}).toArray();
    const filePath = path.join(outDir, `${col.name}.json`);
    await fs.writeFile(filePath, JSON.stringify(docs, null, 2), "utf8");
    manifest.collections[col.name] = docs.length;
  }

  await fs.writeFile(path.join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2), "utf8");
  console.info(`[SkillSphere] Backup created at ${outDir}`, manifest.collections);
} finally {
  await mongoose.disconnect();
}
