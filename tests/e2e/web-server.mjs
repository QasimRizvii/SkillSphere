import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const ROOT = process.cwd();
const DIST_DIR = path.resolve(ROOT, "node_modules", ".cache", "e2e-web-dist");
const WEB_DIR = path.resolve(ROOT, "apps", "web");
const PORT = Number(process.env.E2E_WEB_PORT ?? 5174);

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".json": "application/json",
  ".ico": "image/x-icon",
};

// Build production web bundle targeting the local E2E API origin without touching apps/web/dist
execFileSync(
  process.execPath,
  [
    path.resolve(WEB_DIR, "node_modules", "vite", "bin", "vite.js"),
    "build",
    "--outDir",
    DIST_DIR,
    "--emptyOutDir",
  ],
  {
    cwd: WEB_DIR,
    stdio: "inherit",
    env: {
      ...process.env,
      VITE_API_URL: process.env.VITE_API_URL ?? "http://127.0.0.1:4010/api/v1",
    },
  },
);

const server = http.createServer((req, res) => {
  const urlPath = (req.url ?? "/").split("?")[0] ?? "/";
  const normalized = path.posix.normalize(urlPath).replace(/^(\.\.[/\\])+/, "");
  let filePath = path.join(DIST_DIR, normalized === "/" ? "index.html" : normalized);

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, "index.html");
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    "Content-Type": MIME_TYPES[ext] ?? "application/octet-stream",
  });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`[e2e-web] Serving production E2E bundle on http://127.0.0.1:${PORT}`);
});

const shutdown = () => {
  server.closeAllConnections?.();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 200).unref();
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
