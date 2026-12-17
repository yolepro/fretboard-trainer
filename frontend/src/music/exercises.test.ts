// S'exercer › Doigté : exercices dans une position, doigts de la main gauche, médiator, partition.
import { BROKEN_PATTERNS, EXERCISES, buildExercise, buildExerciseGroups, defOf, exerciseAllowed, maxBpmFor, patternName, positionLadder, pulseOf, stringSetsFor } from "@/src/music/exercises";
import { pickSequence, placedNotes, scaleFingering } from "@/src/music/fingering";
import { formulaAccidental, keySignatureOf, spellFormula } from "@/src/music/score";
import { SCALES, TUNING, cellKey, pcOf, scaleBoxes, type Formula } from "@/src/music/theory";

const KEYS = [...Array(12).keys()];
const scale = (id: string) => SCALES.find((s) => s.id === id)!;
const SEVEN = SCALES.filter((s) => !s.special && s.intervals.length === 7);
const ladderOf = (k: number, f: Formula, pos: number) => positionLadder(k, f, scaleBoxes(k, f, true)[pos]);

describe("L'échelle d'une position", () => {
  test("toutes les notes de la position, du grave à l'aigu, sans en sauter une, dans les 12 tonalités et les 5 positions", () => {
    for (const f of SEVEN)
      for (const k of KEYS)
        for (let pos = 0; pos < 5; pos++) {
          const lad = ladderOf(k, f, pos);
          const pcs = new Set(f.intervals.map((i) => pcOf(k + i.semi)));
          expect(lad.length).toBeGreaterThanOrEqual(15); // deux octaves et plus
          lad.slice(1).forEach((s, i) => {
            let next = lad[i].midi + 1;
            while (!pcs.has(pcOf(next))) next++;
            expect(s.midi).toBe(next);
          });
        }
  });
});

describe("Les exercices", () => {
  test("gamme, tierces, triades, triades 7e : 1, 1-3, 1-3-5, 1-3-5-7 sur chaque degré, en montant puis en miroir", () => {
    const lad = ladderOf(0, scale("major"), 0);
    for (const ex of EXERCISES.filter((e) => e.id !== "broken" && e.id !== "scale")) {
      const groups = buildExerciseGroups(lad, ex.id, 0, false);
      const half = groups.length / 2;
      groups.slice(0, half).forEach((g, i) => expect(g.map((n) => n.midi)).toEqual(ex.offsets.map((o) => lad[i + o].midi)));
      // la descente est le miroir exact de la montée
      expect(groups.slice(half).map((g) => g.map((n) => n.midi))).toEqual(groups.slice(0, half).reverse().map((g) => g.map((n) => n.midi).reverse()));
    }
  });

  test("gamme depuis la note la plus grave : la note du haut n'est pas jouée deux fois", () => {
    const lad = ladderOf(0, scale("major"), 1);
    const notes = buildExercise(lad, "scale", 0, false).map((n) => n.midi);
    const top = Math.max(...notes);
    expect(notes.filter((m) => m === top).length).toBeLessThanOrEqual(2);
    expect(notes[0]).toBe(lad[0].midi);
  });

  test("« partir de la tonique » : l'exercice commence et finit sur la tonique la plus grave de la position", () => {
    for (const k of KEYS) {
      const notes = buildExercise(ladderOf(k, scale("major"), 2), "thirds", k, true);
      expect(pcOf(notes[0].midi)).toBe(k);
      expect(pcOf(notes[notes.length - 1].midi)).toBe(k);
    }
  });

  test("gammes brisées : le nom décrit le motif (3135 · 4246 · 5357) et le motif avance d'une note par groupe", () => {
    BROKEN_PATTERNS.forEach((p) => expect(patternName(p.offsets)).toBe(p.name));
    const lad = ladderOf(0, scale("major"), 0);
    const groups = buildExerciseGroups(lad, "broken", 0, false, [2, 0, 2, 4]);
    expect(groups[1].map((n) => n.midi)).toEqual(groups[0].map((n) => lad[lad.findIndex((l) => l.midi === n.midi) + 1].midi));
    expect(defOf("broken", [0, 1, 2, 3]).perBeat).toBe(4);
  });

  test("triades et triades 7e seulement sur les gammes de 7 notes ; rien que la gamme sur les gammes spéciales", () => {
    expect(exerciseAllowed("triads", scale("pentamin"))).toBe(false);
    expect(exerciseAllowed("thirds", scale("pentamin"))).toBe(true);
    expect(exerciseAllowed("sevenths", scale("dorian"))).toBe(true);
    expect(exerciseAllowed("thirds", scale("chromatic"))).toBe(false);
    expect(exerciseAllowed("scale", scale("chromatic"))).toBe(true);
  });

  test("mesure : 4/4 en normal ; triades en 6/8 (normal) et 3/4 (lent) ; une note n'est jamais plus rapide que 110 ms", () => {
    expect(pulseOf("scale")).toEqual({ half: false, barPulses: 4, notesPerPulse: 2 });
    expect(pulseOf("triads")).toEqual({ half: false, barPulses: 2, notesPerPulse: 3 });
    expect(pulseOf("triads", true)).toEqual({ half: false, barPulses: 3, notesPerPulse: 1 });
    for (const ex of EXERCISES)
      for (const slow of [false, true]) {
        const bpm = maxBpmFor(ex.id, slow);
        expect(60000 / (bpm * pulseOf(ex.id, slow).notesPerPulse)).toBeGreaterThanOrEqual(110);
      }
  });

  test("exercices horizontaux : jeux de cordes voisines, de la plus grave à la plus aiguë", () => {
    const sets = stringSetsFor("triads");
    expect(sets.map((s) => s.strings)).toEqual([[5, 4, 3], [4, 3, 2], [3, 2, 1], [2, 1, 0]]);
  });
});

describe("Doigts de la main gauche", () => {
  test("une position, un doigt par case : du grave à l'aigu sur une corde, les doigts montent (1 index … 4 auriculaire)", () => {
    for (const f of SEVEN)
      for (const k of KEYS)
        for (let pos = 0; pos < 5; pos++) {
          const notes = placedNotes(ladderOf(k, f, pos));
          const fingers = scaleFingering(notes);
          for (let s = 0; s < 6; s++) {
            const on = notes.filter((n) => n.string === s && n.fret > 0).sort((a, b) => a.fret - b.fret);
            const fs = on.map((n) => fingers.get(cellKey(n.string, n.fret))!);
            fs.forEach((x) => expect(x).toBeGreaterThanOrEqual(1));
            fs.forEach((x) => expect(x).toBeLessThanOrEqual(4));
            fs.slice(1).forEach((x, i) => expect(x).toBeGreaterThan(fs[i]));
          }
          notes.filter((n) => n.fret === 0).forEach((n) => expect(fingers.get(cellKey(n.string, 0))).toBe(0));
        }
  });

  test("G majeur, position 1 (cases 2 à 5) : index en case 2, auriculaire en case 5 sur la corde de mi grave", () => {
    const notes = placedNotes(ladderOf(7, scale("major"), 0));
    const fingers = scaleFingering(notes);
    const lowE = notes.filter((n) => n.string === 5).map((n) => [n.fret, fingers.get(cellKey(5, n.fret))]);
    expect(lowE).toContainEqual([3, 2]); // G en case 3 : majeur
    expect(lowE).toContainEqual([5, 4]); // A en case 5 : auriculaire
  });
});

describe("Médiator", () => {
  const steps = (pairs: [number, number][]) => pairs.map(([midi, string]) => ({ midi, loc: { string } }));

  test("aller-retour strict : bas, haut, bas…", () => {
    expect(pickSequence(steps([[60, 2], [62, 2], [64, 1]]), "alternate")).toEqual(["down", "up", "down"]);
  });

  test("sweep : vers le bas tant que ça monte, vers le haut quand ça redescend", () => {
    expect(pickSequence(steps([[60, 3], [64, 2], [67, 1], [64, 2], [60, 3]]), "sweep")).toEqual(["down", "down", "down", "up", "up"]);
  });

  test("économie : aller-retour sur une corde ; en changeant de corde, le coup qui va vers la nouvelle corde", () => {
    // deux notes sur la corde de sol, puis la corde de si (plus aiguë) : coup vers le bas
    expect(pickSequence(steps([[55, 2], [57, 2], [59, 1]]), "economy")).toEqual(["down", "up", "down"]);
    // puis retour sur la corde de sol (plus grave) : coup vers le haut
    expect(pickSequence(steps([[59, 1], [57, 2]]), "economy")[1]).toBe("up");
  });
});

describe("Partition : orthographe et armure", () => {
  const LETTER = "CDEFGAB";
  const spelled = (k: number, f: Formula, pref: "sharp" | "flat" = "sharp") =>
    [...spellFormula(k, f, pref).values()].map((s) => LETTER[s.letter] + (s.acc > 0 ? "#".repeat(s.acc) : "b".repeat(-s.acc)));

  test("chaque gamme de 7 notes utilise les 7 lettres une fois chacune, sans double altération, dans les 12 tonalités", () => {
    for (const f of SEVEN)
      for (const k of KEYS) {
        const sp = [...spellFormula(k, f, "sharp").values()];
        expect(new Set(sp.map((s) => s.letter)).size).toBe(7);
        sp.forEach((s) => expect(Math.abs(s.acc)).toBeLessThanOrEqual(1));
      }
  });

  test("D♯ majeur s'écrit E♭ majeur ; F majeur a un si bémol ; D majeur a fa et do dièses", () => {
    expect(spelled(3, scale("major"))).toEqual(["Eb", "F", "G", "Ab", "Bb", "C", "D"]);
    expect(spelled(5, scale("major"))).toContain("Bb");
    expect(spelled(2, scale("major"))).toEqual(["D", "E", "F#", "G", "A", "B", "C#"]);
  });

  test("armures des tonalités majeures : G 1♯, D 2♯, A 3♯, E 4♯, B 5♯ ; F 1♭, B♭ 2♭, E♭ 3♭, A♭ 4♭, D♭ 5♭ ; C sans armure", () => {
    const sig = (k: number) => keySignatureOf(spellFormula(k, scale("major"), "sharp"), 7).sig;
    [[7, 1], [2, 2], [9, 3], [4, 4], [11, 5]].forEach(([k, n]) => expect(sig(k)).toEqual({ kind: "sharp", count: n }));
    [[5, 1], [10, 2], [3, 3], [8, 4], [1, 5]].forEach(([k, n]) => expect(sig(k)).toEqual({ kind: "flat", count: n }));
    expect(sig(0).kind).toBeNull();
  });

  test("C phrygien s'écrit en bémols, D majeur en dièses", () => {
    expect(formulaAccidental(0, scale("phrygian"), "sharp")).toBe("flat");
    expect(formulaAccidental(2, scale("major"), "flat")).toBe("sharp");
  });

  test("l'accordage sonne bien mi la ré sol si mi", () => {
    expect(TUNING.map((m) => pcOf(m))).toEqual([4, 11, 7, 2, 9, 4]);
  });
});
