// Improviser pendant la lecture : la grille en plein écran en portrait (FS-100), la guitare du jazz (FS-101).
import { expect, test, type Page } from "@playwright/test";

import { openApp, skipTour } from "./helpers";

async function openAutumn(page: Page) {
  await page.getByTestId("tab-improviser").click();
  await skipTour(page);
  await page.getByTestId("improviser-family-grid").click();
  await skipTour(page);
  await page.getByTestId("pill-impro-prog").first().click();
  await page.getByTestId("impro-prog-autumn").click();
}

test.describe("Improviser, pendant la lecture", () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await openAutumn(page);
  });

  test("portrait : il ne reste que la grille et la lecture ; Pause ramène le manche, Reprendre la grille", async ({ page }) => {
    const play = page.getByTestId("impro-play").first();
    await play.click();
    await expect(page.getByTestId("impro-neck")).toHaveCount(0);
    for (const gone of ["impro-back", "pill-key", "impro-current", "pill-impro-settings"]) await expect(page.getByTestId(gone)).toHaveCount(0);
    await expect(page.getByTestId("impro-bar-0")).toBeInViewport();
    await expect(play).toBeInViewport();
    await page.waitForTimeout(3000);
    await page.screenshot({ path: "/tmp/shots/lecture-plein-ecran.png" });
    await play.click();
    await expect(page.getByTestId("impro-neck")).toBeVisible();
    await expect(page.getByTestId("impro-back")).toBeVisible();
    await play.click();
    await expect(page.getByTestId("impro-neck")).toHaveCount(0);
    await page.getByTestId("impro-stop").click();
    await expect(page.getByTestId("impro-neck")).toBeVisible();
  });

  test("les flèches ramènent le manche sans couper la musique, jusqu’à la lecture suivante", async ({ page }) => {
    const play = page.getByTestId("impro-play").first();
    await play.click();
    await page.getByTestId("impro-grid-full").click();
    await expect(page.getByTestId("impro-neck")).toBeVisible();
    await expect(page.getByTestId("impro-stop")).toBeVisible();
    await page.getByTestId("impro-stop").click();
    await play.click();
    await expect(page.getByTestId("impro-neck")).toHaveCount(0);
  });

  test("Réglages › Garder le manche ; en paysage, le manche reste toujours", async ({ page }) => {
    await page.getByTestId("impro-play").first().click();
    await expect(page.getByTestId("impro-neck")).toHaveCount(0);
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.getByTestId("impro-neck")).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByTestId("impro-stop").click();
    await page.getByTestId("pill-impro-settings").first().click();
    await page.getByTestId("impro-playfull-off").click();
    await page.getByTestId("impro-settings-close").click();
    await page.getByTestId("impro-play").first().click();
    await expect(page.getByTestId("impro-stop")).toBeVisible();
    await expect(page.getByTestId("impro-neck")).toBeVisible();
  });

  test("Jazz : quatre façons d’accompagner, seulement avec la guitare et en Jazz ; le choix est gardé", async ({ page }) => {
    await page.getByTestId("impro-tempo").first().click();
    await page.getByTestId("impro-tempo-groove-bossa").click();
    await expect(page.getByTestId("impro-tempo-comping")).toHaveCount(0);
    await page.getByTestId("impro-tempo-groove-jazz").click();
    await page.getByTestId("impro-tempo-comping-syncopated").scrollIntoViewIfNeeded();
    await page.getByTestId("impro-tempo-comping-syncopated").click();
    await expect(page.getByTestId("impro-tempo-comping").locator("..")).toContainText("Quatre mesures différentes");
    await page.waitForTimeout(400);
    await page.screenshot({ path: "/tmp/shots/comping.png" });
    await page.getByTestId("impro-tempo-guitar").click();
    await expect(page.getByTestId("impro-tempo-comping")).toHaveCount(0);
    await page.getByTestId("impro-tempo-guitar").click();
    await expect(page.getByTestId("impro-tempo-comping")).toContainText("Syncopé");
    await expect(page.getByTestId("impro-tempo-comping").locator("..")).toContainText("Quatre mesures différentes");
  });
});
