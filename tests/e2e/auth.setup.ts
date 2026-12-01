import { test as setup } from "@playwright/test";
import { login, PASSWORD, USER } from "./helpers";

/** Inicia sesión una vez por usuario y guarda la sesión (la API limita los intentos de acceso por IP). */
setup("sesión de administración", async ({ page }) => {
  await login(page, USER, PASSWORD);
  await page.context().storageState({ path: "tests/.auth/admin.json" });
});

setup("sesión de ventas", async ({ page }) => {
  await login(page, "ventas@barbaro.local", PASSWORD);
  await page.context().storageState({ path: "tests/.auth/ventas.json" });
});
