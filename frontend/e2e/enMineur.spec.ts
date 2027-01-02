// Improviser › « En mineur » : une couleur mineure pour plusieurs accords (1.185).
import { expect, test } from "@playwright/test";

import { openApp, skipTour } from "./helpers";

test("Autumn Leaves en mineur : le même mineur sur Aø et D7, la tierce à part, et la page Théorie", async ({ page }) => {
  await openApp(page);
  await page.getByTestId("tab-improviser").click();
  await skipTour(page);
  await page.getByTestId("improviser-family-grid").click();
  await skipTour(page);
  await page.getByTestId("pill-impro-prog").first().click();
  await page.getByTestId("impro-prog-autumn").click();
  await page.getByTestId("pill-impro-settings").click();
  await expect(page.getByTestId("impro-targets")).toBeVisible();
  await page.getByTestId("impro-scale-minor").click();
  await expect(page.getByTestId("impro-targets")).toHaveCount(0); // ses cibles sont celles du mineur
  await expect(page.getByTestId("impro-minor-help")).toBeVisible();
  await page.screenshot({ path: "e2e/test-results/mineur-reglages.png" });

  await page.getByTestId("impro-minor-theory").click();
  await expect(page.getByText("Improviser en mineur").first()).toBeVisible();
  await page.waitForTimeout(600);
  await page.screenshot({ path: "e2e/test-results/mineur-theorie.png" });
  await page.getByTestId("theory-close").click();
  await page.getByTestId("impro-settings-close").click();

  const name = page.getByTestId("impro-scale-name");
  await page.getByTestId("impro-step-4").click(); // iiø
  const half = await name.innerText();
  expect(half).toMatch(/pense/);
  await page.screenshot({ path: "e2e/test-results/mineur-iio.png" });
  await page.getByTestId("impro-step-5").click(); // V7
  expect(await name.innerText()).toBe(half);
  await expect(page.getByTestId("impro-third")).toHaveText(/F[#♯]/); // la tierce de D7, pas G♭
  await page.screenshot({ path: "e2e/test-results/mineur-v7.png" });
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.getByTestId("impro-strip")).toBeVisible();
  await page.waitForTimeout(500);
  // La ligne de l'accord tient en entier à côté des commandes : la tierce n'est pas coupée.
  expect(await page.getByTestId("impro-current").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.screenshot({ path: "e2e/test-results/mineur-paysage.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByTestId("impro-step-6").click(); // i
  expect(await name.innerText()).not.toBe(half);
});
