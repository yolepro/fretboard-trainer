// L'onglet Improviser (FS-87) : 4 familles, chacune avec ses progressions ; Réglages passe sur l'Accueil.
import { expect, test } from "@playwright/test";

import { openApp, skipTour } from "./helpers";

test.describe("Improviser", () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page);
  });

  test("l’onglet montre les 4 familles, et Sur une cadence propose la cadence parfaite et la rompue", async ({ page }) => {
    await page.getByTestId("tab-improviser").click();
    await skipTour(page);
    for (const f of ["cadence", "tonal", "modal", "grid"]) await expect(page.getByTestId(`improviser-family-${f}`)).toBeVisible();

    await page.getByTestId("improviser-family-cadence").click();
    await skipTour(page);
    await page.getByTestId("pill-impro-prog").first().click();
    await expect(page.getByTestId("impro-prog-perfect")).toBeVisible();
    await expect(page.getByTestId("impro-prog-deceptive")).toBeVisible();
    await expect(page.getByTestId("impro-prog-pop4")).toHaveCount(0); // une progression tonale : pas ici
    await page.getByTestId("impro-prog-perfect").click();
    await expect(page.getByTestId("impro-step-1")).toBeVisible(); // V7 – I : deux accords
    await expect(page.getByTestId("impro-step-2")).toHaveCount(0);
    // Réglages : le bouton rond à curseurs des gammes, sans libellé ; les pastilles tiennent sans défiler
    await expect(page.getByTestId("pill-impro-settings").first()).toHaveText("");
    const row = page.getByTestId("impro-pills");
    expect(await row.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  });

  test("S’exercer n’a plus la carte Impro", async ({ page }) => {
    await page.getByTestId("tab-learn").click();
    await skipTour(page);
    await expect(page.getByTestId("library-card-guides")).toBeVisible();
    await expect(page.getByTestId("library-card-impro")).toHaveCount(0);
  });

  test("Réglages s’ouvre par la roue dentée de l’Accueil, et le retour ramène à l’Accueil", async ({ page }) => {
    await expect(page.getByTestId("tab-settings")).toHaveCount(0);
    await page.getByTestId("tab-home").click();
    await page.getByTestId("home-settings").click();
    await expect(page.getByTestId("settings-screen")).toBeVisible();
    await page.getByTestId("settings-back").click();
    await expect(page.getByTestId("home-screen")).toBeVisible();
  });

  test("en paysage, la roue dentée reste à gauche du menu hamburger, sans le chevaucher", async ({ page }) => {
    await page.getByTestId("tab-home").click(); // le tour passé laisse l'appli sur S'exercer
    await expect(page.getByTestId("home-screen")).toBeVisible();
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.getByTestId("tab-menu")).toBeVisible();
    const gear = (await page.getByTestId("home-settings").boundingBox())!;
    const menu = (await page.getByTestId("tab-bar-landscape").boundingBox())!;
    expect(gear.x + gear.width).toBeLessThanOrEqual(menu.x);
    await page.getByTestId("home-settings").click();
    await expect(page.getByTestId("settings-screen")).toBeVisible();
  });
});
