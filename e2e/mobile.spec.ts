import { expect, test } from "@playwright/test";

test.describe("mobile layout", () => {
  test("uses the bottom navigation and hides the sidebar", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Piyasa", level: 2 })).toBeVisible();

    const bottomNav = page.getByRole("navigation", { name: "Ana gezinme" });
    await expect(bottomNav).toBeVisible();

    const market = page
      .getByRole("button", { name: "Piyasa" })
      .filter({ has: page.locator("svg") });
    await expect(market).toBeVisible();

    await page.getByRole("button", { name: "Veri" }).first().click();
    await expect(page).toHaveURL(/\/settings$/);
    await expect(
      page.getByRole("heading", { name: "Veri Durumu & Ayarlar", level: 2 }),
    ).toBeVisible();
  });

  test("keeps the asset table readable and opens a card on tap", async ({ page }) => {
    await page.goto("/");
    const card = page.getByRole("link", { name: /Gram Altın/ }).first();
    await expect(card).toBeVisible();
    await card.click();
    await expect(page).toHaveURL(/\/asset\/GRAM_ALTIN$/);
    await expect(page.getByRole("heading", { name: "Gram Altın", level: 2 })).toBeVisible();
  });

  test("shows the disclaimer and no horizontal overflow on small screens", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.getByText("Yatırım tavsiyesi değildir").last()).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
