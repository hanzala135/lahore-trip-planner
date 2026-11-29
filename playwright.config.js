// Playwright end-to-end tests. Run: npx playwright install chromium (first time), then npm run test:e2e
const { defineConfig } = require("@playwright/test");
module.exports = defineConfig({
  testDir: "./tests",
  timeout: 30000,
  retries: 0,
  workers: 1, // tests share one server (alert state), so run them one at a time
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: {
    baseURL: process.env.BASE_URL || "http://localhost:3000",
    viewport: { width: 400, height: 860 },  // phone-sized screen
    screenshot: "only-on-failure",
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}
  },
  // starts the backend automatically unless BASE_URL points at a deployed site (e.g. Netlify)
  webServer: process.env.BASE_URL ? undefined : { command: "npm start", url: "http://localhost:3000/api/health", reuseExistingServer: true, env: { TP_DB: require("path").join(require("os").tmpdir(), "tp-e2e-db.json") } }
});
