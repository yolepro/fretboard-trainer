// Accueil : les nombres affichés sont comptés dans l'appli, pas écrits à la main.
import { EXPLORER_ITEMS } from "@/src/library/explorer";
import { PRESETS } from "@/src/library/exercises";
import { tr } from "@/src/i18n";
import { appCounts, countTexts, versionsOf } from "@/src/library/counts";

const preset = (id: string) => PRESETS.find((p) => p.id === id)!;

test("Triade en octaves : 3 triades × 3 départs ; Enchaînement d’arpèges : 5 accords × 4 départs ; Enclosures : 3 gammes", () => {
  expect(versionsOf(preset("arp-2"))).toBe(9);
  expect(versionsOf(preset("arp-h"))).toBe(20);
  expect(versionsOf(preset("enclosures"))).toBe(3);
});

test("chaque exercice compte au moins une version ; le total est donné pour les 12 tonalités", () => {
  const c = appCounts();
  for (const p of PRESETS) expect([p.id, versionsOf(p) >= 1]).toEqual([p.id, true]);
  expect(c.exercises).toBe(PRESETS.length);
  expect(c.explore).toBe(EXPLORER_ITEMS.length);
  expect(c.versions % 12).toBe(0);
  expect(c.versions).toBe(12 * PRESETS.reduce((n, p) => n + versionsOf(p), 0));
  expect(c.games).toBeGreaterThanOrEqual(5); // ceux « En travaux » ne comptent pas
});

test("les textes de l’Accueil : plus aucun {trou}, et « 2 700 » en français", () => {
  const c = countTexts();
  expect(c.steps).toBe(25);
  expect(String(c.versions)).toMatch(/^\d\u202f\d{3}$/);
  expect(tr("Vérifie ce que tu sais. {games} défis au chrono, avec les yeux puis à l’oreille. Tes points faibles te disent quoi travailler.", c)).not.toMatch(/[{}]/);
});
