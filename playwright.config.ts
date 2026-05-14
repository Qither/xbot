import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30000,
  fullyParallel: true,
  retries: 0,
  use: {
    ...devices["Desktop Chrome"],
    trace: "retain-on-failure"
  },
  reporter: [["list"]]
});
