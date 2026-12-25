import { defineConfig, devices } from "@playwright/test";

const url = process.env.TEST_DATABASE_URL ?? "postgres://movara:movara@localhost:5432/movara_test";
if (!/test/.test(new URL(url).pathname)) throw new Error("TEST_DATABASE_URL moet naar een testdatabase wijzen: de tests wissen hem.");
export const PASSWORD = "test-wachtwoord-1", TOKEN = "test-token-import";
const env = { DATABASE_URL: url, MIGRATION_DATABASE_URL: url, APP_PASSWORD: PASSWORD, SESSION_SECRET: "0123456789abcdef0123456789abcdef", IMPORT_TOKEN: TOKEN, CRON_SECRET: TOKEN, ANTHROPIC_API_KEY: "stub", ANTHROPIC_BASE_URL: "http://localhost:3299", GARMIN_PERSONAL_API_KEY: "stub", GARMIN_PERSONAL_API_BASE_URL: "http://localhost:3299" };

/** Draait tegen een productiebuild. Eerst `npm run build`. */
export default defineConfig({
  testDir: "tests/e2e", testMatch: "movara.spec.ts", workers: 1, timeout: 45_000, expect: { timeout: 6_000 }, reporter: "list",
  use: { ...devices["Pixel 7"], baseURL: "http://localhost:3200", locale: "nl-NL", timezoneId: "Europe/Amsterdam", actionTimeout: 8_000, trace: "retain-on-failure", launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {} },
  webServer: [
    { command: "node tests/stubs/server.mjs", url: "http://localhost:3299", reuseExistingServer: true },
    { command: "npx tsx scripts/reset-test.ts && npm run db:migrate && npx next start -p 3200", url: "http://localhost:3200/login", env, timeout: 60_000 },
  ],
});
