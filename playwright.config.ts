import { defineConfig, devices } from "@playwright/test";

// Started by scripts/e2e.mjs, which owns the database and the server.
export default defineConfig({
  testDir: "tests/e2e",
  workers: 3,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: { baseURL: "http://localhost:3100", ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, trace: "retain-on-failure" },
  projects: [
    { name: "main", testIgnore: /ads\.spec/ },
    { name: "ads", testMatch: /ads\.spec/ },
  ],
});
