// Accueil › Mon parcours (FS-110) : choisir un niveau, ouvrir une étape, la finir en jouant.
import { expect, test } from "@playwright/test";

import { openApp, skipTour } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 778 });
  await openApp(page);
  await page.getByTestId("tab-home").click(); // la présentation finit sur un exercice
});

test("choisir Intermédiaire, voir la gamme sur une corde, puis jouer la gamme : l’étape se coche toute seule", async ({ page }) => {
  await page.getByTestId("path-choose").click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: "/tmp/q1.png" });
  await page.getByTestId("path-level-string").click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: "/tmp/q2.png" });
  // Étape 1 : elle ouvre la vraie carte d'Explorer ; « C'est vu » se dit sur la carte même.
  await page.getByTestId("path-step-see-string").click();
  await page.getByTestId("path-start").click();
  await skipTour(page);
  await expect(page.getByTestId("path-screen")).toHaveCount(0);
  await expect(page.getByText("Gammes corde par corde").filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByTestId("path-see")).toContainText("Vois la gamme sur une corde");
  await page.waitForTimeout(1200);
  await page.screenshot({ path: "/tmp/q1.png" });
  await page.getByTestId("path-see-ok").click();
  await expect(page.getByTestId("path-screen").getByText("1 étape sur 6")).toBeVisible();
  await page.getByTestId("path-next").click();
  await expect(page.getByTestId("path-screen").getByText("Monte et descends la corde")).toBeVisible();
  await page.screenshot({ path: "/tmp/q3.png" });
  // Étape 2 : jouée jusqu'au bout à 80, elle est faite.
  await page.getByTestId("path-start").click();
  await skipTour(page);
  await page.getByTestId("fingering-play").click();
  await expect(page.getByTestId("path-banner")).toBeVisible({ timeout: 60_000 });
  await page.screenshot({ path: "/tmp/q4.png" });
  await page.getByTestId("path-banner").click();
  await expect(page.getByTestId("path-next")).toBeVisible();
  await page.waitForTimeout(500);
  await page.screenshot({ path: "/tmp/q5.png" });
  await page.getByTestId("path-stop").click();
  await expect(page.getByTestId("home-path")).toBeVisible(); // l’Accueil, pas l’exercice
  await expect(page.getByTestId("home-path")).toContainText("2 étapes sur 6");
  await expect(page.getByTestId("home-path")).toContainText("Improvise sur une seule corde");
  await page.getByTestId("home-path").scrollIntoViewIfNeeded();
  await page.screenshot({ path: "/tmp/q6.png" });
});

test("« deux notes » ouvre l’impro dorienne sur une corde, avec sa consigne ; cinq minutes plus tard, la question", async ({ page }) => {
  await page.getByTestId("path-choose").click();
  await page.getByTestId("path-level-string").click();
  await page.getByTestId("path-step-two-notes").click();
  await page.getByTestId("path-start").click();
  await skipTour(page);
  await expect(page.getByText("Deux notes seulement").filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText("Dorien").filter({ visible: true }).first()).toBeVisible();
  await page.screenshot({ path: "/tmp/q7.png" });
  // Le défi : la carte s'ouvre dans l'onglet Défis.
  await page.goBack();
  await page.getByTestId("tab-home").click();
  await page.getByTestId("path-steps").click();
  await page.getByTestId("path-tab-start").click();
  await page.getByTestId("path-step-fill-position").click();
  await page.getByTestId("path-start").click();
  await expect(page.getByTestId("ear-screen").getByText("Trouve la gamme").first()).toBeVisible();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: "/tmp/q8.png" });
});

for (const [level, id, card] of [["start", "open-chords", "Accords ouverts"], ["link", "caged", "CAGED"]]) {
  test(`${card} : « C’est vu » est sur la carte, sans cacher ses commandes`, async ({ page }) => {
    await page.getByTestId("path-choose").click();
    await page.getByTestId(`path-level-${level}`).click();
    await page.getByTestId(`path-step-${id}`).click();
    await page.getByTestId("path-start").click();
    await skipTour(page);
    await expect(page.getByTestId("path-see-ok")).toBeInViewport({ ratio: 1 });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `/tmp/q-${id}.png` });
    await page.getByTestId("path-see-ok").click();
    await expect(page.getByText("Étape faite").filter({ visible: true }).first()).toBeVisible();
    await expect(page.getByTestId("path-see")).toHaveCount(0);
  });
}
