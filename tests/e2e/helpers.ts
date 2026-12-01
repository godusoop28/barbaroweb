import { expect, type Page } from "@playwright/test";

export const USER = process.env.E2E_USER ?? "admin@barbaro.local";
export const PASSWORD = process.env.E2E_PASSWORD ?? "Barbaro2026";

export async function login(page: Page, email = USER, password = PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL("**/dashboard");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Hola");
}

export const ADMIN_STATE = "tests/.auth/admin.json";
export const VENTAS_STATE = "tests/.auth/ventas.json";
