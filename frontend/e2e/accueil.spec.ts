// Accueil, Réglages depuis chaque rubrique, tour guidé, et départs d’Improviser (1.176).
import { expect, test } from "@playwright/test";

import { openApp, skipTour } from "./helpers";

test("le tour guidé montre l’impro aux bulles 5 et 6, même si Improviser a déjà été visité", async ({ page }) => {
  await openApp(page);
  await page.getByTestId("tab-improviser").click();
  await skipTour(page);
  await page.getByTestId("tab-home").click();
  await page.getByTestId("home-settings").click();
  await page.getByTestId("help-tour").scrollIntoViewIfNeeded();
  await page.getByTestId("help-tour").click();
  for (const k of [1, 2, 4, 5, 6, 7]) { // la 3 demande de tourner le téléphone : on continue sans
    await expect(page.getByText(`Tour guidé · ${k} / 7`)).toBeVisible({ timeout: 10_000 });
    if (k === 5 || k === 6) await expect(page.getByTestId("impro-neck").first()).toBeInViewport();
    if (k === 7) await expect(page.getByTestId("home-screen")).toBeInViewport();
    await page.waitForTimeout(500);
    await page.screenshot({ path: `/tmp/shots/tour-${k}.png` });
    await page.getByTestId("tour-next").click();
    if (k === 2) await page.getByTestId("tour-turn-skip").click();
  }
  await expect(page.getByTestId("tour")).toHaveCount(0);
});

test("la roue dentée ouvre Réglages depuis chaque rubrique", async ({ page }) => {
  await openApp(page);
  for (const [tab, gear] of [["explore", "explorer"], ["learn", "library"], ["improviser", "improviser"], ["defis", "ear"]]) {
    await page.getByTestId(`tab-${tab}`).click();
    await skipTour(page);
    if (tab === "learn" && !(await page.getByTestId("library-settings").count())) await page.getByTestId("tab-learn").click(); // un exercice était ouvert
    await expect(page.getByTestId(`${gear}-settings`)).toBeInViewport();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `/tmp/shots/roue-${tab}.png` });
    await page.getByTestId(`${gear}-settings`).click();
    await expect(page.getByTestId("help-tour")).toBeAttached({ timeout: 6000 });
    await page.goBack();
    await expect(page.getByTestId("help-tour")).toHaveCount(0);
  }
});

test("Reprendre : la dernière carte seulement ; « + » déplie les précédentes", async ({ page }) => {
  await openApp(page); // le premier exercice est ouvert
  await page.getByTestId("tab-improviser").click();
  await skipTour(page);
  await page.getByTestId("improviser-family-grid").click();
  await skipTour(page);
  await page.getByTestId("impro-back").click();
  await page.getByTestId("tab-home").click();
  const rows = page.locator('[data-testid^="home-resume-"]:not([data-testid="home-resume-more"])');
  await expect(rows).toHaveCount(1);
  await page.screenshot({ path: "/tmp/shots/accueil.png", fullPage: true });
  await page.getByTestId("home-resume-more").click();
  await expect(rows).toHaveCount(2);
  await page.getByTestId("home-resume-more").click();
  await expect(rows).toHaveCount(1);
  await page.getByTestId("home-description").scrollIntoViewIfNeeded();
  await page.screenshot({ path: "/tmp/shots/accueil2.png" });
});

test("Improviser en paysage : toucher le titre change de morceau", async ({ page }) => {
  await openApp(page);
  await page.getByTestId("tab-improviser").click();
  await skipTour(page);
  await page.getByTestId("improviser-family-grid").click();
  await skipTour(page);
  await page.setViewportSize({ width: 844, height: 390 });
  const title = page.getByTestId("pill-impro-prog").filter({ visible: true });
  await expect(title).toHaveCount(1);
  expect((await title.boundingBox())!.height).toBeGreaterThanOrEqual(34); // un doigt, pas 18 px
  await page.waitForTimeout(500);
  await page.screenshot({ path: "/tmp/shots/impro-paysage.png" });
  await title.click();
  await page.getByTestId("impro-prog-autumn").click();
  await expect(title).toContainText("Autumn Leaves");
});

test("Improviser : une mesure de clics avant chaque départ, aussi après une pause, même si le décompte est coupé dans Réglages", async ({ page }) => {
  await openApp(page);
  await page.getByTestId("tab-improviser").click();
  await skipTour(page);
  await page.getByTestId("improviser-settings").click();
  await page.getByTestId("count-in-0").scrollIntoViewIfNeeded();
  await page.getByTestId("count-in-0").click();
  await page.goBack();
  await page.getByTestId("improviser-family-grid").click();
  await skipTour(page);
  for (let i = 0; i < 2; i++) {
    await page.getByTestId("impro-play").first().click();
    await expect(page.getByTestId("impro-tempo-count").first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("impro-tempo-count")).toHaveCount(0, { timeout: 10_000 });
    await page.waitForTimeout(500);
    await page.getByTestId("impro-play").first().click(); // Pause
  }
});
