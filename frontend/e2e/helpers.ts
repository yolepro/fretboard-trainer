import { expect, type Page } from "@playwright/test";

/** Ouvre l'appli comme un nouvel utilisateur : passe la présentation et le tour guidé. */
export async function openApp(page: Page) {
  await page.goto("/");
  const onboarding = page.getByTestId("onboarding");
  const next = page.getByTestId("onboarding-next");
  await next.first().waitFor({ timeout: 30_000 });
  // Sur une machine lente (CI), le bouton peut disparaître pendant l'animation entre deux pages :
  // un clic qui n'aboutit pas n'est pas une erreur, on réessaie tant que la présentation est là.
  for (let i = 0; i < 40 && (await onboarding.count()); i++) {
    await next
      .first()
      .click({ timeout: 3_000 })
      .catch(() => undefined);
    await page.waitForTimeout(400);
  }
  await expect(onboarding).toHaveCount(0, { timeout: 10_000 });
  const skip = page.getByText("Passer le tour");
  await skip.first().waitFor({ timeout: 15_000 });
  await skip.first().click();
  await expect(skip).toHaveCount(0);
}

/** Un tour guidé peut s'ouvrir à la première visite d'un écran : on le passe. */
export async function skipTour(page: Page) {
  await page.waitForTimeout(600);
  const skip = page.getByText("Passer le tour");
  if (await skip.count()) await skip.first().click();
}

export async function openCard(page: Page, id: string) {
  await page.getByTestId(`library-card-${id}`).click();
  await skipTour(page);
  await expect(page.getByTestId("fingering-screen")).toBeVisible();
}
