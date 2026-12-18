// Improviser › Grilles : les grilles de blues qui changent d'accord à la demi-mesure (FS-86, FS-87).
import { expect, test, type Page } from "@playwright/test";

import { openApp, skipTour } from "./helpers";

async function openImpro(page: Page) {
  await page.getByTestId("tab-improviser").click();
  await skipTour(page);
  await page.getByTestId("improviser-family-grid").click();
  await skipTour(page);
  await expect(page.getByTestId("impro-step-0")).toBeVisible();
}

async function pickProg(page: Page, id: string) {
  await page.getByTestId("pill-impro-prog").first().click();
  await page.getByTestId(`impro-prog-${id}`).click();
}

const width = async (page: Page, i: number) => (await page.getByTestId(`impro-step-${i}`).first().boundingBox())!.width;

test.describe("Impro : blues à la demi-mesure", () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await openImpro(page);
  });

  test("Blues jazz : 15 accords sur 12 mesures, Vm7 et I7 se partagent la 4e mesure", async ({ page }) => {
    await pickProg(page, "bluesjazz");
    await expect(page.getByTestId("impro-step-14")).toBeVisible();
    await expect(page.getByTestId("impro-step-15")).toHaveCount(0);
    const bar = await width(page, 0); // I7, une mesure
    const half = await width(page, 3); // Vm7, une demi-mesure
    expect(half).toBeGreaterThan(bar * 0.4);
    expect(half).toBeLessThan(bar * 0.6);
  });

  test("Blues 12 mesures : le turnaround (I7 IV7 | I7 V7) en demi-mesures", async ({ page }) => {
    await pickProg(page, "blues");
    await expect(page.getByTestId("impro-step-13")).toBeVisible();
    const bar = await width(page, 0);
    expect(await width(page, 13)).toBeLessThan(bar * 0.6);
    expect(await width(page, 9)).toBeGreaterThan(bar * 0.9);
  });
});
