import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const IGNORE_DIRS = new Set([
  "node_modules",
  ".git",
  ".venv",
  "venv",
  "dist",
  "build",
  "__pycache__",
  ".pytest_cache",
  "playwright-report",
  "test-results",
]);

const BINARY_EXTENSIONS = new Set([
  ".png",
  ".ico",
  ".lock",
  ".jpg",
  ".jpeg",
  ".webp",
  ".pdf",
  ".woff",
  ".woff2",
]);

const SECRET_PATTERNS = [
  { name: "Private Key", regex: /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { name: "MongoDB URI with credentials", regex: /mongodb(\+srv)?:\/\/[^:\s]+:[^@\s]+@/ },
  { name: "AWS Access Key", regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: "OpenAI-style key", regex: /\bsk-[A-Za-z0-9]{20,}\b/ },
];

function getTrackedFileSet() {
  try {
    const out = execFileSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8" });
    return new Set(
      out
        .split("\0")
        .filter(Boolean)
        .map((item) => item.replaceAll("\\", "/")),
    );
  } catch {
    return null;
  }
}

const trackedFiles = getTrackedFileSet();
const findings = [];
const skippedLocalEnvFiles = [];

function isEnvTemplateLine(line) {
  return (
    line.includes("<username>:<password>") || line.includes("=<") || /=replace_with_/i.test(line)
  );
}

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    const relPath = path.relative(ROOT, fullPath).replaceAll("\\", "/");

    if (entry.isDirectory()) {
      walk(fullPath);
      continue;
    }

    if (!entry.isFile()) continue;

    if (BINARY_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      continue;
    }

    const isLocalEnvFile =
      entry.name === ".env" || (/^\.env\..+/.test(entry.name) && entry.name !== ".env.example");
    if (isLocalEnvFile && trackedFiles !== null && !trackedFiles.has(relPath)) {
      skippedLocalEnvFiles.push(relPath);
      continue;
    }

    const content = fs.readFileSync(fullPath, "utf8");
    const lines = content.split(/\r?\n/);

    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index] ?? "";
      if (entry.name === ".env.example" && isEnvTemplateLine(line)) {
        continue;
      }

      for (const pattern of SECRET_PATTERNS) {
        if (pattern.regex.test(line)) {
          findings.push(`${pattern.name} matched in ${relPath}:${index + 1}`);
        }
      }
    }
  }
}

walk(ROOT);

if (skippedLocalEnvFiles.length > 0) {
  console.log(
    `[secret-scan] Skipped untracked gitignored local env file(s): ${skippedLocalEnvFiles.join(", ")}`,
  );
}

if (findings.length > 0) {
  console.error("Potential secrets detected:");
  for (const finding of findings) {
    console.error(` - ${finding}`);
  }
  process.exit(1);
}

console.log("Secret scan passed: no hardcoded credentials or secret patterns found.");
