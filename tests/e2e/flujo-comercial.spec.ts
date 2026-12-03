import { expect, test } from "@playwright/test";
import { ADMIN_STATE } from "./helpers";

test.use({ storageState: ADMIN_STATE });

/**
 * Flujo crítico: cliente nuevo desde la cotización → producto con medida especial → borrador →
 * PDF → CONVERTIR EN PEDIDO → VER PEDIDO → REGISTRAR ABONO → saldo. Usa los datos ficticios del perfil dev.
 */
test("de la cotización al abono del pedido", async ({ page }) => {
  await page.goto("/dashboard");
  await page.goto("/cotizaciones/nueva");

  // Alta rápida de cliente
  const name = `Cliente E2E ${Date.now()}`;
  await page.getByLabel("Buscar cliente").fill(name);
  await page.getByRole("button", { name: `Crear cliente «${name}»` }).click();
  await page.getByRole("dialog", { name: "Cliente nuevo" }).getByRole("button", { name: "Registrar y seleccionar" }).click();
  await expect(page.getByText(name).first()).toBeVisible();

  // Producto con medida especial
  await page.getByLabel("Buscar producto por código").fill("SOF-001");
  await page.getByRole("button", { name: /SOF-001-3P/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Medida especial").check();
  await dialog.getByLabel(/Largo solicitado/).fill("2");
  await expect(dialog.getByText("Total").first()).toBeVisible();
  await dialog.getByRole("button", { name: "Agregar a cotización" }).click();
  await expect(page.getByText("Medida especial").first()).toBeVisible();

  // Sin IVA
  await page.getByLabel("Agregar IVA (16%)").uncheck();
  await page.getByRole("button", { name: "Guardar como borrador" }).click();
  await page.waitForURL(/\/cotizaciones\/\d+$/);
  await expect(page.getByText("Borrador").first()).toBeVisible();
  await expect(page.getByText("Sin IVA").first()).toBeVisible();

  // Opciones de PDF con vista previa
  await page.getByRole("button", { name: "PDF" }).click();
  const pdf = page.getByRole("dialog", { name: /PDF/ });
  await expect(pdf.getByTitle("Vista previa del PDF")).toBeVisible();
  await pdf.getByLabel("Fotografías de los productos").uncheck();
  const download = page.waitForEvent("download");
  await pdf.getByRole("button", { name: "Guardar y descargar" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.pdf$/);
  await pdf.getByRole("button", { name: "Cerrar" }).first().click();

  // Convertir en pedido (desde borrador: emite y acepta automáticamente)
  await page.getByRole("button", { name: "CONVERTIR EN PEDIDO" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Crear pedido" }).click();
  await page.waitForURL(/\/pedidos\/\d+$/);
  const orderUrl = page.url();
  await expect(page.getByText("Sin pagos").first()).toBeVisible();

  // La cotización ahora muestra VER PEDIDO
  await page.goBack();
  await expect(page.getByRole("button", { name: "VER PEDIDO" })).toBeVisible();
  await expect(page.getByRole("button", { name: "CONVERTIR EN PEDIDO" })).toHaveCount(0);

  // Abono
  await page.goto(orderUrl);
  await page.getByRole("button", { name: "REGISTRAR ABONO" }).click();
  await page.getByLabel("Importe").fill("1000");
  await page.getByRole("button", { name: "Registrar abono" }).click();
  await expect(page.getByText("Anticipo parcial").first()).toBeVisible();
});

test("el importe mayor al saldo se rechaza", async ({ page }) => {
  await page.goto("/dashboard");
  await page.goto("/pagos");
  await page.getByRole("button", { name: "REGISTRAR ABONO" }).click();
  const order = page.getByLabel("Pedido");
  const options = await order.locator("option").count();
  if (options < 2) test.skip(true, "No hay pedidos con saldo");
  await order.selectOption({ index: 1 });
  await page.getByLabel("Importe").fill("99999999");
  await page.getByRole("button", { name: "Registrar abono" }).click();
  await expect(page.getByRole("alert")).toContainText(/sobrepagos/);
});

test("pagos muestra sólo dos indicadores e historial acumulado", async ({ page }) => {
  await page.goto("/dashboard");
  await page.goto("/pagos");
  await expect(page.getByText("Anticipos y abonos pagados")).toBeVisible();
  await expect(page.getByText("Saldo pendiente").first()).toBeVisible();
  await expect(page.getByText("Pagado acumulado")).toBeVisible();
});
