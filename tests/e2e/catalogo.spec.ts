import { expect, test } from "@playwright/test";
import { ADMIN_STATE, VENTAS_STATE } from "./helpers";

test.use({ storageState: ADMIN_STATE });

test("filtros y vista de tarjetas en productos", async ({ page }) => {
  await page.goto("/dashboard");
  await page.goto("/productos?q=SOF-001");  // búsqueda: con el catálogo real cargado hay varias páginas
  await expect(page.getByText("SOF-001-3P", { exact: true }).first()).toBeVisible();
  await page.getByLabel("Categoría").selectOption({ label: "Sofás" });
  await expect(page.getByText("SOF-001-3P", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("COM-001-8P", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Vista de tarjetas" }).click();
  await expect(page.getByRole("link", { name: /SOF-001-3P/ })).toBeVisible();
});

test("calcular precio con medida especial", async ({ page }) => {
  await page.goto("/dashboard");
  await page.goto("/productos?q=SOF-001-3P");
  await page.getByText("SOF-001-3P", { exact: true }).first().click();
  await page.getByRole("tab", { name: /Materiales/ }).click();
  await expect(page.getByText("Nogal").first()).toBeVisible();
  await page.getByRole("tab", { name: "Calcular precio" }).click();
  await page.getByLabel("Medida especial").check();
  await page.getByLabel(/Largo solicitado/).fill("2");
  await page.getByRole("button", { name: "Calcular", exact: true }).click();
  await expect(page.getByText("Medida especial").last()).toBeVisible();
  await expect(page.getByText("Costos internos")).toBeVisible(); // el administrador ve costos
});

test("ventas no recibe costos", async ({ browser }) => {
  const context = await browser.newContext({ storageState: VENTAS_STATE });
  const page = await context.newPage();
  await page.goto("/dashboard");
  await page.goto("/productos?q=SAC-001");
  await page.getByText("SAC-001", { exact: true }).first().click();
  await page.getByRole("tab", { name: "Calcular precio" }).click();
  await page.getByRole("button", { name: "Calcular", exact: true }).click();
  await expect(page.getByText("Total").first()).toBeVisible();
  await expect(page.getByText("Costos internos")).toHaveCount(0);
  await context.close();
});

test("validación al crear un producto", async ({ page }) => {
  await page.goto("/dashboard");
  await page.goto("/productos/nuevo");
  await page.getByRole("button", { name: "Crear producto" }).click();
  await expect(page.getByText("Selecciona la categoría.").first()).toBeVisible();
});

test("los módulos retirados ya no existen en el menú", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page.getByRole("link", { name: /Características/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Importación/ })).toHaveCount(0);
});
