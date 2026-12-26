// Improviser : la grille en plein écran, par son bouton seulement (FS-100), la guitare du jazz (FS-101).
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

  test("lancer la lecture ne change pas l’écran : le manche, l’accord et la gamme restent visibles", async ({ page }) => {
    await page.getByTestId("impro-play").first().click();
    await expect(page.getByTestId("impro-stop")).toBeVisible({ timeout: 15_000 });
    for (const kept of ["impro-neck", "impro-back", "impro-current"]) await expect(page.getByTestId(kept).first()).toBeVisible();
    await page.waitForTimeout(1700 + 1300); // le décompte, puis la fin de la 1re mesure : l'accord suivant s'annonce
    await page.screenshot({ path: "/tmp/shots/lecture-manche.png" });
  });

  test("le bouton d’agrandissement : tout de suite la grille et les commandes, rien d’autre ; il ramène le manche sans couper la musique", async ({ page }) => {
    const only = async () => {
      for (const gone of ["impro-neck", "impro-back", "pill-key", "impro-current", "pill-impro-settings"]) await expect(page.getByTestId(gone)).toHaveCount(0);
      await expect(page.getByTestId("impro-bar-0")).toBeInViewport();
      await expect(page.getByTestId("impro-play").first()).toBeInViewport();
    };
    await page.getByTestId("impro-grid-full").click(); // à l'arrêt déjà
    await only();
    await page.getByTestId("impro-play").first().click();
    await expect(page.getByTestId("impro-stop")).toBeVisible({ timeout: 15_000 });
    await only();
    await page.getByTestId("impro-play").first().click(); // Pause : on y reste
    await only();
    await page.getByTestId("impro-play").first().click();
    await page.getByTestId("impro-grid-full").click();
    await expect(page.getByTestId("impro-neck")).toBeVisible();
    await expect(page.getByTestId("impro-stop")).toBeVisible();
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
