import { expect, test } from "@playwright/test";
import { ADMIN_STATE } from "./helpers";

test.use({ storageState: ADMIN_STATE });

test("navegación en móvil con menú lateral", async ({ page }) => {
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Abrir menú" }).click();
  await page.getByRole("dialog", { name: "Menú" }).getByRole("link", { name: "Cotizaciones" }).click();
  await expect(page).toHaveURL(/\/cotizaciones$/);
  await expect(page.getByRole("heading", { name: "Cotizaciones" })).toBeVisible();
});
