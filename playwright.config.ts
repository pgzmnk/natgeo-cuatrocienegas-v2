import { defineConfig, devices } from "@playwright/test";
import os from "os";

// Match mapbox-gl-js's own test config:
// https://github.com/mapbox/mapbox-gl-js/blob/main/vitest.config.render.chromium.ts
const isArmMac = os.platform() === "darwin" && os.arch() === "arm64";
const angleBackend = isArmMac ? "--use-angle=metal" : "--use-angle=gl";

const chromiumArgs = [
  angleBackend,
  "--disable-background-networking",
  "--disable-background-timer-throttling",
  "--disable-backgrounding-occluded-windows",
  "--disable-features=CalculateNativeWinOcclusion",
  "--disable-renderer-backgrounding",
  ...(process.env.CI ? ["--ignore-gpu-blocklist"] : []),
];

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: "html",
  timeout: 90_000,
  use: {
    baseURL: "http://localhost:3000",
  },

  projects: [
    {
      name: "chromium-desktop",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1920, height: 1080 },
        launchOptions: { args: chromiumArgs },
      },
    },
    {
      name: "chromium-mobile",
      use: {
        ...devices["Pixel 5"],
        viewport: { width: 393, height: 851 },
        launchOptions: { args: chromiumArgs },
      },
    },
  ],

  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120 * 1000,
  },
});
