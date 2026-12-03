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
]);

const SECRET_PATTERNS = [
  { name: "Private Key", regex: /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { name: "MongoDB URI with credentials", regex: /mongodb(\+srv)?:\/\/[^:\s]+:[^@\s]+@/ },
  { name: "AWS Access Key", regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: "OpenAI-style key", regex: /\bsk-[A-Za-z0-9]{20,}\b/ },
];

const findings = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath);
    } else if (entry.isFile()) {
      if (
        entry.name.endsWith(".png") ||
        entry.name.endsWith(".ico") ||
        entry.name.endsWith(".lock")
      ) {
        continue;
      }
      const content = fs.readFileSync(fullPath, "utf8");
      for (const pattern of SECRET_PATTERNS) {
        if (pattern.regex.test(content)) {
          findings.push(`${pattern.name} matched in ${path.relative(ROOT, fullPath)}`);
        }
      }
    }
  }
}

walk(ROOT);

if (findings.length > 0) {
  console.error("Potential secrets detected:");
  for (const finding of findings) {
    console.error(` - ${finding}`);
  }
  process.exit(1);
}

console.log("Secret scan passed: no hardcoded credentials or secret patterns found.");
