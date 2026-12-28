// Explorer › Accords à 3 sons (FS-6) : les triades sur 3 cordes voisines, et un accord vu comme une recette de degrés.
import { STRING_TRIOS, TRIADS, changeDegree, nearestPlace, toneLabel, triadPlaces, type Tone } from "./chordTones";
import { CHORDS, TUNING, pcOf } from "./theory";

const KEYS = Array.from({ length: 12 }, (_, i) => i);
const NECKS = [20, 22, 24];
const triad = (id: string) => TRIADS.find((t) => t.id === id)!;
/** Les cases, du grave à l’aigu. */
const frets = (root: number, id: string, trio: number) => triadPlaces(root, triad(id), trio, 22).map((p) => p.notes.map((n) => n.fret));

describe("Accords à 3 sons : les formes", () => {
  test("C majeur sur Sol-Si-Mi : les trois renversements, en montant sur le manche", () => {
    expect(frets(0, "maj", 0)).toEqual([[5, 5, 3], [9, 8, 8], [12, 13, 12], [17, 17, 15], [21, 20, 20]]);
    expect(triadPlaces(0, triad("maj"), 0, 22).map((p) => p.bass)).toEqual([1, 3, 5, 1, 3]);
  });

  test("C majeur sur Ré-Sol-Si : le petit barré en case 5 a la quinte en bas", () => {
    const p = triadPlaces(0, triad("maj"), 1, 22).find((x) => x.notes.every((n) => n.fret === 5))!;
    expect(p.notes.map((n) => toneLabel(n.tone, triad("maj")))).toEqual(["5", "1", "3"]);
  });

  test("les recettes sont celles des accords de l’appli : majeur 1 3 5, mineur 1 ♭3 5, diminué 1 ♭3 ♭5, augmenté 1 3 ♯5", () => {
    expect(TRIADS.map((t) => ([1, 3, 5] as Tone[]).map((d) => toneLabel(d, t)).join(" "))).toEqual(["1 3 5", "1 ♭3 5", "1 ♭3 ♭5", "1 3 ♯5"]);
    for (const t of TRIADS) expect(CHORDS.find((c) => c.id === t.id)!.intervals.map((i) => i.semi)).toEqual([t.semis[1], t.semis[3], t.semis[5]]);
  });

  test("4 types × 12 tonalités × 4 groupes de cordes : les 3 renversements, les bonnes notes, sans corde à vide, 5 cases au plus", () => {
    for (const n of NECKS)
      for (const root of KEYS)
        for (let trio = 0; trio < STRING_TRIOS.length; trio++)
          for (const t of TRIADS) {
            const places = triadPlaces(root, t, trio, n);
            expect(new Set(places.map((p) => p.bass)).size).toBe(3);
            for (const p of places) {
              expect(p.notes.map((x) => x.string)).toEqual(STRING_TRIOS[trio]);
              p.notes.forEach((x, i) => {
                expect(x.midi).toBe(TUNING[x.string] + x.fret);
                expect(pcOf(x.midi - root)).toBe(t.semis[x.tone as 1 | 3 | 5]);
                expect(x.fret).toBeGreaterThanOrEqual(1);
                expect(x.fret).toBeLessThanOrEqual(n);
                if (i) expect(x.midi).toBeGreaterThan(p.notes[i - 1].midi);
              });
              expect(p.notes[2].midi - p.notes[0].midi).toBeLessThan(12); // accord serré
              const f = p.notes.map((x) => x.fret);
              expect(Math.max(...f) - Math.min(...f) + 1).toBeLessThanOrEqual(5);
            }
          }
  });
});

describe("Accords à 3 sons : toucher un degré", () => {
  test("majeur : la tierce donne mineur, la quinte donne augmenté ; mineur : la quinte donne diminué", () => {
    const to = (id: string, d: Tone) => changeDegree(TRIADS, triad(id), d)?.id ?? null;
    expect([to("maj", 3), to("min", 3), to("maj", 5), to("aug", 5), to("min", 5), to("dim", 5)]).toEqual(["min", "maj", "aug", "maj", "dim", "min"]);
  });

  test("le 1 ne bouge pas ; la tierce d’un diminué ou d’un augmenté attend que la quinte soit remise", () => {
    for (const t of TRIADS) expect(changeDegree(TRIADS, t, 1)).toBeNull();
    expect(changeDegree(TRIADS, triad("dim"), 3)).toBeNull();
    expect(changeDegree(TRIADS, triad("aug"), 3)).toBeNull();
  });

  test("partout sur le manche, une seule note bouge, d’une seule case, sur la même corde", () => {
    for (const n of NECKS)
      for (const root of KEYS)
        for (let trio = 0; trio < 4; trio++)
          for (const t of TRIADS)
            for (const d of [3, 5] as Tone[]) {
              const next = changeDegree(TRIADS, t, d);
              if (!next) continue;
              const [a, b] = [triadPlaces(root, t, trio, n), triadPlaces(root, next, trio, n)];
              expect(b.length).toBe(a.length); // la même place existe pour chaque type
              a.forEach((p, i) => {
                const moved = p.notes.filter((x, k) => x.fret !== b[i].notes[k].fret);
                expect(moved.map((x) => x.tone)).toEqual([d]);
                const k = p.notes.indexOf(moved[0]);
                expect(Math.abs(b[i].notes[k].fret - moved[0].fret)).toBe(1);
              });
            }
  });
});

test("la zone de la main est la même pour les quatre types : le manche ne glisse pas quand on touche un degré", () => {
  for (const root of KEYS)
    for (let trio = 0; trio < 4; trio++) {
      const zones = TRIADS.map((t) => triadPlaces(root, t, trio, 22).map((p) => p.zone));
      zones.forEach((z) => expect(z).toEqual(zones[0]));
      TRIADS.forEach((t, k) => triadPlaces(root, t, trio, 22).forEach((p, i) => p.notes.forEach((n) => expect(n.fret >= zones[k][i].min && n.fret <= zones[k][i].max).toBe(true))));
    }
});

test("changer de tonalité garde le renversement, au plus près de la main", () => {
  const from = triadPlaces(0, triad("maj"), 0, 22)[1]; // C, tierce en bas, case 8
  const list = triadPlaces(2, triad("maj"), 0, 22);
  const at = nearestPlace(list, from);
  expect(list[at].bass).toBe(3);
  expect(list[at].notes.map((n) => n.fret)).toEqual([11, 10, 10]);
});
