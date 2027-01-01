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
  await expect(page.getByText(/G7 · Bertha/).first()).toBeVisible({ timeout: 20_000 });
  await page.screenshot({ path: "/tmp/shots/bertha-2.png" });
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

test("musique d’ambiance : éteinte au départ ; allumée, elle joue sur l’Accueil et s’arrête quand on le quitte", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __loops: number };
    w.__loops = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a: [number?, number?, number?]) {
      if (this.loop) {
        w.__loops++;
        const stop = this.stop.bind(this);
        let on = true;
        this.stop = (...b: [number?]) => {
          if (on) w.__loops--;
          on = false;
          stop(...b);
        };
      }
      return start.apply(this, a);
    };
  });
  const loops = () => page.evaluate(() => (window as unknown as { __loops: number }).__loops);
  await openApp(page);
  await page.getByTestId("tab-home").click();
  await page.waitForTimeout(1500);
  expect(await loops()).toBe(0);
  await page.screenshot({ path: "/tmp/shots/home-off.png" });
  await page.getByTestId("home-music").click();
  await expect.poll(loops, { timeout: 15_000 }).toBe(1);
  await page.screenshot({ path: "/tmp/shots/home-on.png" });
  await page.getByTestId("tab-improviser").click();
  await expect.poll(loops, { timeout: 5000 }).toBe(0);
  await skipTour(page);
  await page.getByTestId("tab-home").click();
  await expect.poll(loops, { timeout: 15_000 }).toBe(1);
  await page.getByTestId("home-music").click();
  await expect.poll(loops, { timeout: 5000 }).toBe(0);
});
