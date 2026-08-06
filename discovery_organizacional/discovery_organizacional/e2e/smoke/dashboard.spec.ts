import { test, expect } from "@playwright/test";

const email = process.env.E2E_EMAIL;
const password = process.env.E2E_PASSWORD;

test.describe("Dashboard smoke", () => {
  test.beforeEach(async ({ page }) => {
    test.skip(!email || !password, "E2E_EMAIL/E2E_PASSWORD não configurados");
    await page.goto("/login");
    await page.getByLabel(/email/i).fill(email!);
    await page.getByLabel(/senha/i).fill(password!);
    await page.getByRole("button", { name: /entrar/i }).click();
    await page.waitForURL(/\/dashboard/, { timeout: 15_000 });
  });

  test("dashboard carrega KPIs", async ({ page }) => {
    await expect(page.getByText(/processos/i).first()).toBeVisible({ timeout: 10_000 });
  });

  test("navega para lista de processos", async ({ page }) => {
    await page.goto("/processes");
    await expect(page).toHaveURL(/\/processes/);
    await expect(page.getByRole("heading").first()).toBeVisible();
  });
});
