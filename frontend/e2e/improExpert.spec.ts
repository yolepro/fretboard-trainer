// Impro en mode expert (plein écran) : manche réduit + grille en portrait, grille en plein écran, bande en paysage.
import { expect, test, type Page } from "@playwright/test";

import { openApp, skipTour } from "./helpers";

async function openBlueBossa(page: Page) {
  await page.getByTestId("tab-improviser").click();
  await skipTour(page);
  await page.getByTestId("improviser-family-grid").click();
  await skipTour(page);
  await page.getByTestId("pill-impro-prog").first().click();
  await page.getByTestId("impro-prog-bluebossa").click();
}

test.describe("Impro — mode expert", () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await openBlueBossa(page);
  });

  test("portrait : plein écran (pas d’onglets), le manche puis la grille de Blue Bossa en 16 mesures, sections A et B", async ({ page }) => {
    await expect(page.getByTestId("impro-screen")).toBeVisible();
    const screen = (await page.getByTestId("impro-screen").boundingBox())!;
    const vp = page.viewportSize()!;
    expect(screen.height).toBeGreaterThan(vp.height - 2); // tout l'écran, sans barre d'onglets
    expect((await page.getByTestId("impro-bar-15").boundingBox())!.y).toBeLessThan(vp.height);
    await expect(page.getByTestId("impro-neck")).toBeVisible();
    await expect(page.getByTestId("impro-bar-15")).toBeVisible();
    await expect(page.getByTestId("impro-bar-16")).toHaveCount(0);
    await expect(page.getByTestId("impro-sec-B")).toBeVisible();
    // Cm7 | % | Fm7 | % … : la mesure qui reprend l'accord de la précédente
    await expect(page.getByTestId("impro-bar-1")).toHaveText("%");
    await expect(page.getByTestId("impro-bar-2")).not.toHaveText("%");
    await expect(page.getByTestId("impro-current")).toContainText("m7"); // le 1er accord, Xm7, et sa gamme
    // la dernière mesure : Dø et G7 en demi-mesures, dans la même case
    await expect(page.getByTestId("impro-bar-15").getByTestId("impro-step-16")).toBeVisible();
    const neck = (await page.getByTestId("impro-neck").boundingBox())!;
    const grid = (await page.getByTestId("impro-grid").boundingBox())!;
    expect(grid.y).toBeGreaterThan(neck.y + neck.height - 1); // la grille sous le manche
  });

  test("la grille passe en plein écran (le manche disparaît), puis revient", async ({ page }) => {
    await page.getByTestId("impro-grid-full").click();
    await expect(page.getByTestId("impro-neck")).toHaveCount(0);
    await expect(page.getByTestId("impro-bar-0")).toBeVisible();
    await page.getByTestId("impro-grid-full").click();
    await expect(page.getByTestId("impro-neck")).toBeVisible();
  });

  test("paysage : le manche, et la grille en bande horizontale dessous", async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.getByTestId("impro-neck")).toBeVisible();
    await expect(page.getByTestId("impro-strip")).toBeVisible();
    await expect(page.getByTestId("impro-grid")).toHaveCount(0);
    const neck = (await page.getByTestId("impro-neck").boundingBox())!;
    const strip = (await page.getByTestId("impro-strip").boundingBox())!;
    expect(strip.y).toBeGreaterThan(neck.y + neck.height - 1);
    expect(strip.y + strip.height).toBeLessThanOrEqual(390);
  });

  test("le retour ramène aux 4 familles d’Improviser", async ({ page }) => {
    await page.getByTestId("impro-back").click();
    await expect(page.getByTestId("improviser-hub")).toBeVisible();
  });
  test("chaque morceau s’ouvre dans sa tonalité et à son tempo (Blue Bossa en Cm, Autumn Leaves en Gm), quelle que soit celle de l’appli", async ({ page }) => {
    await expect(page.getByTestId("pill-key").first()).toContainText("Cm");
    await page.getByTestId("pill-impro-settings").first().click();
    await expect(page.getByTestId("impro-song-defaults")).toContainText("150");
    await expect(page.getByTestId("impro-song-defaults")).toContainText("Bossa");
    await page.getByTestId("impro-settings-close").click();
    await page.getByTestId("pill-impro-prog").first().click();
    await page.getByTestId("impro-prog-autumn").click();
    await expect(page.getByTestId("pill-key").first()).toContainText("Gm");
  });
});
