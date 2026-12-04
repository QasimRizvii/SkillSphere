import { spawn } from "node:child_process";
import path from "node:path";

const ROOT = process.cwd();

async function waitForHttp(url, timeoutMs = 60_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

const apiProc = spawn(process.execPath, [path.resolve(ROOT, "apps/api/dist/e2eServer.js")], {
  cwd: ROOT,
  stdio: "inherit",
  env: {
    ...process.env,
    NODE_ENV: "test",
    PORT: "4010",
    WEB_URL: "http://127.0.0.1:5174",
    API_URL: "http://127.0.0.1:4010",
    CORS_ORIGINS: "http://127.0.0.1:5174",
    AUTH_RATE_LIMIT_MAX_REQUESTS: "1000",
    RATE_LIMIT_MAX_REQUESTS: "5000",
    PAYMENT_PROVIDER: "sandbox",
  },
});

const webProc = spawn(process.execPath, [path.resolve(ROOT, "tests/e2e/web-server.mjs")], {
  cwd: ROOT,
  stdio: "inherit",
  env: {
    ...process.env,
    E2E_WEB_PORT: "5174",
    VITE_API_URL: "http://127.0.0.1:4010/api/v1",
  },
});

const cleanup = () => {
  if (!apiProc.killed) apiProc.kill();
  if (!webProc.killed) webProc.kill();
};

process.on("SIGINT", () => {
  cleanup();
  process.exit(130);
});
process.on("SIGTERM", () => {
  cleanup();
  process.exit(143);
});

let exitCode = 1;
try {
  await Promise.all([
    waitForHttp("http://127.0.0.1:4010/api/v1/health"),
    waitForHttp("http://127.0.0.1:5174"),
  ]);

  const playwrightCli = path.resolve(ROOT, "node_modules/@playwright/test/cli.js");
  exitCode = await new Promise((resolve) => {
    const pwProc = spawn(process.execPath, [playwrightCli, "test"], {
      cwd: ROOT,
      stdio: "inherit",
      env: {
        ...process.env,
        PW_E2E_EXTERNAL: "1",
      },
    });
    pwProc.on("exit", (code) => resolve(code ?? 1));
  });
} finally {
  cleanup();
}

process.exit(exitCode);
