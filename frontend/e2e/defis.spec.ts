// Défis › Trouve la gamme (écran FindChallenge) : une partie complète, au toucher.
import { expect, test } from "@playwright/test";

import { SCALES, scaleBoxes } from "../src/music/theory";
import { openApp, skipTour } from "./helpers";

const MAJOR = SCALES.find((s) => s.id === "major")!;
// C majeure, position 1 (cases 7 à 10) : les 17 notes à trouver
const targets = [...scaleBoxes(0, MAJOR, true)[0].cells!].map((k) => k.replace(":", "-"));

test.describe("Trouve la gamme", () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await page.getByTestId("tab-defis").click();
    await skipTour(page);
    await page.getByTestId("defi-find-scale").click();
    // Une seule gamme (C majeure), un seul tour
    await page.getByTestId("pill-scales").click();
    for (const o of ["minor", "pentamin", "dorian", "mixolydian"]) await page.getByTestId(`option-${o}`).click();
    await page.getByTestId("option-sheet-ok").click();
    await page.getByTestId("count-1").click();
    await page.getByTestId("challenge-start").click();
    await expect(page.getByTestId("find-challenge-running")).toBeVisible();
  });

  test("la partie annonce la gamme, la position et le nombre de notes", async ({ page }) => {
    await expect(page.getByText("C majeure")).toBeVisible();
    await expect(page.getByText("Position 1 · cases 7–10")).toBeVisible();
    await expect(page.getByText("0/17")).toBeVisible();
    expect(targets).toHaveLength(17);
  });

  test("une note hors de la gamme compte une erreur ; une bonne note fait avancer le compteur", async ({ page }) => {
    await page.getByTestId("challenge-cell-0-9").click(); // C♯ sur le mi aigu
    await expect(page.getByTestId("challenge-message")).toContainText("Pas ici : cette note n’est pas dans la gamme");
    await expect(page.getByText("Erreurs dans ce tour : 1/3")).toBeVisible();
    await page.getByTestId(`challenge-cell-${targets[0]}`).click();
    await expect(page.getByText("1/17")).toBeVisible();
  });

  test("trois erreurs : la solution s'affiche et la partie passe au résultat", async ({ page }) => {
    for (const c of ["0-9", "1-9", "2-8"]) {
      await page.getByTestId(`challenge-cell-${c}`).click();
      await page.waitForTimeout(250);
    }
    await expect(page.getByText("Erreurs dans ce tour : 3/3")).toBeVisible();
    await expect(page.getByTestId("find-challenge-done")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("1 tour raté", { exact: false })).toBeVisible();
    await expect(page.getByText("Nouveau record !")).toHaveCount(0); // un record demande tous les tours réussis
  });

  test("toutes les notes trouvées : tour réussi, puis le résultat avec le temps et le record", async ({ page }) => {
    for (const c of targets) await page.getByTestId(`challenge-cell-${c}`).click();
    await expect(page.getByTestId("challenge-message")).toContainText("Tour réussi !");
    await expect(page.getByTestId("find-challenge-done")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("Nouveau record !")).toBeVisible();
    await expect(page.getByText("1 tours · 0 erreurs")).toBeVisible();
    // Rejouer : une nouvelle partie démarre, le record est affiché
    await page.getByTestId("challenge-replay").click();
    await expect(page.getByTestId("find-challenge-running")).toBeVisible();
    await expect(page.getByText("0/17")).toBeVisible();
  });
});
