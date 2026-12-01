import { expect, test } from "@playwright/test";
import { ADMIN_STATE, VENTAS_STATE } from "./helpers";

test.use({ storageState: ADMIN_STATE });

test("filtros, paginación y vista de tarjetas en productos", async ({ page }) => {
  await page.goto("/dashboard");
  await page.goto("/productos");
  await expect(page.getByText("SOF-001", { exact: true }).first()).toBeVisible();
  await page.getByLabel("Categoría").selectOption({ label: "Sofás" });
  await expect(page.getByText("Sofá Alba", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Cama Nido", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Vista de tarjetas" }).click();
  await expect(page.getByRole("link", { name: /Sofá Alba/ })).toBeVisible();
});

test("el configurador recalcula el precio al cambiar opciones", async ({ page }) => {
  await page.goto("/dashboard");
  await page.goto("/productos");
  await page.getByText("Sofá Alba", { exact: true }).first().click();
  await page.getByRole("tab", { name: "Simular precio" }).click();
  const code = page.getByText(/^SOF-001-/).first();
  await expect(code).toBeVisible();
  await page.getByRole("button", { name: /Tres plazas/ }).click();
  await page.getByRole("button", { name: /^Nogal/ }).click();
  await expect(page.getByText("SOF-001-3P-NOG-", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("Costos internos")).toBeVisible(); // administrador ve costos
});

test("ventas no recibe costos en el configurador", async ({ page }) => {
  await page.context().clearCookies();
  await page.context().addCookies((await import("fs")).existsSync(VENTAS_STATE) ? JSON.parse((await import("fs")).readFileSync(VENTAS_STATE, "utf8")).cookies : []);
  await page.goto("/dashboard");
  await page.goto("/productos");
  await page.getByText("Sofá Alba", { exact: true }).first().click();
  await page.getByRole("tab", { name: "Simular precio" }).click();
  await expect(page.getByText("Precio unitario").first()).toBeVisible();
  await expect(page.getByText("Costos internos")).toHaveCount(0);
});

test("validación al crear un producto", async ({ page }) => {
  await page.goto("/dashboard");
  await page.goto("/productos/nuevo");
  await page.getByRole("button", { name: "Crear producto" }).click();
  await expect(page.getByText("Escribe el nombre comercial.")).toBeVisible();
  await expect(page.getByText("Selecciona la categoría.")).toBeVisible();
});
