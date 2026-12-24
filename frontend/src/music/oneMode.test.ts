// Improviser › Un mode, un accord, et le réglage « Cordes jouées » (FS-103).
import { avoidNotes, improCells, improChords, improFrames, modesFor, scaleIn } from "@/src/music/impro";
import { ONE_MODE_GROUP, homeKey, improFamilyGroups, improProgById, oneModeGroups } from "@/src/music/improProgs";
import { progressionKeyLabel } from "@/src/music/progressions";
import { STRING_SETS, stringView } from "@/src/music/strings";
import { SCALES, TUNING, boxVariant, hasFullSecond, keyAccidental, noteName, pcOf, scaleBoxes } from "@/src/music/theory";

const FRETS = 22;
const KEYS = [...Array(12).keys()];
const MAJOR = SCALES.find((s) => s.id === "major")!;
const ONES = ONE_MODE_GROUP.items;
const C_MODES: [string, string, number[]][] = [
  // accord, notes de C à C
  ["one-ionian", "∆7", [0, 2, 4, 5, 7, 9, 11]],
  ["one-lydian", "∆7", [0, 2, 4, 6, 7, 9, 11]],
  ["one-mixolydian", "7", [0, 2, 4, 5, 7, 9, 10]],
  ["one-aeolian", "m7", [0, 2, 3, 5, 7, 8, 10]],
  ["one-dorian", "m7", [0, 2, 3, 5, 7, 9, 10]],
  ["one-phrygian", "m7", [0, 1, 3, 5, 7, 8, 10]],
  ["one-locrian", "ø", [0, 1, 3, 5, 6, 8, 10]],
];

describe("Un mode, un accord", () => {
  test("les 7 modes, les majeurs puis les mineurs, dans Progressions modales, après les vamps", () => {
    expect(improFamilyGroups("modal").map((g) => g.id)).toEqual(["modal", "onemode"]);
    expect(ONES.map((p) => p.id)).toEqual(C_MODES.map(([id]) => id));
    expect(oneModeGroups().map((g) => [g.kind, g.items.map((p) => p.name)])).toEqual([
      ["major", ["Ionien", "Lydien", "Mixolydien"]],
      ["minor", ["Éolien", "Dorien", "Phrygien", "Locrien"]],
    ]);
  });

  test.each(C_MODES)("%s : un seul accord (C%s), la gamme part de C", (id, quality, notes) => {
    const chords = improChords(improProgById(id), 0);
    expect(chords).toHaveLength(1);
    expect([chords[0].root, chords[0].quality]).toEqual([0, quality]);
    expect([...chords[0].scale.pcs].sort((a, b) => a - b)).toEqual(notes);
  });

  test("dans les 12 tonalités, changer de mode garde la même tonique ; l’accord et la penta restent dans le mode", () => {
    for (const key of KEYS)
      for (const p of ONES) {
        const [c] = improChords(p, key);
        expect([c.root, c.scale.root]).toEqual([key, key]);
        for (const pc of [c.root, c.third, c.fifth, c.seventh, ...c.penta.pcs]) expect(c.scale.pcs).toContain(pc);
        expect(c.penta.pcs).toHaveLength(5);
      }
  });

  test("C dorien s’écrit avec des bémols (E♭, B♭), D lydien avec G♯ : la tonalité dont le mode a les notes", () => {
    const spelled = (id: string, key: number) => {
      const p = improProgById(id);
      const acc = keyAccidental(homeKey(p, key), "sharp");
      return improChords(p, key)[0].scale.pcs.map((pc) => noteName(pc, "english", acc)).join(" ");
    };
    expect(spelled("one-dorian", 0)).toBe("C D Eb F G A Bb");
    expect(spelled("one-lydian", 2)).toBe("D E F# G# A B C#");
    expect(homeKey(improProgById("251"), 5)).toBe(5); // les autres progressions : leur tonalité
  });

  test("le bouton de tonalité dit « C dorien »", () => {
    expect(progressionKeyLabel(improProgById("one-dorian"), 0, (pc) => ["C"][pc], (s) => s)).toBe("C dorien");
  });

  test("à chaque position, dans les 12 tonalités, la main garde exactement la position des gammes", () => {
    for (const p of ONES)
      for (const key of KEYS) {
        const chords = improChords(p, key);
        scaleBoxes(homeKey(p, key), MAJOR, true).forEach((b) => {
          for (const box of hasFullSecond(b, FRETS) ? [b, boxVariant(b, 1)] : [b]) {
            const { all } = improFrames(chords, "chord", box, FRETS);
            expect([p.id, key, all.min, all.max]).toEqual([p.id, key, box.min, box.max]);
          }
        });
      }
  });
});

describe("Cordes jouées : toutes, deux ou une", () => {
  const cellsOn = (id: string, key: number, strings: number[], next = false, chord = 0) => {
    const chords = improChords(improProgById(id), key);
    return improCells(chords[chord], next ? chords[(chord + 1) % chords.length] : null, { mode: "chord", targets: "arp", lo: 0, hi: FRETS, wholeNeck: true, strings });
  };

  test("C dorien sur la corde de Si : C D E♭ F G A B♭ C en cases 1 3 4 6 8 10 11 13", () => {
    expect(cellsOn("one-dorian", 0, [1]).map((c) => c.fret).filter((f) => f >= 1 && f <= 13)).toEqual([1, 3, 4, 6, 8, 10, 11, 13]);
  });

  test("7 modes × 12 tonalités × chaque corde et chaque paire : toute la gamme, d’un bout à l’autre, et rien ailleurs", () => {
    for (const p of ONES)
      for (const key of KEYS)
        for (const strings of [...STRING_SETS[1], ...STRING_SETS[2]]) {
          const cells = cellsOn(p.id, key, strings);
          const pcs = improChords(p, key)[0].scale.pcs;
          const expected = strings.flatMap((s) => [...Array(FRETS + 1).keys()].filter((f) => pcs.includes(pcOf(TUNING[s] + f))).map((f) => `${s}:${f}`));
          expect(cells.map((c) => `${c.string}:${c.fret}`).sort()).toEqual(expected.sort());
        }
  });

  test("sur toutes les progressions : chaque accord montre ses notes sur la corde, et l’annonce du suivant reste sur la corde", () => {
    for (const p of (["cadence", "tonal", "modal", "grid"] as const).flatMap((f) => improFamilyGroups(f).flatMap((g) => g.items)))
      for (const mode of modesFor(p))
        for (const strings of STRING_SETS[1]) {
          const chords = improChords(p, 0);
          chords.forEach((c, i) => {
            const cells = improCells(c, chords[(i + 1) % chords.length], { mode, targets: "arp", lo: 0, hi: FRETS, wholeNeck: true, strings });
            expect(cells.every((x) => strings.includes(x.string))).toBe(true);
            expect(new Set(cells.filter((x) => x.inScale).map((x) => x.pc)).size).toBeGreaterThanOrEqual(scaleIn(c, mode).pcs.length);
          });
        }
  });

  test("le manche s’ouvre sur la première tonique de la corde (C sur la corde de Si : case 1), et toute la corde reste allumée", () => {
    expect([stringView(0, [1], FRETS).min, stringView(0, [1], FRETS).max]).toEqual([1, 13]);
    for (const key of KEYS)
      for (const strings of [...STRING_SETS[1], ...STRING_SETS[2]]) {
        const v = stringView(key, strings, FRETS);
        expect(pcOf(TUNING[strings[0]] + v.min)).toBe(key);
        expect(v.max).toBeLessThanOrEqual(FRETS);
        for (const c of cellsOn("one-dorian", key, strings)) expect(v.cells!.has(`${c.string}:${c.fret}`)).toBe(true);
      }
  });

  test("les notes à éviter restent signalées (F sur C∆7)", () => {
    expect([...avoidNotes(improChords(improProgById("one-ionian"), 0)[0], [0, 2, 4, 5, 7, 9, 11])]).toEqual([5]);
    expect(cellsOn("one-ionian", 0, [1]).filter((c) => c.avoid).map((c) => c.pc % 12)).toEqual([5, 5]);
  });
});
