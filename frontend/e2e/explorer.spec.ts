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

  test("Shell voicings en paysage : le bouton de tonalité suit le titre, à gauche, comme les autres fiches", async ({ page }) => {
    await page.getByTestId("explorer-card-shells").click();
    await page.setViewportSize({ width: 844, height: 390 });
    const title = (await page.getByTestId("shells-theory").boundingBox())!;
    const key = (await page.getByTestId("pill-key").first().boundingBox())!;
    expect(key.x - (title.x + title.width)).toBeLessThan(40);
  });
  for (const card of ["degrees", "cadences"]) {
    test(`${card} en paysage : le bouton de tonalité est à gauche, près du titre`, async ({ page }) => {
      await page.getByTestId(`explorer-card-${card}`).click();
      await page.setViewportSize({ width: 844, height: 390 });
      const key = (await page.getByTestId("pill-key").first().boundingBox())!;
      expect(key.x).toBeLessThan(844 / 2);
    });
  }
});
