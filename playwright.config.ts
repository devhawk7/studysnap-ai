import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests/e2e",
  workers: 2,
  use: {
    baseURL: "http://127.0.0.1:3124",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
  webServer: {
    command: "npm run start -- -H 127.0.0.1 -p 3124",
    url: "http://127.0.0.1:3124",
    reuseExistingServer: !process.env.CI,
  },
});
