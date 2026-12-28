// Improviser, rythmique Jazz : la guitare d'accompagnement (FS-101) — ses accords et ses rythmes.
import { COMPINGS, compingHits, compVoicings, type CompingId } from "@/src/audio/comping";
import { improChords } from "@/src/music/impro";
import { improFamilyGroups, improProgById, barsOf } from "@/src/music/improProgs";
import { pcOf } from "@/src/music/theory";

const KEYS = [...Array(12).keys()];
const ALL = (["cadence", "tonal", "modal", "grid"] as const).flatMap((f) => improFamilyGroups(f).flatMap((g) => g.items));
const IDS = COMPINGS.map((c) => c.id);
const at = (id: CompingId, beats: number[]) => compingHits(id, beats).map((hits) => hits.map((h) => Math.round(h[0] * 100) / 100));

describe("Les accords de la guitare", () => {
  test("II V I en C : la tierce et la septième au milieu, une couleur au-dessus (la 9 de Dm7, la 13 ou la 9 de G7…)", () => {
    const chords = improChords(improProgById("251"), 0);
    compVoicings(chords, 15).forEach((v, i) => {
      const pcs = v.map((x) => pcOf(x));
      expect(pcs.slice(0, 2).sort()).toEqual([chords[i].third, chords[i].seventh].sort());
      expect(pcs).not.toContain(chords[i].root); // la fondamentale est à la basse
    });
  });

  test("toutes les progressions × 12 tonalités : trois notes jouables (4 cases d’écart), dans la gamme de l’accord, sans saut dans l’aigu", () => {
    for (const p of ALL)
      for (const key of KEYS) {
        const chords = improChords(p, key);
        const vs = compVoicings(chords, 15);
        expect(vs).toHaveLength(chords.length);
        vs.forEach((v, i) => {
          const c = chords[i];
          const frets = [v[0] - 50, v[1] - 55, v[2] - 59]; // cordes de Ré, Sol et Si
          expect([p.id, key, i, v.length, Math.max(...frets) - Math.min(...frets) <= 4]).toEqual([p.id, key, i, 3, true]);
          expect(Math.min(...frets)).toBeGreaterThanOrEqual(0);
          expect(v[2]).toBeGreaterThan(v[1]);
          expect(new Set(v.map(pcOf)).size).toBe(3);
          const top = pcOf(v[2]);
          expect([c.root, c.fifth, ...c.scale.pcs]).toContain(top);
          expect(pcOf(top - c.root)).not.toBe(1); // jamais la ♭9 frottée sur la fondamentale
        });
      }
  });
});

describe("Les rythmes de la guitare", () => {
  test("Charleston : le 1 et le « et » du 2 ; Quatre temps : chaque temps ; Tenue : le 1, tenu", () => {
    expect(at("charleston", [4, 4])).toEqual([[0, 1.67], [0, 1.67]]);
    expect(at("four", [4])).toEqual([[0, 1, 2, 3]]);
    expect(compingHits("held", [8])).toEqual([[[0, 3.6], [4, 3.6]]]);
  });

  test("Syncopé : quatre mesures différentes, et l’accord suivant anticipé sur le « et » du 4", () => {
    const bars = at("syncopated", [4, 4, 4, 4, 4]);
    expect(new Set(bars.slice(0, 4).map(String)).size).toBe(4);
    expect(bars[4][0]).toBeCloseTo(-0.33, 1); // joué juste avant sa mesure…
    expect(bars[4]).not.toContain(0); // … et pas rejoué sur le 1
  });

  test("tous les rythmes × toutes les progressions : chaque accord est joué, à temps, sans que deux attaques se chevauchent", () => {
    for (const id of IDS)
      for (const p of ALL)
        for (const bars of [1, 2, 4]) {
          const beats = barsOf(p).map((l) => l * bars * 4);
          const per = compingHits(id, beats);
          let start = 0;
          let end = -1;
          per.forEach((hits, i) => {
            expect(hits.length).toBeGreaterThan(0);
            expect(hits[0][0]).toBeLessThanOrEqual(1.01); // entendu au plus tard sur le 2e temps
            hits.forEach(([a, len]) => {
              expect(a).toBeGreaterThanOrEqual(i === 0 ? 0 : -0.34);
              expect(len).toBeGreaterThan(0);
              expect(start + a).toBeGreaterThanOrEqual(end - 1e-6);
              end = start + a + len;
              expect(end).toBeLessThanOrEqual(start + beats[i] + 1e-6);
            });
            start += beats[i];
          });
        }
  });
});
