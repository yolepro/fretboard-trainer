// S'exercer : la bibliothèque, un exercice (positions, lecture, pause), les réglages qui restent d'une visite à l'autre.
import { expect, test, type Page } from "@playwright/test";

import { openApp, skipTour } from "./helpers";

async function openCard(page: Page, id: string) {
  await page.getByTestId(`library-card-${id}`).click();
  await skipTour(page);
  await expect(page.getByTestId("fingering-screen")).toBeVisible();
}

async function back(page: Page) {
  await page.getByTestId("back-to-library").first().click();
  await expect(page.getByTestId("exercise-library")).toBeVisible();
}

const play = (page: Page) => page.getByTestId("fingering-play").first();
const where = (page: Page) => page.getByTestId("fingering-position-arrows-label");

test.describe("S'exercer", () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await page.getByTestId("tab-learn").click();
    await skipTour(page);
    await expect(page.getByTestId("exercise-library")).toBeVisible();
  });

  test("Montée & descente de gamme : les flèches passent d'une position à la suivante et reviennent", async ({ page }) => {
    await openCard(page, "scale");
    await expect(page.getByTestId("fingering-title").first()).toContainText("Montée & descente de gamme");
    await expect(page.getByTestId("fingering-score")).toBeVisible();
    const first = (await where(page).textContent()) ?? "";
    expect(first).toMatch(/^Pos\. \d/);
    await page.getByTestId("fingering-position-arrows-next").click();
    await expect(where(page)).not.toHaveText(first);
    await page.getByTestId("fingering-position-arrows-prev").click();
    await expect(where(page)).toHaveText(first);
    await back(page);
  });

  test("lecture : Jouer, Pause, Reprendre, puis Stop revient au début", async ({ page }) => {
    await openCard(page, "scale");
    await expect(play(page)).toHaveAttribute("aria-label", "Jouer");
    await play(page).click();
    await expect(play(page)).toHaveAttribute("aria-label", "Pause");
    await page.waitForTimeout(1500);
    await play(page).click();
    await expect(play(page)).toHaveAttribute("aria-label", "Reprendre");
    await play(page).click();
    await expect(play(page)).toHaveAttribute("aria-label", "Pause");
    await page.getByTestId("fingering-stop").first().click();
    await expect(play(page)).toHaveAttribute("aria-label", "Jouer");
    // Quitter pendant une pause : en revenant, l'exercice repart du début
    await play(page).click();
    await page.waitForTimeout(800);
    await play(page).click();
    await expect(play(page)).toHaveAttribute("aria-label", "Reprendre");
    await back(page);
    await openCard(page, "scale");
    await expect(play(page)).toHaveAttribute("aria-label", "Jouer");
  });

  test("Gamme par intervalles horizontale, en tierces au départ : le jeu de cordes choisi est gardé en revenant à l'exercice", async ({ page }) => {
    await openCard(page, "intervals-h");
    const before = (await page.getByTestId("pill-where").first().textContent()) ?? "";
    await page.getByTestId("pill-where").first().click();
    await page.getByTestId("hz-strings-2").click();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("pill-where").first()).not.toHaveText(before);
    const label = (await page.getByTestId("pill-where").first().textContent()) ?? "";
    await back(page);
    await openCard(page, "intervals-h");
    await expect(page.getByTestId("pill-where").first()).toHaveText(label);
  });

  test("Gamme sur une corde (FS-14) : une corde au choix, jusqu’à la case 12 ou tout le manche, et la lecture part", async ({ page }) => {
    await openCard(page, "string");
    const pill = page.getByTestId("pill-where").first();
    await expect(pill).toHaveText("Corde de E grave");
    await pill.click();
    await page.getByTestId("hz-strings-3").click();
    await expect(page.getByTestId("hz-extent-twelve")).toBeVisible();
    await page.screenshot({ path: "e2e/test-results/fs14-sheet.png" });
    await page.getByTestId("hz-extent-all").click();
    await page.keyboard.press("Escape");
    await expect(pill).toHaveText("Corde de G");
    await play(page).click();
    await expect(play(page)).toHaveAttribute("aria-label", "Pause");
    await page.screenshot({ path: "e2e/test-results/fs14.png" });
  });

  test("Intervalles (FS-11) : ni tonalité ni gamme, seulement l’intervalle et la case", async ({ page }) => {
    await openCard(page, "intervals");
    const pill = page.getByTestId("pill-interval").first();
    await expect(pill).toHaveText("Quarte juste");
    await expect(page.getByTestId("pill-scale")).toHaveCount(0);
    await pill.click();
    await expect(page.getByTestId(/^interval-\d+$/)).toHaveCount(12);
    await page.getByTestId("interval-9").click();
    await page.keyboard.press("Escape");
    await expect(pill).toHaveText("Sixte majeure");
    await expect(where(page)).toHaveText("Case 5");
    await page.getByTestId("fingering-position-arrows-next").click();
    await expect(where(page)).toHaveText("Case 6");
    await play(page).click();
    await expect(play(page)).toHaveAttribute("aria-label", "Pause");
    await back(page);
    await openCard(page, "intervals");
    await expect(pill).toHaveText("Sixte majeure");
  });

  for (const card of ["scale-intervals", "intervals-h"])
    test(`${card} (FS-11) : trois gammes au choix, D dorien s’ouvre en C majeur et reste D dorien ailleurs`, async ({ page }) => {
      const scale = page.getByTestId("pill-scale").first();
      await openCard(page, "scale");
      await scale.click();
      await page.getByTestId("picker-item-dorian").click();
      await expect(scale).toHaveText("C · Dorien");
      await back(page);
      await openCard(page, card);
      await expect(scale).toHaveText("Bb · Majeure"); // C dorien = B♭ majeur
      // À l’horizontale, l’intervalle et les cordes se règlent ensemble : un seul bouton, un seul panneau.
      const along = card === "intervals-h";
      const gap = page.getByTestId(along ? "pill-where" : "pill-gap").first();
      await expect(gap).toHaveText(along ? "Tierces · E·A" : "Tierces");
      await gap.click();
      await expect(page.getByTestId("gap-selector").getByTestId(/^gap-(?!selector)/)).toHaveCount(7);
      if (along) {
        await expect(page.getByTestId("pill-gap")).toHaveCount(0);
        await page.getByTestId("hz-strings-3").click(); // Sol et Si
        await page.getByTestId("gap-sixths").click(); // changer d’intervalle garde la corde grave
        await expect(page.getByTestId("hz-extent")).toBeVisible();
        await page.waitForTimeout(500);
        await page.screenshot({ path: "/tmp/one-sheet.png" });
      } else {
        await page.waitForTimeout(500);
        await page.screenshot({ path: "/tmp/gap-sheet.png" });
        await page.getByTestId("gap-sixths").click();
      }
      await page.keyboard.press("Escape");
      const chosen = along ? "Sixtes · G·E" : "Sixtes";
      await expect(gap).toHaveText(chosen);
      await page.waitForTimeout(400);
      await page.screenshot({ path: `/tmp/${card}.png` });
      await back(page);
      await openCard(page, "scale");
      await expect(scale).toHaveText("C · Dorien");
      await back(page);
      await openCard(page, card);
      await expect(gap).toHaveText(along ? "Sixtes · E·D" : "Sixtes"); // après un autre exercice : cordes graves
      await scale.click();
      await expect(page.getByTestId(/^picker-item-/)).toHaveCount(3);
      await expect(page.getByTestId("same-notes")).toContainText("C dorien");
      await page.waitForTimeout(500);
      await page.screenshot({ path: `/tmp/${card}-sheet.png` });
      await page.getByTestId("picker-item-harmonic").click();
      await expect(scale).toHaveText("Bb · Mineure harmonique");
      await play(page).click();
      await expect(play(page)).toHaveAttribute("aria-label", "Pause");
      await page.setViewportSize({ width: 844, height: 390 });
      await page.waitForTimeout(700);
      await page.screenshot({ path: `/tmp/${card}-l.png` });
    });

  test("Gamme en zigzag (FS-113) : le départ, l’étendue, et la position jouée qui suit la main", async ({ page }) => {
    test.slow(); // on attend le changement de position
    await openCard(page, "zigzag");
    const pill = page.getByTestId("pill-where").first();
    await expect(pill).toHaveText("Tout le manche");
    await expect(where(page)).toHaveText("Départ pos. 1");
    await page.getByTestId("fingering-position-arrows-next").click();
    await expect(where(page)).toHaveText("Départ pos. 2");
    await page.getByTestId("fingering-position-arrows-prev").click();
    await pill.click();
    await page.getByTestId("zigzag-2").click();
    await page.keyboard.press("Escape");
    await expect(pill).toHaveText("2 positions");
    await page.waitForTimeout(400);
    // En portrait : la position 1 de C (cases 7 à 10) et l’arrivée sur le Mi aigu, case 13, sont à l’écran.
    for (const cell of ["note-s5-f7", "note-s0-f13"]) await expect(page.getByTestId(cell)).toBeInViewport({ ratio: 0.9 });
    await page.screenshot({ path: "/tmp/z1.png" });
    await play(page).click();
    await expect(where(page)).toHaveText("Pos. 1 ↑");
    await expect(where(page)).toHaveText("Pos. 2 ↓", { timeout: 30000 });
    await page.screenshot({ path: "/tmp/z2.png" });
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(600);
    await page.screenshot({ path: "/tmp/z3.png" });
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(where(page)).toHaveText("Pos. 1 ↓", { timeout: 30000 });
    await page.getByTestId("fingering-stop").first().click();
    await expect(where(page)).toHaveText("Départ pos. 1");
    await page.getByTestId("open-exercise").first().click();
    await expect(page.getByText("On change de position sur une corde de Mi", { exact: false })).toBeAttached();
  });

  test("Gamme en enclosures : la position et les cases à côté sont à l’écran, la gamme pentatonique laisse la place à la majeure", async ({ page }) => {
    await openCard(page, "scale");
    await page.getByTestId("pill-scale").first().click();
    await page.getByTestId("picker-item-pentamin").first().click();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("pill-scale").first()).toContainText(/penta/i);
    await back(page);
    await openCard(page, "enclosures");
    await expect(page.getByText("Gamme en enclosures").first()).toBeVisible();
    await expect(page.getByTestId("pill-scale").first()).toContainText("Majeure");
    await expect(where(page)).toHaveText("Pos. 1 · 1/2");
    await page.waitForTimeout(500);
    // C, position 1 : cases 7 à 10, et la main s’étire d’une case de chaque côté.
    for (const cell of ["note-s0-f7", "note-s0-f10", "note-s5-f7", "note-s5-f10"]) await expect(page.getByTestId(cell)).toBeInViewport({ ratio: 0.9 });
    await page.screenshot({ path: "/tmp/p1.png" });
    await play(page).click();
    await page.waitForTimeout(9500);
    await page.screenshot({ path: "/tmp/p2.png" });
    await page.getByTestId("fingering-stop").first().click();
    await page.getByTestId("fingering-position-arrows-next").click();
    await expect(where(page)).toContainText("Pos. 2");
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(700);
    await page.screenshot({ path: "/tmp/p3.png" });
  });

  test("Enchaînement d’arpèges : les flèches vont d’un départ à l’autre ; Triade en octaves : majeure, mineure, diminuée", async ({ page }) => {
    await openCard(page, "arp-h");
    await expect(where(page)).toHaveText("Départ tierce (3) · 1/2");
    await expect(page.getByTestId("pill-where")).toHaveCount(0);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: "/tmp/p1.png" });
    const next = page.getByTestId("fingering-position-arrows-next");
    for (const n of ["quinte (5)", "septième (7)", "fondamentale (1)"]) {
      await next.click();
      await expect(where(page)).toHaveText(`Départ ${n}`);
    }
    await page.waitForTimeout(500);
    await page.screenshot({ path: "/tmp/p2.png" });
    // Le départ choisi reste quand l’accord change ; la ♭7 garde son bémol.
    await page.getByTestId("fingering-position-arrows-prev").click();
    await page.getByTestId("pill-arp-type").first().click();
    await page.getByTestId("arp-type-dom7").click();
    await page.getByTestId("arp-type-sheet-close").click();
    await expect(where(page)).toContainText("Départ septième (♭7)");
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(700);
    await page.screenshot({ path: "/tmp/p3.png" });
    await page.setViewportSize({ width: 390, height: 844 });
    await back(page);
    await openCard(page, "arp-2");
    await expect(page.getByTestId("pill-arp-type").first()).toHaveText("C");
    await page.getByTestId("pill-arp-type").first().click();
    await page.getByTestId("arp-triad-min").click();
    await page.getByTestId("arp-type-sheet-close").click();
    await expect(page.getByTestId("pill-arp-type").first()).toHaveText("Cm");
    await expect(where(page)).toHaveText("Départ fondamentale (1)");
    await next.click();
    await expect(where(page)).toHaveText("Départ tierce (♭3)");
    await page.waitForTimeout(500);
    await page.screenshot({ path: "/tmp/p4.png" });
  });

  test("Trouver les passages (FS-114) : aller-retour entre deux positions, tout le manche, et la Théorie des 5 positions", async ({ page }) => {
    test.slow(); // on attend le retour de la montée
    await openCard(page, "passages");
    const pill = page.getByTestId("pill-where").first();
    await expect(pill).toHaveText("Aller-retour");
    await expect(page.getByTestId("passage-overlay")).toBeVisible();
    const first = (await where(page).textContent()) ?? "";
    expect(first).toMatch(/^Pos\. \d → \d$/);
    await page.getByTestId("fingering-position-arrows-prev").click();
    await expect(where(page)).not.toHaveText(first);
    await page.getByTestId("fingering-position-arrows-next").click();
    await expect(where(page)).toHaveText(first);
    await page.waitForTimeout(400);
    // En portrait, toute la position et la note où le glissé arrive sont à l’écran (C, positions 1 et 2 : cases 7 à 12).
    for (const cell of ["note-s5-f7", "note-s4-f12"]) await expect(page.getByTestId(cell)).toBeInViewport({ ratio: 0.9 });
    await page.screenshot({ path: "/tmp/p1.png" });
    await play(page).click();
    await expect(play(page)).toHaveAttribute("aria-label", "Pause");
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(6000);
    await page.screenshot({ path: "/tmp/p2.png" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByTestId("fingering-stop").first().click();
    // Tout le manche
    await pill.click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: "/tmp/p3.png" });
    await page.getByTestId("passage-4-5").click();
    await page.keyboard.press("Escape");
    await expect(pill).toHaveText("Tout le manche · 4 → 5");
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: "/tmp/p4.png" });
    await page.setViewportSize({ width: 390, height: 844 });
    await play(page).click();
    await expect(play(page)).toHaveAttribute("aria-label", "Pause");
    // Le retour : au bout de la montée, le manche reste sur les notes aiguës et les flèches changent de sens.
    await page.waitForTimeout(22 * 750 + 3500);
    await page.screenshot({ path: "/tmp/p7.png" });
    await expect(page.getByTestId("note-s0-f12")).toBeInViewport();
    await back(page);
    await openCard(page, "passages");
    await expect(pill).toHaveText("Tout le manche · 4 → 5");
    // La gamme : majeure seulement, avec le rappel des modes
    await page.getByTestId("pill-scale").first().click();
    await expect(page.getByTestId(/^picker-item-/)).toHaveCount(1);
    await expect(page.getByTestId("same-notes")).toContainText("D dorien");
    await page.getByTestId("scale-picker-close").click(); // Échap n'agit qu'une fois le panneau ouvert en entier
    await page.getByTestId("open-exercise").first().click();
    for (let n = 1; n <= 5; n++) await expect(page.getByTestId(`passage-diagram-${n}`)).toBeAttached();
    await expect(page.getByTestId("passage-diagram-1")).toContainText("Position 1 → 2");
    await page.getByTestId("passage-way-back").click();
    await expect(page.getByTestId("passage-diagram-1")).toContainText("Position 2 → 1");
    await expect(page.getByTestId("passage-diagram-5")).toContainText("Position 1 → 5");
    await page.getByTestId("passage-diagram-1").scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await page.screenshot({ path: "/tmp/p5.png" });
    await page.getByTestId("passage-diagram-5").scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await page.screenshot({ path: "/tmp/p6.png" });
  });

  test("arpèges à 4 sons : les flèches changent de schéma", async ({ page }) => {
    await openCard(page, "arp");
    const first = (await where(page).textContent()) ?? "";
    await page.getByTestId("fingering-position-arrows-next").click();
    await expect(where(page)).not.toHaveText(first);
  });

  test("la carte Modes ouvre son écran, l'onglet S'exercer ramène à la bibliothèque", async ({ page }) => {
    await page.getByTestId("library-card-modes").click();
    await skipTour(page);
    await expect(page.getByTestId("modes-position-arrows")).toBeVisible();
    await expect(page.getByTestId("exercise-library")).toHaveCount(0);
    await page.getByTestId("tab-learn").click();
    await expect(page.getByTestId("exercise-library")).toBeVisible();
  });
  test("Gammes brisées par 3 : le titre ouvre la Théorie comme ailleurs ; la forme se choisit dans Réglages", async ({ page }) => {
    await openCard(page, "broken-3");
    await page.getByTestId("open-exercise").first().click();
    await expect(page.getByTestId("theory-screen")).toBeVisible();
    await page.getByTestId("theory-close").click();
    await page.getByTestId("pill-display").first().click();
    await expect(page.getByTestId("display-sheet").getByText("Réglages").first()).toBeVisible();
    await page.getByTestId("broken-p3d").first().click();
    await expect(page.getByTestId("fingering-title").first()).toContainText("321");
  });
  for (const [card, ex] of [["modes", "modes"], ["guides", "guides"], ["shells", "shells"]] as const) {
    test(`${card} : les réglages s’ouvrent par le bouton rond à curseurs, sans libellé, comme dans les gammes`, async ({ page }) => {
      await page.getByTestId(`library-card-${card}`).click();
      await skipTour(page);
      const btn = page.getByTestId(`pill-${ex}-settings`).first();
      await expect(btn).toHaveText("");
      await btn.click();
      await expect(page.getByTestId(`${ex}-settings`).getByText("Réglages", { exact: true }).first()).toBeVisible();
    });
  }
  for (const card of ["modes", "guides", "shells"]) {
    test(`${card} en paysage : le bouton de tonalité est à gauche, près du titre`, async ({ page }) => {
      await page.getByTestId(`library-card-${card}`).click();
      await skipTour(page);
      await page.setViewportSize({ width: 844, height: 390 });
      // La rotation redessine l'écran : on attend que le bouton soit en place avant de le mesurer.
      await expect.poll(async () => (await page.getByTestId("pill-key").first().boundingBox())?.x ?? 844).toBeLessThan(844 / 2);
    });
  }
});
