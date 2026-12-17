// Défis : le hub (jeux, résultats), un jeu au micro (Trouve la note) et un quiz (Reconnais l'accord).
// Le micro du navigateur de test est factice et n'envoie que du silence (e2e/silence.wav) : aucune note n'est
// entendue, les questions se passent avec « Passer ».
import { expect, test, type Page } from "@playwright/test";

import { openApp, skipTour } from "./helpers";

test.use({
  permissions: ["microphone"],
  launchOptions: {
    args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--use-file-for-fake-audio-capture=e2e/silence.wav" /* chemin relatif à frontend/, d'où se lancent les tests */],
  },
});

async function openGame(page: Page, id: string, count: number) {
  await page.getByTestId(`ear-game-${id}-head`).click();
  await page.getByTestId(`count-${count}`).click();
  await page.getByTestId(`ear-start-${id}`).click();
}

test.describe("Défis", () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await page.getByTestId("tab-defis").click();
    await skipTour(page);
    await expect(page.getByTestId("ear-library")).toBeVisible();
  });

  test("l'icône des résultats ouvre « Mes résultats », la flèche ramène aux jeux", async ({ page }) => {
    await page.getByTestId("ear-tab-results").click();
    await expect(page.getByText("Mes résultats").first()).toBeVisible();
    await expect(page.getByTestId("ear-library")).toHaveCount(0);
    await page.getByTestId("ear-results-back").click();
    await expect(page.getByTestId("ear-library")).toBeVisible();
  });

  test("Trouve la note, 5 notes passées : 0/5, puis Rejouer relance une partie", async ({ page }) => {
    await openGame(page, "board", 5);
    await expect(page.getByTestId("challenge-view")).toBeVisible();
    for (let i = 1; i <= 5; i++) {
      await expect(page.getByTestId("challenge-progress")).toContainText(`${i}`);
      await page.getByTestId("skip-button").click();
    }
    await expect(page.getByTestId("challenge-result")).toBeVisible();
    await expect(page.getByTestId("result-score")).toHaveText("0/5");
    await expect(page.getByTestId("new-record-badge")).toHaveCount(0);
    await page.getByTestId("result-replay-button").click();
    await expect(page.getByTestId("challenge-view")).toBeVisible();
    await page.getByTestId("challenge-stop-button").click();
    await expect(page.getByTestId("ear-library")).toBeVisible();
  });

  test("Trouve la note : le bilan ramène aux jeux par sa flèche", async ({ page }) => {
    await openGame(page, "board", 5);
    for (let i = 0; i < 5; i++) await page.getByTestId("skip-button").click();
    await expect(page.getByTestId("challenge-result")).toBeVisible();
    await page.getByTestId("ear-results-back").click();
    await expect(page.getByTestId("ear-library")).toBeVisible();
  });

  test("Reconnais l'accord, 5 accords : on répond à chacun, puis le bilan", async ({ page }) => {
    await openGame(page, "chords", 5);
    await expect(page.getByTestId("chord-quiz-running")).toBeVisible();
    // Toujours « Majeur » : juste, l'accord suivant vient seul ; faux, la bonne réponse s'affiche et « Suivant » enchaîne.
    const question = page.getByText("Quel accord entends-tu ?");
    const next = page.getByTestId("chord-next");
    const result = page.getByTestId("result-score");
    for (let i = 0; i < 5; i++) {
      await expect(question).toBeVisible();
      await page.getByTestId("chord-choice-maj").click();
      await expect(question).toHaveCount(0);
      await expect(next.or(question).or(result).first()).toBeVisible();
      if (await next.count()) await next.click();
    }
    await expect(page.getByTestId("result-score")).toBeVisible();
    await page.getByTestId("ear-results-back").click();
    await expect(page.getByTestId("ear-library")).toBeVisible();
  });
});
