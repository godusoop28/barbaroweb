import { defineConfig, devices } from "@playwright/test";

/**
 * Pruebas E2E de flujos críticos. Requieren:
 *  - API en ejecución con datos de demostración (perfil dev): http://localhost:8080
 *  - Frontend: se inicia automáticamente con `npm run dev` si no está corriendo.
 * Variables: E2E_BASE_URL, E2E_USER, E2E_PASSWORD.
 */
export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    locale: "es-MX",
    timezoneId: "America/Mexico_City",
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    { name: "escritorio", dependencies: ["setup"], testIgnore: /responsive\.spec\.ts/, use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "movil", dependencies: ["setup"], testMatch: /responsive\.spec\.ts/, use: { ...devices["Pixel 7"] } },
  ],
  webServer: process.env.E2E_BASE_URL ? undefined : { command: "npm run dev", url: "http://localhost:3000/login", reuseExistingServer: true, timeout: 120_000 },
});
