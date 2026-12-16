import { defineConfig } from "@playwright/test";

// Tests d'écran sur la version web : `yarn e2e:build` (export web), puis `yarn e2e`.
export default defineConfig({
  testDir: ".",
  testMatch: "*.spec.ts",
  outputDir: "test-results",
  timeout: 90_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { outputFolder: "report", open: "never" }]] : "list",
  use: {
    baseURL: "http://localhost:8765",
    viewport: { width: 390, height: 844 },
    locale: "fr-FR",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node e2e/serve.mjs dist-e2e 8765",
    cwd: "..",
    port: 8765,
    reuseExistingServer: !process.env.CI,
  },
});
