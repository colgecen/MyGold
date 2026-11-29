import { expect, test } from "@playwright/test";

test.describe("alarms", () => {
  test("creates an alarm with a target price and shows it in the list", async ({ page }) => {
    await page.goto("/alarms");
    await expect(page.getByText("Henüz alarm yok")).toBeVisible();

    await page.getByLabel("Varlık").selectOption("GRAM_ALTIN");
    await page.getByLabel("Yön").selectOption("above");
    await page.getByLabel("Hedef fiyat").fill("7000");
    await page.getByRole("button", { name: "Alarm kur" }).click();

    await expect(page.getByText("Alarm kuruldu.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Kurulu alarmlar" })).toBeVisible();
    const row = page.getByRole("listitem").filter({ hasText: "Gram Altın" });
    await expect(row.getByText("Aktif")).toBeVisible();
    await expect(row.getByText(/≥ .*7\.000/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Alarmı sil" })).toBeVisible();
  });

  test("validates the target price", async ({ page }) => {
    await page.goto("/alarms");
    await page.getByLabel("Hedef fiyat").fill("0");
    await page.getByRole("button", { name: "Alarm kur" }).click();
    await expect(page.getByText("Hedef fiyat 0'dan büyük olmalı.")).toBeVisible();
    await expect(page.getByText("Henüz alarm yok")).toBeVisible();
  });

  test("deletes an alarm and remembers it only for the session", async ({ page }) => {
    await page.goto("/alarms");
    await page.getByLabel("Hedef fiyat").fill("7000");
    await page.getByRole("button", { name: "Alarm kur" }).click();
    await expect(page.getByRole("button", { name: "Alarmı sil" })).toBeVisible();

    await page.getByRole("button", { name: "Alarmı sil" }).click();
    await expect(page.getByText("Henüz alarm yok")).toBeVisible();

    await page.getByLabel("Hedef fiyat").fill("7000");
    await page.getByRole("button", { name: "Alarm kur" }).click();
    await page.reload();
    await expect(page.getByText("Henüz alarm yok")).toBeVisible();
    await expect(page.getByText("Yerel depolama kapalı").first()).toBeVisible();
  });

  test("warns about background limits", async ({ page }) => {
    await page.goto("/alarms");
    await expect(page.getByText(/yalnızca uygulama açıkken/)).toBeVisible();
  });
});

test.describe("watchlist", () => {
  test("adds, reorders and removes assets", async ({ page }) => {
    await page.goto("/watchlist");
    await expect(page.getByRole("link", { name: "Gram Altın" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Gümüş" })).toBeVisible();

    await page.getByLabel("Varlık ekle").selectOption("PLATIN");
    await page.getByRole("button", { name: "Ekle" }).click();
    await expect(page.getByRole("link", { name: "Platin" })).toBeVisible();
    await expect(page.getByText("İzleme listesine eklendi.")).toBeVisible();

    await page.getByRole("button", { name: "Sırala" }).click();
    const handles = page.getByRole("button", { name: /Sırala —/ });
    await expect(handles).toHaveCount(5);

    await page.getByRole("button", { name: "Bitti" }).click();
    await page.getByRole("button", { name: "Listeden çıkar" }).first().click();
    await expect(page.getByText("İzleme listesinden çıkarıldı.")).toBeVisible();
  });
});

test.describe("compare", () => {
  test("compares normalized returns and correlation for three assets", async ({ page }) => {
    await page.goto("/compare");
    await expect(page.getByText("Dönemsel getiri").first()).toBeVisible();
    await expect(page.getByText("Getiri korelasyonu")).toBeVisible();
    await expect(
      page.getByText("Tüm seriler aralığın başına göre 100'e normalize edilir."),
    ).toBeVisible();

    const pairs = page.locator("ul li").filter({ hasText: /Gram Altın \// });
    await expect(pairs.first()).toBeVisible();
  });

  test("asks for two assets before drawing anything", async ({ page }) => {
    await page.goto("/compare");
    await page.getByRole("button", { name: "Gümüş", exact: false }).click();
    await page.getByRole("button", { name: "Ons Altın", exact: false }).click();
    await expect(
      page.getByText("Karşılaştırmak için en az iki varlık seçin.").first(),
    ).toBeVisible();
    await expect(page.getByText("İki varlık seçildiğinde grafik görünür.")).toBeVisible();
  });

  test("limits the selection to four assets", async ({ page }) => {
    await page.goto("/compare");
    await page.getByRole("button", { name: "Platin", exact: false }).click();
    await page.getByRole("button", { name: "Bakır", exact: false }).click();
    await page.getByRole("button", { name: "Nikel", exact: false }).click();
    await expect(page.getByText("En fazla dört varlık seçilebilir.").first()).toBeVisible();
  });
});
