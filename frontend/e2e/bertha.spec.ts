// Majeure et Bertha, l'arpège °7 (FS-118) et la musique d'ambiance de l'Accueil (FS-119).
import { expect, test } from "@playwright/test";

import { openApp, openCard, skipTour } from "./helpers";

test("Majeure et Bertha : la gamme du moment change sur le manche, et on choisit où placer Bertha", async ({ page }) => {
  await openApp(page);
  await page.getByTestId("tab-learn").click();
  await skipTour(page);
  await openCard(page, "bertha");
  await expect(page.getByTestId("fingering-screen")).toContainText("C majeure");
  await page.waitForTimeout(600);
  await page.screenshot({ path: "/tmp/shots/bertha-1.png" });
  await page.getByTestId("fingering-play").click();
  // Quatre notes avant le changement, la gamme qui vient s’annonce ; puis elle prend la place, et annonce le retour.
  await expect(page.getByText(/C majeure → G7 · Bertha/).first()).toBeVisible({ timeout: 20_000 });
  await page.screenshot({ path: "/tmp/shots/bertha-2a.png" });
  await expect(page.getByText(/^G7 · Bertha · Pos/).first()).toBeVisible({ timeout: 20_000 });
  await page.screenshot({ path: "/tmp/shots/bertha-2.png" });
  await expect(page.getByText(/G7 · Bertha → C majeure/).first()).toBeVisible({ timeout: 20_000 });
  await page.screenshot({ path: "/tmp/shots/bertha-2b.png" });
  await page.getByTestId("fingering-stop").click();
  await page.getByTestId("pill-where").click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: "/tmp/shots/bertha-3.png" });
  await page.getByTestId("bertha-tonic").click();
  await page.getByTestId("where-sheet-close").click();
  await expect(page.getByTestId("pill-where")).toContainText("C°7 → C");
  await page.getByTestId("open-theory").click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: "/tmp/shots/bertha-4.png" });
});

test("arpège °7 : quatre formes nommées par leur départ, dans Arpèges à 4 sons et Enchaînement d’arpèges", async ({ page }) => {
  await openApp(page);
  await page.getByTestId("tab-learn").click();
  await skipTour(page);
  await openCard(page, "arp");
  await page.getByTestId("pill-arp-type").click();
  await page.getByTestId("arp-type-dim7").click();
  await page.getByTestId("arp-type-sheet-close").click();
  await expect(page.getByTestId("pill-arp-type")).toContainText("C°7");
  await expect(page.getByTestId("fingering-screen")).toContainText(/Départ (fondamentale|tierce|quinte|septième)/);
  await page.waitForTimeout(600);
  await page.screenshot({ path: "/tmp/shots/dim7.png" });
  await page.getByTestId("back-to-library").click();
  await openCard(page, "arp-h");
  await expect(page.getByTestId("pill-arp-type")).toContainText("C°7");
  await page.waitForTimeout(600);
  await page.screenshot({ path: "/tmp/shots/dim7-h.png" });
});

test("musique d’ambiance : éteinte au départ ; allumée, elle continue dans les menus et les Réglages, se tait dans une carte, et reprend", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __music: HTMLMediaElement | null };
    w.__music = null;
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (/ambiance|defis/.test(this.src)) w.__music = this;
      return play.apply(this);
    };
  });
  const on = () => page.evaluate(() => { const m = (window as unknown as { __music: HTMLMediaElement | null }).__music; return !!m && !m.paused; });
  const at = () => page.evaluate(() => (window as unknown as { __music: HTMLMediaElement }).__music.currentTime);
  await openApp(page);
  await page.getByTestId("tab-home").click();
  await page.waitForTimeout(1200);
  expect(await on()).toBe(false);
  await page.getByTestId("home-music").click();
  await expect.poll(on, { timeout: 8000 }).toBe(true);
  // Les menus et les Réglages : elle continue.
  for (const tab of ["explore", "learn", "improviser", "defis"]) {
    await page.getByTestId(`tab-${tab}`).click();
    await skipTour(page);
    await page.waitForTimeout(700);
    expect([tab, await on()]).toEqual([tab, true]);
  }
  await page.getByTestId("ear-settings").click();
  await page.waitForTimeout(900);
  expect(await on()).toBe(true);
  await page.goBack();
  // Une carte : elle se tait ; de retour à la liste, elle reprend où elle en était.
  await page.getByTestId("tab-learn").click();
  await openCard(page, "scale");
  await expect.poll(on, { timeout: 5000 }).toBe(false);
  const left = await at();
  await page.getByTestId("back-to-library").click();
  await expect.poll(on, { timeout: 5000 }).toBe(true);
  expect(await at()).toBeGreaterThanOrEqual(left);
  await page.getByTestId("tab-improviser").click();
  await page.getByTestId("improviser-family-grid").click();
  await expect.poll(on, { timeout: 5000 }).toBe(false);
  // Page rechargée : elle démarre toute seule au premier toucher, sans repasser par le bouton.
  await page.goto("/");
  await expect(page.getByTestId("home-music")).toHaveAttribute("aria-checked", "true");
  await page.getByTestId("home-description").click();
  await expect.poll(on, { timeout: 8000 }).toBe(true);
  await page.getByTestId("home-music").click();
  await expect.poll(on, { timeout: 5000 }).toBe(false);
});

test("les Défis et Mon parcours ont leur musique, plus rapide : un seul morceau à la fois, et la bossa revient dans les autres onglets", async ({ page }) => {
  await page.addInitScript(() => {
    const all = new Set<HTMLMediaElement>();
    (window as unknown as { __all: Set<HTMLMediaElement> }).__all = all;
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      all.add(this);
      return play.apply(this);
    };
  });
  const heard = () => page.evaluate(() => [...(window as unknown as { __all: Set<HTMLMediaElement> }).__all].filter((m) => !m.paused).map((m) => /(ambiance|defis)/.exec(m.src)?.[0]).join());
  await openApp(page);
  await page.getByTestId("tab-home").click();
  await page.getByTestId("home-music").click();
  await expect.poll(heard, { timeout: 8000 }).toBe("ambiance");
  await page.getByTestId("tab-defis").click();
  await expect.poll(heard, { timeout: 5000 }).toBe("defis");
  await page.getByTestId("ear-settings").click();
  await page.waitForTimeout(1000);
  expect(await heard()).toBe("defis");
  await page.goBack();
  await page.getByTestId("tab-explore").click();
  await expect.poll(heard, { timeout: 5000 }).toBe("ambiance");
  // Mon parcours : le blues aussi, puis la bossa de retour sur l’Accueil.
  await page.getByTestId("tab-home").click();
  await page.getByTestId("path-choose").click();
  await expect.poll(heard, { timeout: 5000 }).toBe("defis");
  await page.goBack();
  await expect.poll(heard, { timeout: 5000 }).toBe("ambiance");
});
