import { expect, test } from "@playwright/test";

test.describe("diamond calculator", () => {
  test("estimates a range from the reference table and always labels it estimated", async ({
    page,
  }) => {
    await page.goto("/diamond");
    await expect(page.getByRole("heading", { name: "Elmas Hesaplayıcı", level: 1 })).toBeVisible();
    await expect(page.getByText("TAHMİNİ").first()).toBeVisible();

    await page.getByLabel("Karat").fill("2");
    await page.getByLabel("Renk").selectOption("D");
    await page.getByLabel("Berraklık").selectOption("VVS1");
    await page.getByRole("button", { name: "Tahmin et" }).click();

    await expect(page.getByText("Tahmini değer").first()).toBeVisible();
    await expect(page.getByText("/ karat").first()).toBeVisible();
    await expect(page.getByText("Toplam tahmin").first()).toBeVisible();
    await expect(page.getByText("CANLI", { exact: true })).toHaveCount(0);
  });

  test("rejects an out-of-range carat value", async ({ page }) => {
    await page.goto("/diamond");
    const carat = page.getByLabel("Karat");
    await carat.fill("0");
    await expect(page.getByRole("button", { name: "Tahmin et" })).toBeDisabled();
  });
});

test.describe("converter", () => {
  test("converts grams and karats using the live gram price", async ({ page }) => {
    await page.goto("/converter");
    await expect(page.getByRole("heading", { name: "Dönüştürücü", level: 1 })).toBeVisible();

    await page.getByLabel("Ağırlık").fill("10");
    await page.getByLabel("Ayar", { exact: true }).selectOption("22");
    await expect(page.getByText("Toplam değer").first()).toBeVisible();
    await expect(page.getByText("Saf metal (gram)")).toBeVisible();
  });

  test("shows an error for an invalid weight and recovers", async ({ page }) => {
    await page.goto("/converter");
    const weight = page.getByLabel("Ağırlık");
    await weight.fill("-5");
    await expect(page.getByText("Geçerli bir ağırlık girin.")).toBeVisible();

    await weight.fill("4");
    await expect(page.getByText("Geçerli bir ağırlık girin.")).toHaveCount(0);
  });

  test("switches between gold and silver", async ({ page }) => {
    await page.goto("/converter");
    await page.getByRole("group", { name: "Metal" }).getByRole("button", { name: "Gümüş" }).click();
    await expect(page.getByText("Gümüş", { exact: false }).first()).toBeVisible();
  });
});
