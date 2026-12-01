import { expect, test } from "@playwright/test";
import { ADMIN_STATE } from "./helpers";

test.use({ storageState: ADMIN_STATE });

/**
 * Flujo crítico: buscar mueble por código → configurar → cotizar → emitir → PDF →
 * aceptar → convertir en pedido → registrar anticipo → ver saldo.
 * Usa los datos ficticios del perfil de desarrollo de la API.
 */
test("de la búsqueda por código al anticipo del pedido", async ({ page }) => {
  await page.goto("/dashboard");

  // Nueva cotización
  await page.goto("/cotizaciones/nueva");
  await page.getByLabel("Buscar cliente").fill("Lucía");
  await page.getByRole("button", { name: /Lucía Herrera/ }).click();
  await expect(page.getByText("Lucía Herrera Campos").first()).toBeVisible();

  // Búsqueda por código completo
  await page.getByLabel("Buscar producto por código o nombre").fill("SOF-001-3P-NOG-PRE-NAT");
  await page.getByRole("button", { name: /configuración reconocida/ }).click();
  const dialog = page.getByRole("dialog", { name: "Configurar producto" });
  await expect(dialog.getByText("SOF-001-3P-NOG-PRE-NAT").first()).toBeVisible();
  await expect(dialog.getByText("$42,525.00").first()).toBeVisible(); // precio ilustrativo (datos demo)
  await dialog.getByRole("button", { name: "Agregar a cotización" }).click();
  await expect(page.getByText("SOF-001-3P-NOG-PRE-NAT").first()).toBeVisible();

  // Segunda partida por nombre
  await page.getByLabel("Buscar producto por código o nombre").fill("Taburete");
  await page.getByRole("button", { name: /Taburete Coral/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Agregar a cotización" }).click();

  await page.getByRole("button", { name: "Guardar como borrador" }).click();
  await page.waitForURL(/\/cotizaciones\/\d+$/);
  await expect(page.getByText("Borrador").first()).toBeVisible();
  await expect(page.getByText("Total", { exact: true }).first()).toBeVisible();

  // Emitir
  await page.getByRole("button", { name: "Emitir" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Emitir" }).click();
  await expect(page.getByText("Emitida").first()).toBeVisible();

  // PDF
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "PDF" }).click();
  expect((await download).suggestedFilename()).toMatch(/^Cotizacion_BAR_\d+\.pdf$/);

  // Enviada y aceptada
  await page.getByRole("button", { name: "Marcar enviada" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Marcar enviada" }).click();
  await expect(page.getByText("Enviada").first()).toBeVisible();
  await page.getByRole("button", { name: "Aceptada" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Aceptar" }).click();

  // Convertir en pedido
  await page.getByRole("button", { name: "Convertir en pedido" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Crear pedido" }).click();
  await page.waitForURL(/\/pedidos\/\d+$/);
  await expect(page.getByText("Sin pagos").first()).toBeVisible();

  // Anticipo
  await page.getByRole("button", { name: "Registrar cobro" }).click();
  await page.getByLabel("Importe").fill("10000");
  await page.getByRole("button", { name: "Registrar cobro" }).last().click();
  await expect(page.getByText("Anticipo parcial").first()).toBeVisible();
  await page.getByRole("tab", { name: "Pagos del cliente" }).click();
  await expect(page.getByRole("cell", { name: "$10,000.00" })).toBeVisible();
});

test("el importe mayor al saldo se rechaza en el formulario", async ({ page }) => {
  await page.goto("/dashboard");
  await page.goto("/pedidos");
  await page.getByRole("row").nth(1).click();
  await page.waitForURL(/\/pedidos\/\d+$/);
  const btn = page.getByRole("button", { name: "Registrar cobro" });
  if (await btn.count() === 0) test.skip(true, "El pedido no admite cobros");
  await btn.click();
  await page.getByLabel("Importe").fill("99999999");
  await page.getByRole("button", { name: "Registrar cobro" }).last().click();
  await expect(page.getByRole("alert")).toContainText(/supera el saldo/);
});
