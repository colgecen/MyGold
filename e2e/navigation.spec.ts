import { expect, test, type Page } from "@playwright/test";

const SCREENS = [
  { path: "/", heading: "Piyasa" },
  { path: "/diamond", heading: "Elmas Hesaplayıcı" },
  { path: "/converter", heading: "Dönüştürücü" },
  { path: "/alarms", heading: "Alarmlar" },
  { path: "/watchlist", heading: "İzleme Listesi" },
  { path: "/compare", heading: "Karşılaştırma & Analiz" },
  { path: "/settings", heading: "Veri Durumu & Ayarlar" },
];

/** Accepts the cookie-less local dev server without a persisted locale. */
async function open(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await expect(page.locator("#main")).toBeVisible();
}

test.describe("navigation and shells", () => {
  for (const screen of SCREENS) {
    test(`renders ${screen.path}`, async ({ page }) => {
      await open(page, screen.path);
      await expect(page.getByRole("heading", { name: screen.heading, level: 1 })).toBeVisible();
      await expect(page.getByText("Yatırım tavsiyesi değildir").first()).toBeVisible();
    });
  }

  test("shows the demo banner instead of a live label", async ({ page }) => {
    await open(page, "/");
    await expect(page.getByText("Sağlayıcı anahtarı yok").first()).toBeVisible();
    await expect(page.getByText("CANLI", { exact: true })).toHaveCount(0);
  });

  test("navigates with the sidebar and keyboard shortcuts", async ({ page }) => {
    await open(page, "/");
    await page.getByRole("button", { name: "Alarmlar" }).first().click();
    await expect(page).toHaveURL(/\/alarms$/);

    await page.keyboard.press("Alt+2");
    await expect(page).toHaveURL(/\/diamond$/);

    await page.keyboard.press("?");
    const dialog = page.getByRole("dialog", { name: "Klavye kısayolları" });
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("opens the help dialog with the keyboard and closes on Escape", async ({ page }) => {
    await open(page, "/settings");
    await page.keyboard.press("?");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("shows a not-found screen for unknown routes", async ({ page }) => {
    await open(page, "/bilinmeyen");
    await expect(page.getByText(/404/)).toBeVisible();
    await page
      .getByRole("link", { name: /Piyasa/ })
      .first()
      .click();
    await expect(page).toHaveURL(/\/$/);
  });
});
