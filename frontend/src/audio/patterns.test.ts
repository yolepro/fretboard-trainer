import { LANES, PATTERNS, barOf, boogieLine, guitarHits, hitsOf, shuffleRiff, stepBeat, swingHits, swingRatio, type Bar, type DrumLane, type Pattern } from "@/src/audio/patterns";
import { groovesForBars } from "@/src/music/improProgs";

const ALL = Object.values(PATTERNS);
const lanesOf = (b: Bar) => Object.entries(b).filter((e): e is [string, string] => typeof e[1] === "string");
const stepsOf = (p: Pattern) => p.stepsPerBeat * p.beatsPerBar;

describe("Rythmiques : les grilles", () => {
  test("chaque ligne de chaque mesure a exactement le bon nombre de pas (pas × temps), et seulement x o g .", () => {
    for (const p of ALL)
      for (const bar of [...p.bars, ...(p.first ? [p.first] : []), ...(p.fill ? [p.fill] : [])])
        for (const [lane, cells] of lanesOf(bar)) {
          if (cells.length !== stepsOf(p)) throw new Error(`${p.id}, ${lane} : ${cells.length} pas au lieu de ${stepsOf(p)}`);
          expect(cells).toMatch(/^[xog.]+$/);
        }
  });

  test("les sons de batterie existent pour chaque ligne utilisée", () => {
    for (const p of ALL)
      for (const bar of p.bars)
        for (const [lane] of lanesOf(bar)) if (lane !== "bass" && lane !== "guitar") expect(LANES[lane as DrumLane]).toBeDefined();
  });

  test("la valse est la seule rythmique à 3 temps ; la ballade est en 12/8 (4 temps de 3 croches), le swing en triolets", () => {
    expect(ALL.filter((p) => p.beatsPerBar === 3).map((p) => p.id)).toEqual(["valse"]);
    expect(PATTERNS.ballade).toMatchObject({ beatsPerBar: 4, stepsPerBeat: 3, swing: false });
    ALL.filter((p) => p.swing).forEach((p) => expect(p.stepsPerBeat).toBe(3));
  });

  test("rock : grosse caisse sur le 1, caisse claire sur 2 et 4", () => {
    const bar = PATTERNS.rock.bars[0];
    expect(hitsOf(PATTERNS.rock, bar.kick, 100)[0].beat).toBe(0);
    expect(hitsOf(PATTERNS.rock, bar.snare, 100).filter((h) => h.level !== "g").map((h) => h.beat)).toEqual([1, 3]);
  });

  test("valse : la basse sur chaque temps (1, 2, 3), le charley (pied) sur le 2", () => {
    const bar = PATTERNS.valse.bars[0];
    expect(hitsOf(PATTERNS.valse, bar.bass, 120).map((h) => h.beat)).toEqual([0, 1, 2]);
    expect(hitsOf(PATTERNS.valse, bar.hatFoot, 120).map((h) => Math.floor(h.beat))).toEqual([1]);
  });

  test("première mesure : le crash d'ouverture ; dernière mesure d'une boucle de 4 ou plus : le break, pas avant", () => {
    const rock = PATTERNS.rock;
    expect(barOf(rock, 0, 8).crash).toBe(rock.first!.crash);
    expect(barOf(rock, 7, 8).snare).toBe(rock.fill!.snare);
    expect(barOf(rock, 2, 3).snare).toBe(rock.bars[2].snare); // boucle de 3 mesures : pas de break
  });
});

describe("Swing", () => {
  test("jusqu'à 140 à la noire, le « da » tombe au triolet (2/3 du temps), un peu plus tard à 180 (0,69), puis se rapproche du milieu (0,60 à 260)", () => {
    expect(swingRatio(100)).toBe(2 / 3);
    expect(swingRatio(140)).toBe(2 / 3);
    expect(swingRatio(180)).toBeCloseTo(0.69);
    expect(swingRatio(260)).toBeCloseTo(0.6);
    expect(swingRatio(300)).toBeGreaterThanOrEqual(0.54);
    for (let t = 190; t < 300; t += 10) expect(swingRatio(t + 10)).toBeLessThanOrEqual(swingRatio(t));
  });

  test("le 3e pas d'un temps swingué tombe sur le « da », les autres pas sont droits", () => {
    expect(stepBeat(PATTERNS.jazz, 2, 100)).toBeCloseTo(2 / 3);
    expect(stepBeat(PATTERNS.jazz, 5, 200)).toBeCloseTo(1 + swingRatio(200));
    expect(stepBeat(PATTERNS.ballade, 2, 100)).toBeCloseTo(2 / 3); // 12/8 droit
    expect(stepBeat(PATTERNS.rock, 6, 100)).toBe(1.5);
  });

  test("un coup écrit au triolet est déplacé là où tombe le swing, sans changer sa fin", () => {
    const [h] = swingHits([[1 + 2 / 3, 1]], 220);
    expect(h[0]).toBeCloseTo(1 + swingRatio(220));
    expect(h[0] + h[1]).toBeCloseTo(1 + 2 / 3 + 1);
    expect(swingHits([[0, 1], [1.5, 1]], 220)).toEqual([[0, 1], [1.5, 1]]); // les coups droits ne bougent pas
  });
});

describe("La guitare dans un accord", () => {
  test("rock, accord de 4 temps : « 1, 2, 2-et, 3-et, 4 », chaque coup tenu jusqu'aux 9/10 du suivant", () => {
    const hits = guitarHits(PATTERNS.rock, 4, 100);
    expect(hits.map((h) => h[0])).toEqual([0, 1, 1.5, 2.5, 3]);
    expect(hits[0][1]).toBeCloseTo(0.9);
  });

  test("aucun coup ne dépasse la fin de l'accord, dans toutes les rythmiques et pour toutes les durées", () => {
    for (const p of ALL)
      for (const beats of [1, 2, 3, 4, 6, 8, 12])
        for (const start of [0, p.beatsPerBar, 2 * p.beatsPerBar])
          guitarHits(p, beats, 120, start).forEach(([at, len]) => {
            expect(at).toBeGreaterThanOrEqual(0);
            expect(at + len).toBeLessThanOrEqual(beats + 1e-9);
            if (p.guitarMax) expect(len).toBeLessThanOrEqual(p.guitarMax);
          });
  });

  test("valse : un accord de 2 mesures dure 6 temps, la guitare joue le 2 de chaque mesure (temps 1 et 4)", () => {
    const hits = guitarHits(PATTERNS.valse, 6, 120);
    expect(hits.filter((h) => h[0] === 1 || h[0] === 4)).toHaveLength(2);
    hits.forEach(([at]) => expect(at).toBeLessThan(6));
  });
});

describe("Blues (FS-88) : le shuffle", () => {
  const blues = PATTERNS.blues;
  const beats = (cells: string | undefined) => hitsOf(blues, cells, 100).map((h) => Math.round(h.beat * 100) / 100);

  test("en 4/4, chaque temps coupé en « long-court » (triolet swingué)", () => {
    expect(blues).toMatchObject({ beatsPerBar: 4, stepsPerBeat: 3, swing: true });
  });

  test("caisse claire sur 2 et 4, grosse caisse sur 1 et 3, charley en shuffle sur chaque temps et chaque « da »", () => {
    for (const bar of blues.bars) {
      expect(hitsOf(blues, bar.snare, 100).filter((h) => h.level !== "g").map((h) => h.beat)).toEqual([1, 3]);
      const kick = hitsOf(blues, bar.kick, 100).map((h) => h.beat);
      expect(kick.includes(0) && kick.includes(2)).toBe(true);
    }
    expect(beats(blues.bars[0].hat)).toEqual([0, 0.67, 1, 1.67, 2, 2.67, 3, 3.67]);
  });

  test("la basse joue 8 croches shuffle par mesure (sur le temps et le « da »)", () => {
    expect(beats(blues.bars[0].bass)).toEqual([0, 0.67, 1, 1.67, 2, 2.67, 3, 3.67]);
  });

  test("basse boogie sur C7 : C E G A B♭ A G E (1 3 5 6 ♭7 6 5 3)", () => {
    expect(boogieLine([4, 7, 10], 8)).toEqual([0, 4, 7, 9, 10, 9, 7, 4]);
  });

  test("basse boogie sur Cm7 : C E♭ F G B♭ G F E♭ (1 ♭3 4 5 ♭7 5 4 ♭3)", () => {
    expect(boogieLine([3, 7, 10], 8)).toEqual([0, 3, 5, 7, 10, 7, 5, 3]);
  });

  test("sur 2 mesures le motif se répète ; la dernière croche mène au demi-ton de l’accord suivant (C7 → F7 : E, C7 → G7 : A♭)", () => {
    expect(boogieLine([4, 7, 10], 16).slice(8, 15)).toEqual([0, 4, 7, 9, 10, 9, 7]);
    expect(boogieLine([4, 7, 10], 16, 5).at(-1)).toBe(4);
    expect(boogieLine([4, 7, 10], 16, 7).at(-1)).toBe(-4);
    expect(boogieLine([4, 7, 10], 8, 0).at(-1)).toBe(4); // même accord : le motif tel quel
  });

  test("guitare : le riff 5-6 (Jimmy Reed), et 5-6-♭7-6 une mesure sur deux", () => {
    expect([...Array(16).keys()].map((e) => shuffleRiff(e))).toEqual([7, 7, 9, 9, 7, 7, 9, 9, 7, 7, 9, 9, 10, 10, 9, 9]);
  });

  test("proposé aussi sur les grilles à la demi-mesure (le blues 12 mesures)", () => {
    expect(groovesForBars([1, 0.5, 0.5])).toContain("blues");
  });
});
