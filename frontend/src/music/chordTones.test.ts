// Explorer › Accords à 3 sons (FS-6) : les triades sur 3 cordes voisines, et un accord vu comme une recette de degrés.
import { SEVENTHS, TRIAD_SETS, TRIADS, SEVENTH_SETS, changeDegree, changedTones, chordPlaces, nearestPlace, toneLabel, type Tone, type ToneChord } from "./chordTones";
import { CHORDS, TUNING, pcOf } from "./theory";

const KEYS = Array.from({ length: 12 }, (_, i) => i);
const NECKS = [20, 22, 24];
const triadPlaces = (root: number, c: ToneChord, set: number, n: number) => chordPlaces(root, c, TRIADS, TRIAD_SETS[set], n);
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
        for (let trio = 0; trio < TRIAD_SETS.length; trio++)
          for (const t of TRIADS) {
            const places = triadPlaces(root, t, trio, n);
            expect(new Set(places.map((p) => p.bass)).size).toBe(3);
            for (const p of places) {
              expect(p.notes.map((x) => x.string)).toEqual(TRIAD_SETS[trio].strings);
              p.notes.forEach((x, i) => {
                expect(x.midi).toBe(TUNING[x.string] + x.fret);
                expect(pcOf(x.midi - root)).toBe(t.semis[x.tone]);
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

// ---------------------------------------------------------------------------------------------------------------
// Explorer › Accords à 4 sons (FS-7)
// ---------------------------------------------------------------------------------------------------------------
const seventh = (id: string) => SEVENTHS.find((c) => c.id === id)!;
const drop = (id: string) => SEVENTH_SETS.findIndex((s) => s.id === id);
const shapes = (root: number, id: string, set: string) =>
  chordPlaces(root, seventh(id), SEVENTHS, SEVENTH_SETS[drop(set)], 22).map((p) => `${p.notes.map((n) => n.fret).join(" ")} : ${p.notes.map((n) => n.tone).join(" ")}`);

describe("Accords à 4 sons : les formes", () => {
  test("C∆7 en Drop 2 sur Ré-Sol-Si-Mi : les quatre renversements connus", () => {
    expect(shapes(0, "maj7", "2-0").slice(0, 5)).toEqual(["2 4 1 3 : 3 7 1 5", "5 5 5 7 : 5 1 3 7", "9 9 8 8 : 7 3 5 1", "10 12 12 12 : 1 5 7 3", "14 16 13 15 : 3 7 1 5"]);
  });

  test("Drop 3, la forme du jazz : Gm7 en case 3, basse sur le Mi grave, la corde de La étouffée", () => {
    expect(shapes(7, "m7", "3-1")).toContain("3 3 3 3 : 1 7 3 5");
    expect(SEVENTH_SETS[drop("3-1")].strings).toEqual([5, 3, 2, 1]);
  });

  test("les recettes : ∆7, 7, m7, m∆7, ø, °7", () => {
    expect(SEVENTHS.map((c) => ([1, 3, 5, 7] as Tone[]).map((d) => toneLabel(d, c)).join(" "))).toEqual(["1 3 5 7", "1 3 5 ♭7", "1 ♭3 5 ♭7", "1 ♭3 5 7", "1 ♭3 ♭5 ♭7", "1 ♭3 ♭5 ♭♭7"]);
    for (const c of SEVENTHS) {
      const known = CHORDS.find((x) => x.id === c.id);
      if (known) expect(known.intervals.map((i) => i.semi)).toEqual([c.semis[1], c.semis[3], c.semis[5], c.semis[7]]);
    }
  });

  test("6 types × 12 tonalités × Drop 2 et Drop 3 : les 4 renversements, les bonnes notes, 5 cases au plus", () => {
    for (const n of NECKS)
      for (const root of KEYS)
        for (const set of SEVENTH_SETS)
          for (const c of SEVENTHS) {
            const places = chordPlaces(root, c, SEVENTHS, set, n);
            if (new Set(places.map((p) => p.bass)).size !== 4) throw new Error(`${c.id} ${root} ${set.id} ${n} cases : il manque un renversement`);
            for (const p of places) {
              expect(p.notes.map((x) => x.tone).sort()).toEqual([1, 3, 5, 7]);
              p.notes.forEach((x, i) => {
                expect(x.midi).toBe(TUNING[x.string] + x.fret);
                expect(pcOf(x.midi - root)).toBe(c.semis[x.tone]);
                if (x.fret < 1 || x.fret > n) throw new Error("hors du manche");
                if (i) expect(x.midi).toBeGreaterThan(p.notes[i - 1].midi);
              });
              const f = p.notes.map((x) => x.fret);
              expect(Math.max(...f) - Math.min(...f) + 1).toBeLessThanOrEqual(5);
              // « Drop » : remettre la note du bas une octave plus haut redonne un accord serré, dont elle est la 2e (ou la 3e) voix.
              const [low, ...top] = p.notes.map((x) => x.midi);
              const close = [...top, low + 12].sort((a, b) => b - a);
              expect(close[0] - close[3]).toBeLessThan(12);
              expect(close.indexOf(low + 12)).toBe(set.kind === "drop2" ? 1 : 2);
            }
          }
  });
});

describe("Accords à 4 sons : toucher un degré", () => {
  test("∆7 → 7 → m7 → ø → °7 : une note à la fois", () => {
    let c = seventh("maj7");
    const path = [c.id];
    for (const d of [7, 3, 5, 7] as Tone[]) path.push((c = changeDegree(SEVENTHS, c, d)!).id);
    expect(path).toEqual(["maj7", "dom7", "m7", "m7b5", "dim7"]);
  });

  test("partout, une seule note bouge, d’une case, et la zone de la main reste la même", () => {
    for (const root of KEYS)
      for (const set of SEVENTH_SETS)
        for (const c of SEVENTHS)
          for (const d of [3, 5, 7] as Tone[]) {
            const next = changeDegree(SEVENTHS, c, d);
            if (!next) continue;
            const [a, b] = [chordPlaces(root, c, SEVENTHS, set, 22), chordPlaces(root, next, SEVENTHS, set, 22)];
            expect(b.map((p) => [p.bass, p.zone])).toEqual(a.map((p) => [p.bass, p.zone]));
            a.forEach((p, i) => {
              const moved = p.notes.map((x, k) => ({ tone: x.tone, by: Math.abs(x.fret - b[i].notes[k].fret) })).filter((x) => x.by);
              expect(moved).toEqual([{ tone: d, by: 1 }]);
            });
          }
  });

  test("de 3 à 4 sons : dans l’accord de D ouvert, la tonique doublée descend d’une case pour D∆7, de deux pour D7", () => {
    const open = [0, 2, 3, 2]; // Ré, Sol, Si, Mi aigu : 1 5 1 3
    const semis = (b: number) => open.map((f, i) => pcOf(TUNING[3 - i] + f - (i === 2 ? b : 0) - 2)).sort((x, y) => x - y);
    expect(semis(1)).toEqual([0, 4, 7, 11]);
    expect(semis(2)).toEqual([0, 4, 7, 10]);
  });
});

describe("Boutons rapides : choisir directement le type de l’accord", () => {
  test("ce qui change est dit degré par degré : de ∆7 à ø, la 3, la 5 et la 7 ; de majeur à mineur, la 3", () => {
    expect(changedTones(seventh("maj7"), seventh("m7b5"))).toEqual([3, 5, 7]);
    expect(changedTones(triad("maj"), triad("min"))).toEqual([3]);
    expect(changedTones(triad("aug"), triad("dim"))).toEqual([3, 5]);
    expect(changedTones(triad("maj"), triad("maj"))).toEqual([]);
  });

  test("d’un type à n’importe quel autre, la tonique et la main restent en place, chaque note reste sur sa corde", () => {
    for (const [family, sets] of [[TRIADS, TRIAD_SETS], [SEVENTHS, SEVENTH_SETS]] as const)
      for (const root of KEYS)
        for (const set of sets)
          for (const from of family)
            for (const to of family) {
              const [a, b] = [chordPlaces(root, from, family, set, 22), chordPlaces(root, to, family, set, 22)];
              const tones = changedTones(from, to);
              a.forEach((p, i) =>
                p.notes.forEach((x, k) => {
                  const y = b[i].notes[k];
                  if (x.string !== y.string || x.tone !== y.tone || (x.fret !== y.fret) !== tones.includes(x.tone)) throw new Error(`${from.id} → ${to.id}, ${root}, ${set.id}`);
                }),
              );
            }
  });
});
