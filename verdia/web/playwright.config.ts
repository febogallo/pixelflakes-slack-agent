import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";
import { chromium } from "@playwright/test";

// Use the bundled browser when it is installed; otherwise fall back to a system chromium (CI sandboxes).
const SYSTEM_CHROMIUM = "/opt/pw-browsers/chromium";
let executablePath: string | undefined;
try {
  if (!existsSync(chromium.executablePath()) && existsSync(SYSTEM_CHROMIUM)) executablePath = SYSTEM_CHROMIUM;
} catch {
  if (existsSync(SYSTEM_CHROMIUM)) executablePath = SYSTEM_CHROMIUM;
}

export default defineConfig({
  testDir: "./e2e",
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  outputDir: "test-results",
  use: {
    baseURL: "http://localhost:4173",
    ...devices["Pixel 7"],
    trace: "off",
    video: "off",
    screenshot: "off",
    serviceWorkers: "block",
    launchOptions: executablePath ? { executablePath, args: ["--no-sandbox"] } : { args: ["--no-sandbox"] },
  },
  webServer: [
    {
      // API in MOCK mode, no latency, mock weather
      command: "npx tsx src/index.ts",
      cwd: "../server",
      env: { MOCK: "1", MOCK_LATENCY_MS: "0", MOCK_WEATHER: "1", PORT: "8787" },
      url: "http://localhost:8787/api/health",
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      // the production build, served by vite preview (proxies /api to the mock server)
      command: "npm run build && npx vite preview --port 4173 --strictPort",
      url: "http://localhost:4173",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
