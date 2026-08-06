import { test, expect } from "@playwright/test";

/**
 * Smoke E2E — requer app + banco + credenciais de teste.
 * Configure: E2E_EMAIL, E2E_PASSWORD no .env
 */
const email = process.env.E2E_EMAIL;
const password = process.env.E2E_PASSWORD;

test.describe("Auth smoke", () => {
  test("página de login renderiza", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByLabel(/email/i)).toBeVisible();
  });

  test.skip(!email || !password, "E2E_EMAIL/E2E_PASSWORD não configurados");

  test("login redireciona para dashboard", async ({ page }) => {
    test.skip(!email || !password);
    await page.goto("/login");
    await page.getByLabel(/email/i).fill(email!);
    await page.getByLabel(/senha/i).fill(password!);
    await page.getByRole("button", { name: /entrar/i }).click();
    await page.waitForURL(/\/dashboard/, { timeout: 15_000 });
    await expect(page).toHaveURL(/\/dashboard/);
  });
});
