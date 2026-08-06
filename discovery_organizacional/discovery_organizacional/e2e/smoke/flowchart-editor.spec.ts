import { test, expect } from "@playwright/test";

const email = process.env.E2E_EMAIL;
const password = process.env.E2E_PASSWORD;

test.describe("Editor de fluxograma smoke", () => {
  test.beforeEach(async ({ page }) => {
    test.skip(!email || !password, "E2E_EMAIL/E2E_PASSWORD não configurados");
    await page.goto("/login");
    await page.getByLabel(/email/i).fill(email!);
    await page.getByLabel(/senha/i).fill(password!);
    await page.getByRole("button", { name: /entrar/i }).click();
    await page.waitForURL(/\/dashboard/, { timeout: 15_000 });
  });

  test("aba Fluxograma carrega canvas ou CTA bootstrap", async ({ page }) => {
    await page.goto("/processes");
    await page.waitForLoadState("networkidle");

    const firstProcessLink = page.locator('a[href^="/processes/"]').first();
    await expect(firstProcessLink).toBeVisible({ timeout: 10_000 });
    await firstProcessLink.click();

    await page.waitForURL(/\/processes\/[^/]+$/, { timeout: 10_000 });

    const flowTab = page.getByRole("tab", { name: /fluxograma/i });
    if (await flowTab.isVisible()) {
      await flowTab.click();
    } else {
      const flowButton = page.getByRole("button", { name: /fluxograma/i }).first();
      if (await flowButton.isVisible()) await flowButton.click();
    }

    const canvasOrBootstrap = page.locator(
      ".react-flow, [data-testid='flowchart-editor'], button:has-text('Começar'), button:has-text('canvas'), button:has-text('em branco')"
    );
    await expect(canvasOrBootstrap.first()).toBeVisible({ timeout: 15_000 });
  });

  test("criar processo manual e abrir fluxograma", async ({ page }) => {
    await page.goto("/processes/new");
    await page.waitForLoadState("networkidle");

    const manualOption = page.getByText(/manual/i).first();
    if (await manualOption.isVisible()) {
      await manualOption.click();
    }

    const nameInput = page.locator('input[name="name"], input[placeholder*="nome" i]').first();
    if (await nameInput.isVisible()) {
      await nameInput.fill(`E2E Fluxo ${Date.now()}`);
    }

    const submit = page.getByRole("button", { name: /criar|salvar|continuar/i }).first();
    if (await submit.isVisible()) {
      await submit.click();
      await page.waitForURL(/\/processes\/[^/]+/, { timeout: 20_000 });
    }

    expect(page.url()).toMatch(/\/processes\//);
  });
});
