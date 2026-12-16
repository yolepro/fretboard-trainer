import { expect, type Page } from "@playwright/test";

/** Ouvre l'appli comme un nouvel utilisateur : passe la présentation et le tour guidé. */
export async function openApp(page: Page) {
  await page.goto("/");
  const next = page.getByTestId("onboarding-next");
  await next.first().waitFor({ timeout: 20_000 });
  while (await page.getByTestId("onboarding").count()) {
    await next.first().click();
    await page.waitForTimeout(250);
  }
  const skip = page.getByText("Passer le tour");
  await skip.first().waitFor({ timeout: 10_000 });
  await skip.first().click();
  await expect(skip).toHaveCount(0);
}

/** Un tour guidé peut s'ouvrir à la première visite d'un écran : on le passe. */
export async function skipTour(page: Page) {
  await page.waitForTimeout(600);
  const skip = page.getByText("Passer le tour");
  if (await skip.count()) await skip.first().click();
}
