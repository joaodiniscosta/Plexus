import { defineConfig, devices } from "@playwright/test";

// The built app, on a computer and on an iPhone's browser engine.
export default defineConfig({
  testDir: "tests/browser",
  timeout: 60000, // without a graphics card the glass is drawn slowly
  expect: { timeout: 15000 },
  workers: 1, // two at once draw it twice as slowly
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: { baseURL: "http://localhost:4173/", trace: "retain-on-failure" },
  webServer: [
    { command: "npm run preview -- --port 4173 --strictPort", url: "http://localhost:4173/" },
    { command: "node tests/browser/network.js", url: "http://localhost:4174/" }, // the same app with a local chain
  ],
  projects: [
    { name: "computer", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "phone", use: { ...devices["iPhone 15"] } },
  ],
});
