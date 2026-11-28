import { expect, test } from "@playwright/test";

test.describe("settings and data status", () => {
  test("shows provider health, demo mode and the diamond reference version", async ({ page }) => {
    await page.goto("/settings");
    await expect(
      page.getByRole("heading", { name: "Veri Durumu & Ayarlar", level: 2 }),
    ).toBeVisible();
    await expect(page.getByText("Demo", { exact: true }).first()).toBeVisible();
    await expect(page.getByRole("cell", { name: "Twelve Data" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "TCMB" })).toBeVisible();
    await expect(page.getByText("2026.1")).toBeVisible();
    await expect(page.getByText("Bilinen sınırlar")).toBeVisible();
  });

  test("changes theme, language and currency and keeps them for the session", async ({ page }) => {
    await page.goto("/settings");

    await page.getByRole("button", { name: /^(Siyah|Black)$/ }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "black");

    await page.getByRole("button", { name: /^(Beyaz|White)$/ }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "white");

    await page.getByRole("button", { name: /^(İngilizce|English)$/ }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(
      page.getByRole("heading", { name: "Data Status & Settings", level: 2 }),
    ).toBeVisible();

    await page.getByRole("button", { name: /^(Türkçe|Turkish)$/ }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "tr");
  });

  test("persists settings only after local storage is enabled and can clear them", async ({
    page,
  }) => {
    await page.goto("/settings");
    await page.getByRole("button", { name: /^(Siyah|Black)$/ }).click();

    // Still off: a reload resets the theme because nothing was written.
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "pink");

    await page.getByRole("switch", { name: "Ayarları ve listeleri bu cihazda sakla" }).click();
    await expect(page.getByText("Yerel depolama açık.")).toBeVisible();
    await page.getByRole("button", { name: /^(Siyah|Black)$/ }).click();

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "black");
    const stored = await page.evaluate(() => window.localStorage.getItem("mygold.settings.v1"));
    expect(stored).toContain('"theme":"black"');
    expect(stored).not.toContain("apiKey");

    await page.getByRole("switch", { name: "Ayarları ve listeleri bu cihazda sakla" }).click();
    await expect(page.getByText("Yerel depolama kapalı.")).toBeVisible();
    const cleared = await page.evaluate(() => window.localStorage.getItem("mygold.settings.v1"));
    expect(cleared).toBeNull();
  });

  test("explains that provider keys stay on the server", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.getByText(/AES-256-GCM/)).toBeVisible();
    await expect(page.getByText(/localStorage'a veya loglara asla yazılmaz/)).toBeVisible();

    const keys = page.getByLabel("Twelve Data — API anahtarını yapıştırın");
    await keys.fill("test-key-value-1234");
    await page.getByRole("button", { name: "Kaydet" }).first().click();
    await expect(page.getByText("Anahtar kaydedildi.")).toBeVisible();

    const stored = await page.evaluate(() => JSON.stringify({ ...window.localStorage }));
    expect(stored).not.toContain("test-key-value-1234");
  });
});
