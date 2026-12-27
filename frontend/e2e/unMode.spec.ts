// Improviser › Un mode, un accord, et Réglages › Cordes jouées (FS-103).
import { expect, test, type Page } from "@playwright/test";

import { openApp, skipTour } from "./helpers";

async function openDorian(page: Page) {
  await page.getByTestId("tab-improviser").click();
  await skipTour(page);
  await page.getByTestId("improviser-family-modal").click();
  await skipTour(page);
  await page.getByTestId("pill-impro-prog").first().click();
  await page.getByTestId("impro-prog-one-dorian").click();
}

type Sound = { start: number; loop: number; looped: boolean; stop?: number };
/** Note quand chaque longue piste (l'accompagnement) part et s'arrête, à l'horloge audio. */
const spy = () => {
  const w = window as unknown as { __sounds: object[] };
  w.__sounds = [];
  const P = AudioBufferSourceNode.prototype;
  const [start, stop] = [P.start, P.stop];
  P.start = function (when = 0, ...rest: number[]) {
    if (this.buffer && this.buffer.duration > 6) {
      const s = { start: when, loop: this.buffer.duration, looped: this.loop };
      w.__sounds.push(s);
      (this as unknown as { __s: object }).__s = s;
    }
    return start.call(this, when, ...(rest as []));
  };
  P.stop = function (when?: number) {
    const s = (this as unknown as { __s?: { stop?: number } }).__s;
    if (s) s.stop = when ?? this.context.currentTime;
    return stop.call(this, when);
  };
};

test.describe("Un mode, un accord", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(spy);
    await openApp(page);
    await openDorian(page);
  });

  test("Cm7 tenu, les 7 modes sous le manche ; changer de mode garde la tonique et ne coupe pas la musique", async ({ page }) => {
    await expect(page.getByTestId("impro-current")).toContainText("Cm7");
    await expect(page.getByTestId("pill-key").first()).toContainText("C dorien");
    await expect(page.getByTestId("impro-grid")).toHaveCount(0);
    for (const m of ["ionian", "lydian", "mixolydian", "aeolian", "dorian", "phrygian", "locrian"]) await expect(page.getByTestId(`impro-mode-one-${m}`)).toBeInViewport();
    await page.screenshot({ path: "/tmp/shots/un-mode-portrait.png" });

    await expect(page.getByTestId("impro-loop")).toHaveCount(0); // un accord tenu tourne toujours : pas de bouton Boucle
    await page.getByTestId("impro-play").first().click();
    await expect(page.getByTestId("impro-stop")).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(8000); // après le décompte, au milieu d'une mesure
    await page.getByTestId("impro-mode-one-phrygian").click(); // on hésite : seul le dernier choix compte
    await page.getByTestId("impro-mode-one-lydian").click();
    await expect(page.getByTestId("impro-modes")).toContainText("Lydien à la prochaine mesure");
    await expect(page.getByTestId("impro-current")).toContainText("Cm7"); // la mesure se finit en dorien
    await page.screenshot({ path: "/tmp/shots/mode-en-attente.png" });
    await expect(page.getByTestId("impro-current")).toContainText("C∆7", { timeout: 15_000 });
    // le nouveau son part sur une barre de mesure de l'ancien (4 temps à 80 : 3 s), qui s'éteint au même instant
    const [a, b, ...more] = await page.evaluate(() => (window as unknown as { __sounds: Sound[] }).__sounds);
    expect(more).toHaveLength(0);
    expect([a.looped, b.looped]).toEqual([true, true]); // sans Boucle dans les réglages, il tourne quand même
    const bars = (b.start - a.start) / 3;
    expect(Math.abs(bars - Math.round(bars))).toBeLessThan(0.01);
    expect(Math.abs(a.stop! - b.start)).toBeLessThan(0.03);
    await expect(page.getByTestId("pill-key").first()).toContainText("C lydien");
    await page.waitForTimeout(1500);
    await expect(page.getByTestId("impro-stop")).toBeVisible(); // la musique continue
  });

  test("une corde : la corde de Si, puis la flèche passe au Mi aigu ; deux cordes ; et de nouveau les positions", async ({ page }) => {
    await page.getByTestId("pill-impro-settings").first().click();
    await expect(page.getByTestId("impro-antic")).toHaveCount(0); // un seul accord : rien à annoncer
    await page.getByTestId("impro-strings-1").click();
    await page.keyboard.press("Escape");
    await page.mouse.click(195, 300);
    await page.waitForTimeout(700);
    const label = page.getByTestId("impro-string-arrows-label");
    await expect(label).toHaveText("Corde de B");
    await expect(page.getByTestId("rotate-hint")).toBeVisible(); // portrait : tourner le téléphone
    await page.screenshot({ path: "/tmp/shots/une-corde-portrait.png" });
    await page.getByTestId("impro-string-arrows-next").click();
    await expect(label).toHaveText("Corde de E aigu");
    await expect(page.getByTestId("impro-string-arrows-next")).toHaveCount(0);
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.getByTestId("rotate-hint")).toHaveCount(0);
    await page.getByTestId("impro-string-arrows-prev").click();
    const modes = (await page.getByTestId("impro-modes").boundingBox())!;
    expect(modes.y + modes.height).toBeLessThanOrEqual(390);
    await page.waitForTimeout(500);
    await page.screenshot({ path: "/tmp/shots/une-corde-paysage.png" });
  });

  test("sans rythmique (la nappe), le changement attend aussi la fin de la mesure", async ({ page }) => {
    await page.getByTestId("impro-tempo").first().click();
    await page.getByTestId("impro-tempo-groove-none").click();
    await page.getByTestId("impro-tempo-outside").click({ position: { x: 5, y: 5 } });
    await page.waitForTimeout(600);
    await page.getByTestId("impro-play").first().click();
    await page.waitForTimeout(8000);
    await page.getByTestId("impro-mode-one-ionian").click();
    await expect(page.getByTestId("impro-current")).toContainText("Cm7");
    await expect(page.getByTestId("impro-current")).toContainText("C∆7", { timeout: 15_000 });
    const [a, b] = await page.evaluate(() => (window as unknown as { __sounds: Sound[] }).__sounds);
    const bars = (b.start - a.start) / 3;
    expect(Math.abs(bars - Math.round(bars))).toBeLessThan(0.01);
    await page.getByTestId("impro-play").first().click(); // Pause coupe bien le nouveau son
    await expect.poll(() => page.evaluate(() => (window as unknown as { __sounds: Sound[] }).__sounds[1].stop !== undefined)).toBe(true);
  });
});

test("S’exercer, intervalles à l’horizontale : l’invitation à tourner le téléphone, qui se ferme", async ({ page }) => {
  await openApp(page);
  await page.getByTestId("tab-learn").click();
  await skipTour(page);
  await page.getByTestId("library-card-intervals-h").click();
  await skipTour(page);
  await expect(page.getByTestId("rotate-hint")).toBeVisible();
  await page.screenshot({ path: "/tmp/shots/exercer-tourner.png" });
  await page.getByTestId("rotate-hint-close").click();
  await expect(page.getByTestId("rotate-hint")).toHaveCount(0);
});

test.describe("Note de caractère et « Une idée »", () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await openDorian(page);
  });

  test("C dorien : « 6 · A » ; en lydien « ♯4 · F# » ; une idée, une autre, puis on la ferme", async ({ page }) => {
    await expect(page.getByTestId("impro-colour")).toContainText("6 · A");
    await page.getByTestId("impro-mode-one-lydian").click();
    await expect(page.getByTestId("impro-colour")).toContainText("♯4 · F#");
    await expect(page.getByTestId("impro-idea")).toHaveCount(0);
    await page.getByTestId("impro-idea-button").click();
    const text = page.getByTestId("impro-idea-text");
    const first = await text.textContent();
    await page.screenshot({ path: "/tmp/shots/idee-portrait.png" });
    await page.getByTestId("impro-idea-another").click();
    await expect(text).not.toHaveText(first!);
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.getByTestId("impro-neck")).toBeVisible(); // la page a fini de tourner
    await expect(page.getByTestId("impro-idea")).toBeVisible();
    const card = (await page.getByTestId("impro-idea").boundingBox())!;
    const modes = (await page.getByTestId("impro-modes").boundingBox())!;
    expect(card.y).toBeGreaterThanOrEqual(modes.y + modes.height);
    expect(card.y + card.height).toBeLessThanOrEqual(390);
    await page.waitForTimeout(500);
    await page.screenshot({ path: "/tmp/shots/idee-paysage.png" });
    await page.getByTestId("impro-idea-close").click();
    await expect(page.getByTestId("impro-idea")).toHaveCount(0);
  });

  test("sur une grille aussi : l’idée est au-dessus de la lecture, le manche et la grille restent visibles", async ({ page }) => {
    await page.getByTestId("pill-impro-prog").first().click();
    await page.getByTestId("impro-prog-dorian-i-iii").click();
    await expect(page.getByTestId("impro-colour")).toBeVisible();
    await page.getByTestId("impro-idea-button").click();
    await expect(page.getByTestId("impro-bar-0")).toBeInViewport();
    const card = (await page.getByTestId("impro-idea").boundingBox())!;
    const play = (await page.getByTestId("impro-play").first().boundingBox())!;
    expect(card.y + card.height).toBeLessThanOrEqual(play.y);
    await page.screenshot({ path: "/tmp/shots/idee-grille.png" });
  });
});

test("Boucle activée pendant la lecture d’une cadence : elle repart à la fin au lieu de s’arrêter", async ({ page }) => {
  await page.addInitScript(spy);
  await openApp(page);
  await page.getByTestId("tab-improviser").click();
  await skipTour(page);
  await page.getByTestId("improviser-family-cadence").click();
  await skipTour(page);
  await page.getByTestId("impro-play").first().click();
  await expect(page.getByTestId("impro-stop")).toBeVisible({ timeout: 15_000 });
  await page.getByTestId("impro-loop").click();
  const sounds = () => page.evaluate(() => (window as unknown as { __sounds: Sound[] }).__sounds);
  await expect.poll(async () => (await sounds()).length, { timeout: 60_000 }).toBe(2);
  expect((await sounds()).map((x) => x.looped)).toEqual([false, true]);
  await expect(page.getByTestId("impro-stop")).toBeVisible();
});

test("une corde choisie dans « Un mode, un accord » ne déborde pas : Autumn Leaves montre toujours la gamme entière", async ({ page }) => {
  await openApp(page);
  await openDorian(page);
  await page.getByTestId("pill-impro-settings").first().click();
  await page.getByTestId("impro-strings-1").click();
  await page.getByTestId("impro-settings-close").click();
  await expect(page.getByTestId("impro-string-arrows-label")).toBeVisible();
  await page.getByTestId("impro-back").click();
  await page.getByTestId("improviser-family-grid").click();
  await skipTour(page);
  await expect(page.getByTestId("impro-neck")).toBeVisible();
  await expect(page.getByTestId("impro-string-arrows-label")).toHaveCount(0); // les positions, toutes les cordes
  await page.getByTestId("pill-impro-settings").first().click();
  await page.getByTestId("impro-strings-2").click(); // là aussi, on peut le demander
  await page.getByTestId("impro-settings-close").click();
  await expect(page.getByTestId("impro-string-arrows-label")).toContainText("Cordes de");
  await page.getByTestId("impro-back").click();
  await page.getByTestId("improviser-family-modal").click();
  await expect(page.getByTestId("impro-string-arrows-label")).toContainText("Corde de"); // chacun garde son choix
});
