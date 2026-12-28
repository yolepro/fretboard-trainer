// La barre de lecture (métronome, tempo, Jouer) reste entière au-dessus du menu, sur chaque carte, en portrait.
import { expect, test, type Page } from "@playwright/test";

import { openApp, skipTour } from "./helpers";

// Le navigateur n'a ni encoche ni barre du bas : on retire leur hauteur à la fenêtre (le menu y fait 64 au lieu de 49).
const PHONES = [
  { name: "iPhone 13", width: 390, height: 844 - 47 - 34 + 15, whole: true },
  { name: "iPhone SE", width: 375, height: 667 - 20 + 15, whole: false },
];

// Les autres onglets restent montés derrière, après l’onglet ouvert : le premier trouvé est celui qu’on voit.
const onScreen = (page: Page, id: string | RegExp) => page.getByTestId(id).filter({ visible: true }).first();

for (const phone of PHONES)
  for (const tab of [
    { tab: "tab-learn", cards: /^library-card-/ },
    { tab: "tab-explore", cards: /^explorer-card-/ },
  ])
    test(`${phone.name}, ${tab.tab} : aucune carte ne fait passer la barre de lecture sous le menu`, async ({ page }) => {
      test.setTimeout(240_000);
      await page.setViewportSize({ width: phone.width, height: phone.height });
      await openApp(page);
      await page.getByTestId(tab.tab).click();
      await skipTour(page);
      const ids = await page.getByTestId(tab.cards).evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")!));
      expect(ids.length).toBeGreaterThan(5);
      const wrong: string[] = [];
      let bars = 0;
      for (const id of ids) {
        const card = page.getByTestId(id);
        if (!(await card.isVisible())) await page.getByTestId(tab.tab).click();
        if (await card.isDisabled()) continue;
        await card.click();
        await skipTour(page);
        const menu = (await onScreen(page, "tab-bar").boundingBox())!.y;
        const play = onScreen(page, /(^|-)(play|playback-bar)$/);
        if (!(await play.count())) {
          if (!(await card.isVisible())) await page.getByTestId(tab.tab).click();
          continue;
        }
        bars++;
        const bar = (await play.boundingBox())!;
        if (bar.y + bar.height > menu) wrong.push(`${id} : ${Math.round(bar.y + bar.height - menu)} points sous le menu`);
        // Sur un téléphone courant, la partition tient en entier entre le manche et la barre.
        const score = onScreen(page, "fingering-score");
        if (phone.whole && (await score.count())) {
          const s = (await score.boundingBox())!;
          const top = (await onScreen(page, "playback-bar").boundingBox())!.y;
          if (s.y + s.height > top) wrong.push(`${id} : partition coupée de ${Math.round(s.y + s.height - top)} points`);
        }
        await page.getByTestId(tab.tab).click();
        await expect(card).toBeVisible();
      }
      expect(bars).toBeGreaterThan(5);
      expect(wrong).toEqual([]);
    });
