import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 90_000,
  expect: {
    timeout: 15_000,
  },
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:5174",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  ...(process.env.PW_E2E_EXTERNAL === "1"
    ? {}
    : {
        webServer: [
          {
            command: "node apps/api/dist/e2eServer.js",
            url: "http://127.0.0.1:4010/api/v1/health",
            reuseExistingServer: false,
            timeout: 60_000,
            env: {
              NODE_ENV: "test",
              PORT: "4010",
              WEB_URL: "http://127.0.0.1:5174",
              API_URL: "http://127.0.0.1:4010",
              CORS_ORIGINS: "http://127.0.0.1:5174",
              AUTH_RATE_LIMIT_MAX_REQUESTS: "1000",
              RATE_LIMIT_MAX_REQUESTS: "5000",
              PAYMENT_PROVIDER: "sandbox",
            },
          },
          {
            command: "node tests/e2e/web-server.mjs",
            url: "http://127.0.0.1:5174",
            reuseExistingServer: false,
            timeout: 60_000,
            env: {
              E2E_WEB_PORT: "5174",
              VITE_API_URL: "http://127.0.0.1:4010/api/v1",
            },
          },
        ],
      }),
});
