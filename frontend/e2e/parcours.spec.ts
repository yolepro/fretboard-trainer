// Accueil › Mon parcours (FS-110) : choisir un niveau, ouvrir une étape, la finir en jouant.
import { expect, test, type Page } from "@playwright/test";

import { openApp, skipTour } from "./helpers";

// Les notes lancées, par Web Audio ou par un lecteur : le son d'une étape finie, d'un niveau fini.
const notes = (page: Page) => page.evaluate(() => (window as unknown as { __notes: number }).__notes);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __notes: number };
    w.__notes = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a: Parameters<typeof start>) {
      w.__notes++;
      return start.apply(this, a);
    };
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      w.__notes++;
      return play.apply(this);
    };
  });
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

for (const [level, id, card] of [["link", "caged", "CAGED"]]) {
  test(`${card} : « C’est vu » est sur la carte, sans cacher ses commandes`, async ({ page }) => {
    await page.getByTestId("path-choose").click();
    await page.getByTestId(`path-level-${level}`).click();
    await page.getByTestId(`path-step-${id}`).click();
    await page.getByTestId("path-start").click();
    await skipTour(page);
    await expect(page.getByTestId("path-see-ok")).toBeInViewport({ ratio: 1 });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `/tmp/q-${id}.png` });
    const before = await notes(page);
    await page.getByTestId("path-see-ok").click();
    await expect.poll(async () => (await notes(page)) - before).toBe(1); // la musique de l'étape finie, mélangée en un seul son
    await expect(page.getByText("Étape faite").filter({ visible: true }).first()).toBeVisible();
    await expect(page.getByTestId("path-see")).toHaveCount(0);
  });
}

test("Accords ouverts : chaque accord affiché compte, même carte rouverte depuis Explorer ; au dernier, l’étape est faite", async ({ page }) => {
  await page.getByTestId("path-choose").click();
  await page.getByTestId("path-level-start").click();
  await page.getByTestId("path-step-open-chords").click();
  await page.getByTestId("path-start").click();
  await skipTour(page);
  await expect(page.getByTestId("path-see-count")).toHaveText("1 / 25");
  const next = page.getByTestId("shape-arrows-next");
  for (let i = 0; i < 9; i++) await next.click();
  await expect(page.getByTestId("path-see-count")).toHaveText("10 / 25");
  await page.getByTestId("pill-shape").click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: "/tmp/acc2.png" });
  await page.getByTestId("open-10").click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: "/tmp/acc1.png" });
  // L'appli est relancée, et la carte ouverte depuis l'onglet, sans « Commencer ».
  await page.reload();
  await page.getByTestId("tab-explore").click();
  await page.getByTestId("explorer-card-open").click();
  await expect(page.getByTestId("path-see-count")).toHaveText("11 / 25");
  await page.getByTestId("shape-arrows-prev").click();
  for (let i = 0; i < 12; i++) await page.getByTestId("shape-arrows-prev").click();
  await expect(page.getByTestId("path-see-count")).toHaveText("24 / 25");
  await expect(page.getByTestId("path-banner")).toHaveCount(0);
  await page.getByTestId("shape-arrows-prev").click();
  await expect(page.getByTestId("path-banner")).toBeVisible();
  await expect(page.getByTestId("path-see")).toHaveCount(0);
  await page.waitForTimeout(500);
  await page.screenshot({ path: "/tmp/acc3.png" });
});

test("la dernière étape du niveau Débutant : la page de félicitations, qu’on retrouve depuis l’Accueil et la liste", async ({ page }) => {
  await page.getByTestId("path-choose").click();
  await page.getByTestId("path-level-start").click();
  await page.getByTestId("path-step-find-notes").click();
  for (let i = 0; i < 5; i++) {
    await expect(page.getByTestId("path-party-page")).toHaveCount(0);
    await page.getByTestId("path-skip").click();
  }
  await expect(page.getByTestId("path-party-page")).toContainText("Bravo, tes repères sont posés !");
  await expect(page.getByTestId("confetti")).toHaveCount(1);
  await expect.poll(() => notes(page)).toBe(1); // une seule musique, celle du niveau ; les étapes passées à la main sont restées muettes
  await page.waitForTimeout(1500);
  await page.screenshot({ path: "/tmp/fete1.png" });
  await page.getByTestId("path-stop").click();
  await expect(page.getByTestId("home-path")).toContainText("Niveau terminé");
  await page.getByTestId("home-path").getByTestId("path-party").click();
  await expect(page.getByTestId("path-party-page")).toBeVisible();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: "/tmp/fete2.png" });
  await page.getByTestId("path-next-level").click();
  await page.getByTestId("path-tab-start").click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: "/tmp/fete3.png" });
  await page.getByTestId("path-screen").getByTestId("path-party").click();
  await expect(page.getByTestId("path-party-page")).toBeVisible();
});

test("parcours Modes : la même tonique, puis les degrés, guitare allumée ; une fois terminé, il s’affiche en vert", async ({ page }) => {
  await page.getByTestId("path-choose").click();
  await page.getByTestId("path-level-modes").click();
  const open = async (id: string, said: string) => {
    await page.getByTestId(`path-step-${id}`).click();
    await page.getByTestId("path-start").click();
    await skipTour(page);
    await expect(page.getByTestId("path-screen")).toHaveCount(0);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `/tmp/shots/${id}.png` });
    await expect(page.getByText(said).filter({ visible: true }).first()).toBeVisible();
    await page.getByTestId("tab-home").click();
    await page.getByTestId("path-steps").click();
  };
  await open("modes-tonic", "Lydien");
  await open("modes-degrees", "Ionien");
  await page.getByTestId("path-step-modes-tonic").click();
  await page.getByTestId("path-skip").click();
  await page.getByTestId("path-skip").click();
  await expect(page.getByTestId("path-party-page")).toContainText("sept couleurs");
  await page.waitForTimeout(800);
  await page.screenshot({ path: "/tmp/shots/modes-fete.png" });
  await page.getByTestId("path-stop").click();
  await page.getByTestId("path-change").click();
  await expect(page.getByTestId("path-level-modes")).toContainText("Parcours terminé");
  await page.waitForTimeout(500);
  await page.screenshot({ path: "/tmp/shots/parcours-liste.png", fullPage: true });
  await page.getByTestId("path-level-modes").click();
  await page.waitForTimeout(500);
  await expect(page.getByTestId("path-tab-modes")).toBeInViewport({ ratio: 0.9 }); // l’onglet choisi est à l’écran
  await page.screenshot({ path: "/tmp/shots/parcours-modes.png" });
});
