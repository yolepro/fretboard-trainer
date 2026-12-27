import { expect, test, type Page } from "@playwright/test";

import { openApp, skipTour } from "./helpers";

// FS-105 : dans les listes, l'ambre ne désigne qu'une carte, celle qu'on vient de quitter — la même couleur partout.
const look = (page: Page, id: string) =>
  page.getByTestId(id).evaluate((el) => {
    const s = getComputedStyle(el);
    return { fond: s.backgroundColor, bord: s.borderTopColor };
  });
const tab = async (page: Page, id: string) => {
  await page.getByTestId(id).click();
  await skipTour(page);
};

test.beforeEach(async ({ page }) => {
  await openApp(page);
  await skipTour(page);
});

test("Explorer : « Les arpèges » a la couleur des autres cartes, et l’ambre une fois quittée", async ({ page }) => {
  await tab(page, "tab-explore");
  const plain = await look(page, "explorer-card-scales");
  expect(await look(page, "explorer-card-chords")).toEqual(plain);
  await page.getByTestId("explorer-card-chords").click();
  await skipTour(page);
  await page.getByTestId("explorer-back").click();
  const current = await look(page, "explorer-card-chords");
  expect(current.fond).not.toBe(plain.fond);
  expect(current.bord).not.toBe(plain.bord);
  expect(await look(page, "explorer-card-scales")).toEqual(plain);
});

test("Explorer, S’exercer, Improviser, Défis : la carte quittée prend la même couleur", async ({ page }) => {
  await tab(page, "tab-explore");
  await page.getByTestId("explorer-card-strings").click();
  await skipTour(page);
  await page.getByTestId("explorer-back").click();
  const current = await look(page, "explorer-card-strings");

  await tab(page, "tab-learn");
  await page.getByTestId("library-card-scale-intervals").click();
  await skipTour(page);
  await page.getByTestId("back-to-library").click();
  expect(await look(page, "library-card-scale-intervals")).toEqual(current);

  await tab(page, "tab-improviser");
  const plain = await look(page, "improviser-family-tonal");
  await page.getByTestId("improviser-family-modal").click();
  await skipTour(page);
  await page.getByTestId("impro-back").click();
  expect(await look(page, "improviser-family-modal")).toEqual(current);
  expect(await look(page, "improviser-family-tonal")).toEqual(plain);

  // Défis : les réglages s'ouvrent dans la carte, qui prend la couleur dès qu'on la touche.
  await tab(page, "tab-defis");
  await page.getByTestId("defi-find-scale").click();
  expect(await look(page, "defi-find-scale")).toEqual(current);
});
