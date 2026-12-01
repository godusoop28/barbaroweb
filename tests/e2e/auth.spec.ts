import { expect, test } from "@playwright/test";
import { ADMIN_STATE, VENTAS_STATE } from "./helpers";

test("redirige a inicio de sesión sin sesión", async ({ page }) => {
  await page.goto("/cotizaciones");
  await expect(page).toHaveURL(/\/login\?next=%2Fcotizaciones/);
});

test("credenciales incorrectas muestran un mensaje claro", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill("admin@barbaro.local");
  await page.getByLabel("Contraseña").fill("incorrecta-123");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("Correo o contraseña incorrectos.")).toBeVisible();
});

test("validación del formulario de acceso", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("Escribe tu correo.")).toBeVisible();
});

test.describe("con sesión", () => {
test.use({ storageState: ADMIN_STATE });
test("los tokens no son accesibles desde JavaScript", async ({ page, context }) => {
  await page.goto("/dashboard");
  const visible = await page.evaluate(() => document.cookie);
  expect(visible).not.toContain("bar_at");
  expect(visible).not.toContain("bar_rt");
  const cookies = await context.cookies();
  expect(cookies.find((c) => c.name === "bar_at")?.httpOnly).toBe(true);
  expect(await page.evaluate(() => Object.keys(localStorage).join(","))).not.toMatch(/token/i);
});

test("el proxy rechaza mutaciones sin token CSRF", async ({ page }) => {
  await page.goto("/dashboard");
  const status = await page.evaluate(async () => (await fetch("/api/proxy/categories", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" })).status);
  expect(status).toBe(403);
});

});

test.describe("ventas", () => {
test.use({ storageState: VENTAS_STATE });
test("usuario de ventas no ve secciones de configuración", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page.getByRole("link", { name: "Usuarios" })).toHaveCount(0);
  await page.goto("/usuarios");
  await expect(page.getByRole("heading", { name: "Acceso denegado" })).toBeVisible();
});

});

test("cerrar sesión", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill("operaciones@barbaro.local");
  await page.getByLabel("Contraseña").fill("Barbaro2026");
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL("**/dashboard");
  await page.getByRole("button", { name: "Menú de perfil" }).click();
  await page.getByRole("menuitem", { name: "Cerrar sesión" }).click();
  await page.waitForURL("**/login");
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
});
