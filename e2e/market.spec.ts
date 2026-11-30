import { expect, test } from "@playwright/test";

test.describe("market dashboard", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Piyasa", level: 1 })).toBeVisible();
  });

  test("lists assets with prices and demo badges", async ({ page }) => {
    const table = page.getByRole("table");
    await expect(table).toBeVisible();
    await expect(table.getByRole("link", { name: "Gram Altın" })).toBeVisible();
    await expect(table.getByRole("link", { name: "Gümüş" })).toBeVisible();

    const rows = table.locator("tbody tr");
    expect(await rows.count()).toBeGreaterThanOrEqual(10);
    await expect(rows.first().getByText("DEMO").first()).toBeVisible();
  });

  test("filters by search, category and clears with Escape", async ({ page }) => {
    const search = page.getByRole("searchbox");
    await search.fill("bakır");
    await expect(page.getByRole("table").getByRole("link", { name: "Bakır" })).toBeVisible();
    await expect(page.getByRole("table").getByRole("link", { name: "Gram Altın" })).toHaveCount(0);

    await search.press("Escape");
    await expect(search).toHaveValue("");

    await page.getByRole("button", { name: "Endüstriyel metaller" }).click();
    const rows = page.getByRole("table").locator("tbody tr");
    await expect(rows).toHaveCount(4);

    await search.fill("zzzz");
    await expect(page.getByText("Eşleşen varlık yok")).toBeVisible();
    await page.getByRole("group", { name: "Ara" }).getByRole("button", { name: "Tümü" }).click();
    await search.fill("");
    await expect(page.getByRole("table")).toBeVisible();
  });

  test("switches the display currency between TRY and USD", async ({ page }) => {
    const table = page.getByRole("table");
    const firstPrice = table.locator("tbody tr").first().locator("td").nth(1);
    await expect(firstPrice).toContainText("₺");

    await page
      .getByRole("group", { name: "Para birimi" })
      .getByRole("button", { name: "USD" })
      .click();
    await expect(firstPrice).toContainText("$");
  });

  test("adds and removes a watchlist entry from the table", async ({ page }) => {
    const row = page.getByRole("table").locator("tbody tr").filter({ hasText: "Platin" });
    const star = row.getByRole("button", { name: "İzlemeye ekle" });
    await star.click();
    await expect(row.getByRole("button", { name: "İzlemeden çıkar" })).toBeVisible();

    // Local storage is off by default, so the list lives in this session only.
    await page.getByRole("button", { name: "İzleme" }).first().click();
    await expect(page).toHaveURL(/\/watchlist$/);
    await expect(page.getByRole("link", { name: "Platin" })).toBeVisible();

    await page.reload();
    await expect(page.getByRole("link", { name: "Platin" })).toHaveCount(0);
    await expect(page.getByText("Yerel depolama kapalı")).toBeVisible();
  });

  test("opens an asset detail with a chart and history table", async ({ page }) => {
    await page.getByRole("table").getByRole("link", { name: "Gram Altın" }).click();
    await expect(page).toHaveURL(/\/asset\/GRAM_ALTIN$/);
    await expect(page.getByRole("heading", { name: "Gram Altın", level: 1 })).toBeVisible();
    await expect(page.getByText("Fiyat grafiği")).toBeVisible();
    await expect(page.getByRole("link", { name: /Piyasaya dön/ })).toBeVisible();
  });

  test("switches chart type and indicators on the detail screen", async ({ page }) => {
    await page.goto("/asset/ONS_ALTIN");
    await expect(page.getByRole("heading", { name: "Ons Altın", level: 1 })).toBeVisible();

    await page
      .getByRole("group", { name: "Grafik türü" })
      .getByRole("button", { name: "Mum" })
      .click();
    await expect(
      page.getByRole("group", { name: "Grafik türü" }).getByRole("button", { name: "Mum" }),
    ).toHaveAttribute("aria-pressed", "true");

    const sma = page.getByRole("button", { name: "SMA 20" });
    await sma.click();
    await expect(sma).toHaveAttribute("aria-pressed", "true");
  });

  test("shows no connection when the feed is unreachable", async ({ page }) => {
    await page.route("**/api/**", (route) => route.abort());
    await page.routeWebSocket("**/ws", (socket) => socket.close());
    await page.goto("/");
    await expect(page.getByText("BAĞLANTI YOK").first()).toBeVisible();
    await expect(page.getByText("CANLI", { exact: true })).toHaveCount(0);
  });
});
