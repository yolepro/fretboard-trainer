// Explorer : le bouton de tonalité des fiches (les degrés, les shell voicings).
import { expect, test } from "@playwright/test";

import { openApp, skipTour } from "./helpers";

test.describe("Explorer", () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await skipTour(page);
    await page.getByTestId("tab-explore").click();
    await expect(page.getByTestId("explorer-library")).toBeVisible();
  });

  test("Les degrés de la gamme : le bouton de tonalité dit « C », pas « C majeur »", async ({ page }) => {
    await page.getByTestId("explorer-card-degrees").click();
    await expect(page.getByTestId("pill-key").first()).toHaveText("C");
  });

  test("Accords à 4 sons en paysage : le bouton de tonalité suit le titre, à gauche, comme les autres fiches", async ({ page }) => {
    await page.getByTestId("explorer-card-four").click();
    await page.setViewportSize({ width: 844, height: 390 });
    const title = (await page.getByTestId("four-theory").boundingBox())!;
    const key = (await page.getByTestId("pill-key").first().boundingBox())!;
    expect(key.x - (title.x + title.width)).toBeLessThan(40);
  });
  for (const card of ["degrees", "cadences"]) {
    test(`${card} en paysage : le bouton de tonalité est à gauche, près du titre`, async ({ page }) => {
      await page.getByTestId(`explorer-card-${card}`).click();
      await page.setViewportSize({ width: 844, height: 390 });
      await expect(page.getByTestId("pill-key").first()).toBeVisible(); // l’écran finit de tourner
      const key = (await page.getByTestId("pill-key").first().boundingBox())!;
      expect(key.x).toBeLessThan(844 / 2);
    });
  }
});

// FS-104 : les cartes rangées par façon de parcourir le manche, et la gamme corde par corde.
test.describe("Explorer : sections et cordes", () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await skipTour(page);
    await page.getByTestId("tab-explore").click();
    await expect(page.getByTestId("explorer-library")).toBeVisible();
  });

  test("4 sections, plus rien dans Bientôt ; le filtre Arpèges ne garde que « Relier les positions »", async ({ page }) => {
    for (const s of ["position", "strings", "link", "colours"]) await expect(page.getByTestId(`section-${s}`)).toHaveCount(1);
    await expect(page.getByTestId("section-soon")).toHaveCount(0);
    await page.getByTestId("explorer-filter-arps").click();
    await expect(page.getByTestId("section-link")).toBeVisible();
    await expect(page.getByTestId("section-position")).toHaveCount(0);
  });

  test("« Le long des cordes » ouvre sa page Théorie", async ({ page }) => {
    await page.getByTestId("section-strings-theory").click();
    await expect(page.getByTestId("theory-screen")).toContainText("Jouer le long des cordes");
    // FS-103 : le tableau des 7 modes ; toucher un mode le joue sans quitter la page.
    await expect(page.getByTestId("mode-table")).toContainText("Mixolydien");
    await page.getByTestId("mode-row-dorian").click();
    await expect(page.getByTestId("mode-table")).toBeVisible();
  });

  test("Gammes corde par corde : les flèches changent de corde, puis deux cordes, puis la lecture", async ({ page }) => {
    await page.getByTestId("explorer-card-strings").click();
    const where = page.getByTestId("manche-string-arrows-label");
    await expect(where).toHaveText("Corde de B");
    await expect(page.getByTestId("rotate-hint")).toBeVisible(); // le long du manche : mieux en paysage
    await page.getByTestId("manche-string-arrows-next").click();
    await expect(where).toHaveText("Corde de E aigu");
    await expect(page.getByTestId("manche-string-arrows-next")).toHaveCount(0);
    await page.getByTestId("strings-2").click();
    await expect(where).toHaveText("Cordes de B et E aigu");
    await page.getByTestId("manche-string-arrows-prev").click();
    await expect(where).toHaveText("Cordes de G et B");
    // FS-108 : 1 octave, 2 octaves ou tout le manche
    await expect(page.getByTestId("pill-extent")).toHaveText("1 octave");
    await page.getByTestId("pill-extent").click();
    await page.getByTestId("strings-extent-all").click();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("pill-extent")).toHaveText("Tout le manche");
    await page.waitForTimeout(400);
    await page.screenshot({ path: "e2e/test-results/fs108.png" });
    const play = page.getByTestId("play-formula-button");
    await play.click();
    await expect(play).toHaveAttribute("aria-label", "Stop");
    await page.getByTestId("explorer-back").click();
    await expect(page.getByTestId("explorer-library")).toBeVisible();
  });
});

// FS-6 : un accord vu comme une recette ; toucher un degré ne bouge qu’une note.
test("Accords à 3 sons : la tierce fait passer de majeur à mineur, la quinte à diminué ; flèches, cordes, notes et Théorie", async ({ page }) => {
  await openApp(page);
  await page.getByTestId("tab-explore").click();
  await page.getByTestId("explorer-card-three").click();
  await skipTour(page);
  const name = page.getByTestId("three-chord-name");
  const says = page.getByTestId("three-says");
  const label = page.getByTestId("three-arrows-label");
  await expect(name).toHaveText("C");
  await expect(label).toHaveText(/^1 en bas · 1\//);
  await page.waitForTimeout(400);
  await page.getByTestId("three-type-aug").click();
  await expect(name).toHaveText("C+");
  await expect(says).toContainText("devient augmenté");
  await page.getByTestId("three-type-maj").click();
  await expect(name).toHaveText("C");
  await page.getByTestId("three-degree-1").click();
  await expect(says).toContainText("il ne bouge pas");
  const x = async () => Math.round((await page.getByTestId("three-screen").getByTestId("note-s2-f5").boundingBox())!.x);
  const hand = await x();
  await page.getByTestId("three-degree-3").click();
  await expect(name).toHaveText("Cm");
  await expect(says).toContainText("devient mineur");
  await expect(page.getByTestId("three-compare")).toHaveText("C → Cm");
  await page.getByTestId("three-degree-5").click();
  await expect(says).toContainText("devient diminué");
  await page.waitForTimeout(700);
  expect(await x()).toBe(hand); // le manche reste en place : seule la note a bougé
  await expect(page.getByTestId("three-score")).toContainText("♭"); // la tierce mineure s’écrit E♭, pas D♯
  await expect(page.getByTestId("three-score")).not.toContainText("♯");
  await page.getByTestId("three-degree-3").click();
  await expect(says).toContainText("remets-la");
  await page.getByTestId("three-degree-5").click();
  await expect(name).toHaveText("Cm");
  await page.getByTestId("three-arrows-next").click();
  await expect(label).toHaveText(/^♭3 en bas · 2\//);
  await expect(says).toContainText("1er renversement");
  await page.getByTestId("pill-strings").click();
  await page.getByTestId("three-strings-3").click();
  await expect(page.getByTestId("pill-strings")).toHaveText("E·A·D");
  await expect(label).toHaveText(/^♭3 en bas/); // le renversement est gardé
  await page.getByTestId("pill-show").click();
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(500);
  await page.getByTestId("three-theory").click();
  await expect(page.getByTestId("theory-screen")).toContainText("Quatre recettes");
});

// FS-7 : la septième s’ajoute ; Drop 2 et Drop 3.
test("Accords à 4 sons : de ∆7 à °7 une note à la fois, renversements, Drop 3 et Théorie", async ({ page }) => {
  await openApp(page);
  await page.getByTestId("tab-explore").click();
  await page.getByTestId("explorer-card-four").click();
  await skipTour(page);
  const name = page.getByTestId("four-chord-name");
  const says = page.getByTestId("four-says");
  const label = page.getByTestId("four-arrows-label");
  await expect(name).toHaveText("C∆7");
  await expect(page.getByTestId("pill-strings")).toHaveText("Drop 2 · D·G·B·E");
  await expect(label).toHaveText(/^1 en bas/); // on commence avec la tonique à la basse
  await page.getByTestId("four-degree-5").click();
  await expect(says).toContainText("Baisse d’abord la septième");
  for (const [d, chord] of [[7, "C7"], [3, "Cm7"], [5, "Cø"], [7, "C°7"]] as const) {
    await page.getByTestId(`four-degree-${d}`).click();
    await expect(name).toHaveText(chord);
  }
  await expect(page.getByTestId("four-compare")).toHaveText("Cø → C°7");
  // Les boutons rapides : le type directement, à la même place, et ce qui a changé.
  await page.getByTestId("four-type-dom7").click();
  await expect(name).toHaveText("C7");
  await expect(says).toHaveText("3 notes bougent : ♭3 → 3, ♭5 → 5, ♭♭7 → ♭7.");
  await expect(label).toHaveText(/^1 en bas/);
  await page.waitForTimeout(500);
  await page.getByTestId("four-type-m7").click();
  await expect(says).toContainText("La tierce descend d’une case");
  await page.getByTestId("four-type-dim7").click();
  await page.waitForTimeout(500);
  await page.getByTestId("four-arrows-next").click();
  await expect(says).toContainText("renversement");
  await expect(label).toHaveText(/^♭3 en bas/);
  await page.getByTestId("pill-strings").click();
  await page.waitForTimeout(500);
  await page.getByTestId("four-strings-4").click();
  await expect(page.getByTestId("pill-strings")).toHaveText("Drop 3 · E·D·G·B");
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(500);
  await page.getByTestId("four-theory").click();
  await expect(page.getByTestId("theory-screen")).toContainText("Pourquoi « drop »");
});

// FS-82 : les positions d’arpège partent plus grave, montent plus aigu, et reviennent.
test("Les arpèges : Cm7, position 2, du C case 8 au G case 15, tout à l’écran, aller et retour", async ({ page }) => {
  await openApp(page);
  await page.getByTestId("tab-explore").click();
  await page.getByTestId("explorer-card-chords").click();
  await skipTour(page);
  const screen = page.getByTestId("manche-position-arrows-label");
  await page.getByTestId("pill-formula").first().click();
  await page.getByTestId("picker-item-m7").click();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("pill-formula").first()).toContainText("Cm7");
  for (let i = 0; i < 9 && !/^Pos\. 2/.test((await screen.textContent()) ?? ""); i++) await page.getByTestId("manche-position-arrows-next").click();
  await expect(screen).toHaveText(/^Pos\. 2/);
  await page.waitForTimeout(600);
  for (const cell of ["note-s5-f8", "note-s0-f15"]) await expect(page.getByTestId(cell).first()).toBeInViewport({ ratio: 0.9 });
  // Aucune étiquette posée sur la dernière note.
  const top = (await page.getByTestId("note-s0-f15").first().boundingBox())!;
  for (const badge of ["manche-position-arrows-all", "manche-position-arrows-label"]) {
    const b = (await page.getByTestId(badge).boundingBox())!;
    expect(b.y + b.height).toBeLessThanOrEqual(top.y + 6);
  }
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(600);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  await page.getByTestId("pill-display").first().click();
  await expect(page.getByTestId("manche-trip-both")).toBeVisible();
  await page.getByTestId("manche-trip-up").click();
});

// FS-99 : un texte plus long que sa bulle défile tout seul.
test("Tour guidé : la bulle du tempo défile seule jusqu’en bas ; les rythmiques sont toutes citées", async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 375, height: 560 });
  await openApp(page);
  await page.goto("/settings");
  await page.getByText("Revoir le tour", { exact: false }).first().click();
  const text = page.getByTestId("tour-text");
  const next = async () => {
    await page.getByTestId("tour-next").or(page.getByTestId("tour-turn-skip")).first().click();
    await page.waitForTimeout(1400);
  };
  await expect(text).toBeVisible({ timeout: 15000 });
  await next();
  await expect(text).toContainText("une octave plus haut");
  for (let i = 0; i < 4 && !((await text.count()) && /Entraîneur de vitesse/.test((await text.textContent()) ?? "")); i++) await next();
  await expect(text).toContainText("Entraîneur de vitesse");
  const at = () => text.evaluate((e) => [e.scrollTop, e.scrollHeight - e.clientHeight]);
  const [, hidden] = await at();
  expect(hidden).toBeGreaterThan(4);
  await expect.poll(async () => { const [y, h] = await at(); return h - y; }, { timeout: 20000 }).toBeLessThan(2);
  await next();
  await expect(text).toContainText("Bossa nova");
  // La dernière bulle est sur l’Accueil, et montre la vraie roue dentée ; Précédent revient à l’exercice.
  for (const n of [6, 7]) {
    await page.getByTestId("tour-next").click();
    await expect(page.getByText(`Tour guidé · ${n} / 7`)).toBeVisible({ timeout: 10000 });
  }
  await expect(page).toHaveURL(/\/$/);
  const gear = page.getByTestId("home-settings");
  await expect(gear).toHaveCount(1); // un seul Accueil, pas un second empilé
  await expect(gear).toBeInViewport();
  const lit = (await page.getByTestId("tour-ring").boundingBox())!;
  const g = (await gear.boundingBox())!;
  expect(lit.x).toBeLessThanOrEqual(g.x);
  expect(lit.y).toBeLessThanOrEqual(g.y);
  expect(lit.x + lit.width).toBeGreaterThanOrEqual(g.x + g.width);
  expect(lit.width).toBeLessThan(80);
  await page.getByTestId("tour-skip").click(); // Précédent
  await expect(page.getByText("Tour guidé · 6 / 7")).toBeVisible({ timeout: 10000 });
  await expect(page).toHaveURL(/impro/);
  await page.getByTestId("tour-next").click();
  await expect(page.getByText("Tour guidé · 7 / 7")).toBeVisible({ timeout: 10000 });
  await page.getByTestId("tour-next").click(); // À toi de jouer
  await expect(page.getByTestId("tour")).toHaveCount(0);
  await expect(gear).toBeVisible();
});

// FS-95, FS-94 : la gamme seule, puis la même phrase finie par un chromatisme, une approche ou une enclosure.
test("Chromatismes, Notes d’approche, Enclosures : toucher un exemple le joue, avec métronome et accompagnement", async ({ page }) => {
  await openApp(page);
  await skipTour(page);
  await page.getByTestId("tab-explore").click();
  const figure = page.getByTestId("chroma-figure");
  const play = page.getByTestId("chroma-play");
  const ENDS = { chromatic: ["passing", "D → D# → E"], approach: ["below", "F# → G"], enclosure: ["mixed", "A → F# → G"] } as const;
  for (const [card, [example, end]] of Object.entries(ENDS)) {
    await page.getByTestId(`explorer-card-${card}`).click();
    await expect(figure).toHaveText("C D E F G A B C");
    await page.getByTestId(`chroma-${example}`).click(); // choisir, c'est écouter
    await expect(figure).toHaveText(end);
    await expect(play).toHaveAttribute("aria-label", /Stop|Arrêter|Pause/);
    await page.getByTestId("chroma-metronome").click(); // un réglage changé : on s'arrête, Jouer repart avec
    await expect(play).toHaveAttribute("aria-label", /Jouer|Lecture|Écouter/);
    await play.click();
    await expect(play).toHaveAttribute("aria-label", /Stop|Arrêter|Pause/);
    await page.getByTestId("chroma-back").click();
  }
  await page.getByTestId("explorer-card-enclosure").click();
  // Ces cartes ont leur propre rythme : 140, en jazz ou sans rythmique, rien d'autre.
  const tempo = page.getByTestId("chroma-tempo");
  await expect(tempo).toContainText("140");
  await expect(tempo).toContainText("Jazz");
  await tempo.click();
  await expect(page.locator('[data-testid^="chroma-tempo-groove-"]')).toHaveCount(2);
  await page.getByTestId("chroma-tempo-groove-none").click();
  await page.getByTestId("chroma-tempo-outside").click({ position: { x: 5, y: 5 } });
  await expect(tempo).toContainText("Sans rythmique");
  await page.getByTestId("chroma-theory").click();
  await expect(page.getByTestId("theory-screen")).toContainText("encerclement");
});
