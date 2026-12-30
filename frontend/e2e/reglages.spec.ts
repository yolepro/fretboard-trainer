// Réglages › Aide : les deux boutons répondent au premier appui, et l’appli ne grossit pas à chaque fois.
import { expect, test, type Page } from "@playwright/test";

import { openApp } from "./helpers";

const openSettings = async (page: Page) => {
  await page.getByTestId("tab-home").click();
  await page.getByTestId("home-settings").click();
};
/** Un seul jeu d’onglets : un second, empilé, garde tous ses écrans en mémoire. */
const oneApp = async (page: Page) => {
  await expect(page.getByTestId("tab-bar")).toHaveCount(1);
  await expect(page.getByTestId("home-screen")).toHaveCount(1);
};

test("Revoir le tour guidé : la bulle 1 s’ouvre au premier appui, cinq fois de suite, sans empiler l’appli", async ({ page }) => {
  await openApp(page);
  for (let i = 0; i < 5; i++) {
    await openSettings(page);
    await page.getByTestId("help-tour").click();
    await expect(page.getByText("Tour guidé · 1 / 7")).toBeVisible({ timeout: 6000 });
    await expect(page.getByTestId("tour")).toHaveCount(1);
    await oneApp(page);
    await page.getByTestId("tour-skip").click();
    await expect(page.getByTestId("tour")).toHaveCount(0);
  }
});

test("Revoir l’accueil : Réglages se ferme et les écrans de bienvenue s’ouvrent au premier appui, trois fois de suite", async ({ page }) => {
  await openApp(page);
  for (let i = 0; i < 3; i++) {
    await openSettings(page);
    await page.getByTestId("help-onboarding").click();
    await expect(page.getByTestId("onboarding")).toBeVisible({ timeout: 6000 });
    // iPhone : une fenêtre ne s’ouvre que sur l’écran affiché ; Réglages doit donc être fermé.
    await expect(page.getByTestId("help-onboarding")).toHaveCount(0);
    await oneApp(page);
    await page.getByTestId("onboarding-skip").click();
    await page.getByTestId("onboarding-later").click();
    await expect(page.getByTestId("onboarding")).toHaveCount(0);
  }
});
