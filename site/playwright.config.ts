import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:4173/AmDeep/";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.pw.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    ...(process.env.PORTFOLIO_CHROMIUM_EXECUTABLE
      ? { launchOptions: { executablePath: process.env.PORTFOLIO_CHROMIUM_EXECUTABLE } }
      : {}),
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 4173",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
