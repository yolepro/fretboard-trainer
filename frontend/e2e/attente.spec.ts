// La guitare qui fait patienter : elle est là pendant un long changement, puis s'en va.
import { expect, test } from "@playwright/test";

import { openApp, skipTour } from "./helpers";

test("Gamme en zigzag : ouvrir la carte, puis changer de tonalité montre la guitare, puis le nouveau manche", async ({ page }) => {
  await openApp(page);
  await page.getByTestId("tab-learn").click();
  await skipTour(page);
  const guitar = page.getByTestId("busy");
  await page.getByTestId("library-card-zigzag").click();
  await expect(guitar).toBeVisible();
  const shown = Date.now();
  await expect(guitar).toHaveCount(0);
  expect(Date.now() - shown).toBeGreaterThan(600); // une seconde, moins le temps de la voir arriver
  await skipTour(page);
  await page.getByTestId("pill-scale").first().click();
  await expect(page.getByTestId("key-wheel")).toBeVisible();
  await page.evaluate(() => {
    const w = window as unknown as { seen: boolean };
    w.seen = false;
    new MutationObserver(() => (w.seen = w.seen || !!document.querySelector('[data-testid="busy"]'))).observe(document.body, { childList: true, subtree: true });
  });
  const wheel = (await page.getByTestId("key-wheel").boundingBox())!;
  await page.getByTestId("key-wheel").click({ position: { x: wheel.width * 0.9, y: wheel.height / 2 } }); // A
  await expect(page.getByTestId("pill-scale").first()).toContainText("A · Majeure");
  await expect(page.getByTestId("busy")).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { seen: boolean }).seen)).toBe(true);
});
