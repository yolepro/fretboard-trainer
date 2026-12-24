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

test.describe("Un mode, un accord", () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await openDorian(page);
  });

  test("Cm7 tenu, les 7 modes sous le manche ; changer de mode garde la tonique et ne coupe pas la musique", async ({ page }) => {
    await expect(page.getByTestId("impro-current")).toContainText("Cm7");
    await expect(page.getByTestId("pill-key").first()).toContainText("C dorien");
    await expect(page.getByTestId("impro-grid")).toHaveCount(0);
    for (const m of ["ionian", "lydian", "mixolydian", "aeolian", "dorian", "phrygian", "locrian"]) await expect(page.getByTestId(`impro-mode-one-${m}`)).toBeInViewport();
    await page.screenshot({ path: "/tmp/shots/un-mode-portrait.png" });

    await page.getByTestId("impro-play").first().click();
    await expect(page.getByTestId("impro-stop")).toBeVisible({ timeout: 15_000 });
    await page.getByTestId("impro-mode-one-lydian").click();
    await expect(page.getByTestId("impro-current")).toContainText("C∆7");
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
    await page.screenshot({ path: "/tmp/shots/une-corde-portrait.png" });
    await page.getByTestId("impro-string-arrows-next").click();
    await expect(label).toHaveText("Corde de E aigu");
    await expect(page.getByTestId("impro-string-arrows-next")).toHaveCount(0);
    await page.setViewportSize({ width: 844, height: 390 });
    await page.getByTestId("impro-string-arrows-prev").click();
    const modes = (await page.getByTestId("impro-modes").boundingBox())!;
    expect(modes.y + modes.height).toBeLessThanOrEqual(390);
    await page.waitForTimeout(500);
    await page.screenshot({ path: "/tmp/shots/une-corde-paysage.png" });
  });
});
