import {
  BARRE_SHAPES,
  CHORD_TYPES,
  OPEN_CHORDS,
  OPEN_MIDI,
  POWER_STRINGS,
  barreVoicing,
  cagedVoicings,
  openVoicing,
  powerVoicing,
  voicingMidis,
  type Played,
  type Voicing,
} from "@/src/music/chordShapes";

const KEYS = [...Array(12).keys()];
const pc = (m: number) => ((m % 12) + 12) % 12;
// Degré annoncé → demi-tons au-dessus de la tonique (la musique, pas le code)
const SEMI: Record<string, number> = { "1": 0, "♭3": 3, "3": 4, "5": 7, "♭5": 6, "♭7": 10, "7": 11, "6": 9 };
const played = (v: Voicing) => v.strings.map((s, i) => ({ s, i })).filter((x): x is { s: NonNullable<Played>; i: number } => !!x.s);
const name = (v: Voicing) => `${v.name} ${v.symbol || "maj"} (tonique ${v.rootPc})`;

/** Ce qu'un guitariste vérifierait sur n'importe quelle forme. */
function checkVoicing(v: Voicing, expectedDegrees?: string[]) {
  const notes = played(v);
  notes.forEach(({ s, i }) => {
    const semi = SEMI[s.deg];
    if (semi === undefined) throw new Error(`${name(v)} : degré inconnu « ${s.deg} »`);
    // chaque corde sonne bien le degré annoncé
    if (pc(OPEN_MIDI[i] + s.fret - v.rootPc) !== semi) throw new Error(`${name(v)}, corde ${6 - i} case ${s.fret} : ce n'est pas la ${s.deg}`);
    expect(s.fret).toBeGreaterThanOrEqual(0);
    // corde à vide ⇔ pas de doigt
    if ((s.fret === 0) !== (s.finger === 0)) throw new Error(`${name(v)}, corde ${6 - i} : case ${s.fret} avec le doigt ${s.finger}`);
    expect(s.finger).toBeLessThanOrEqual(4);
  });
  // la note la plus grave est la tonique, sur la corde annoncée
  const lowest = notes[0];
  expect(lowest.s.deg).toBe("1");
  expect(6 - lowest.i).toBe(v.rootString);
  // toutes les notes de l'accord sont là
  if (expectedDegrees) expectedDegrees.forEach((d) => expect(notes.map((n) => n.s.deg)).toContain(d));
  // jouable : 4 cases au plus entre la plus basse et la plus haute case appuyée
  const pressed = notes.map((n) => n.s.fret).filter((f) => f > 0);
  if (pressed.length) expect(Math.max(...pressed) - Math.min(...pressed)).toBeLessThanOrEqual(4);
}

// Notes obligatoires : dans un accord de septième, la quinte peut sauter (C7 ouvert : x32310), pas la tierce ni la 7e.
const DEGREES: Record<string, string[]> = { "": ["1", "3", "5"], m: ["1", "♭3", "5"], "7": ["1", "3", "♭7"], m7: ["1", "♭3", "♭7"], maj7: ["1", "3", "7"] };

describe("Accords ouverts", () => {
  test("chaque corde sonne le degré annoncé, la basse est la tonique, toutes les notes de l'accord sont jouées", () => {
    OPEN_CHORDS.forEach((_, i) => {
      const v = openVoicing(i);
      checkVoicing(v, DEGREES[v.symbol]);
    });
  });

  test("les accords ouverts restent dans les 5 premières cases", () => {
    OPEN_CHORDS.forEach((_, i) => played(openVoicing(i)).forEach(({ s }) => expect(s.fret).toBeLessThanOrEqual(5)));
  });

  test("C, A, G, E, D, F et B en majeur ; Am, Em, Dm, Fm et Bm en mineur", () => {
    const has = (root: number, symbol: string) => OPEN_CHORDS.some((c) => c.root === root && c.symbol === symbol);
    [0, 9, 7, 4, 2, 5, 11].forEach((r) => expect(has(r, "")).toBe(true));
    [9, 4, 2, 5, 11].forEach((r) => expect(has(r, "m")).toBe(true));
  });
});

describe("Accords barrés (formes de Mi et de La)", () => {
  test("dans les 12 tonalités et les 5 types, chaque corde sonne le degré annoncé", () => {
    for (const shape of ["E", "A"] as const)
      for (const t of CHORD_TYPES)
        for (const k of KEYS) {
          const v = barreVoicing(k, t.id, shape);
          checkVoicing(v, DEGREES[t.symbol]);
          expect(v.rootString).toBe(BARRE_SHAPES[shape].rootString);
        }
  });

  test("F barré en forme de Mi : case 1 ; B♭ en forme de La : case 1", () => {
    expect(barreVoicing(5, "maj", "E").strings.map((s) => s?.fret ?? null)).toEqual([1, 3, 3, 2, 1, 1]);
    expect(barreVoicing(10, "maj", "A").strings.map((s) => s?.fret ?? null)).toEqual([null, 1, 3, 3, 3, 1]);
  });

  test("E barré en forme de Mi se joue en case 12 (l'accord à vide est dans les accords ouverts)", () => {
    const v = barreVoicing(4, "maj", "E");
    expect(v.strings.map((s) => s?.fret ?? null)).toEqual([12, 14, 14, 13, 12, 12]);
  });
});

describe("Power chords", () => {
  test("tonique + quinte (+ octave), sur les cordes 6, 5 et 4, dans les 12 tonalités", () => {
    for (const rs of POWER_STRINGS)
      for (const octave of [false, true])
        for (const k of KEYS) {
          const v = powerVoicing(k, rs, octave);
          checkVoicing(v, octave ? ["1", "5"] : ["1", "5"]);
          const m = voicingMidis(v);
          expect(m[1] - m[0]).toBe(7);
          if (octave) expect(m[2] - m[0]).toBe(12);
        }
  });
});

describe("CAGED", () => {
  test("5 formes C A G E D par accord, majeur et mineur, dans les 12 tonalités, chaque corde juste", () => {
    for (const minor of [false, true])
      for (const k of KEYS) {
        const all = cagedVoicings(k, minor, 24);
        expect(all.map((v) => v.name).sort()).toEqual(["Forme A", "Forme C", "Forme D", "Forme E", "Forme G"]);
        all.forEach((v) => checkVoicing(v, minor ? ["1", "♭3", "5"] : ["1", "3", "5"]));
      }
  });

  test("les formes s'enchaînent le long du manche dans l'ordre C A G E D (en tournant)", () => {
    const order = ["Forme C", "Forme A", "Forme G", "Forme E", "Forme D"];
    for (const k of KEYS) {
      const names = cagedVoicings(k, false, 24).map((v) => v.name);
      const start = order.indexOf(names[0]);
      expect(names).toEqual([...order.slice(start), ...order.slice(0, start)]);
    }
  });
});
