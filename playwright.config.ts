import { defineConfig, devices } from "@playwright/test";

/** Tegen de productiebuild. Eerst `npm run build`. */
export default defineConfig({
  testDir: "tests/e2e", testMatch: ["web.spec.ts", "tempo.spec.ts"], workers: 1, timeout: 45_000, expect: { timeout: 8_000 }, reporter: "list",
  use: { ...devices["Pixel 7"], baseURL: "http://localhost:3201", locale: "nl-NL", timezoneId: "Europe/Amsterdam", actionTimeout: 8_000, launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {} },
  webServer: [{ command: "node tests/stubs/server.mjs", url: "http://localhost:3299", reuseExistingServer: true }, { command: "npx vite preview --port 3201 --strictPort", url: "http://localhost:3201" }],
});
