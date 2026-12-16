import {
  CHORDS,
  SCALES,
  TUNING,
  boxVariant,
  cellKey,
  chordAccidental,
  chordSym,
  freqToMidiFloat,
  hasFullSecond,
  isMinorSymbol,
  keyAccidental,
  midiToFreq,
  noteName,
  pcOf,
  playbackPath,
  scaleBoxes,
  type BoxWindow,
  type Formula,
} from "@/src/music/theory";

const C = 0, D = 2, E = 4, F = 5, G = 7, A = 9, B = 11;
const KEYS = [...Array(12).keys()];
const scale = (id: string) => SCALES.find((s) => s.id === id)!;
const chord = (id: string) => CHORDS.find((c) => c.id === id)!;
const semis = (f: Formula) => f.intervals.map((i) => i.semi);
const SEVEN = SCALES.filter((s) => !s.special && s.intervals.length === 7);
const PENTAS = SCALES.filter((s) => s.id === "pentamaj" || s.id === "pentamin");

const cellsOf = (b: BoxWindow) => [...b.cells!].map((k) => k.split(":").map(Number) as [number, number]);
const midiOf = ([string, fret]: [number, number]) => TUNING[string] + fret;
const pcsIn = (root: number, f: Formula) => new Set(semis(f).map((s) => pcOf(root + s)));

describe("Notes et noms", () => {
  test("accordage standard : mi grave (E2) à mi aigu (E4), corde 0 = mi aigu", () => {
    expect(TUNING).toEqual([64, 59, 55, 50, 45, 40]);
    expect(TUNING.map((m) => noteName(m, "english", "sharp"))).toEqual(["E", "B", "G", "D", "A", "E"]);
  });

  test("noms anglais et latins, en dièses et en bémols", () => {
    expect(noteName(1, "english", "sharp")).toBe("C#");
    expect(noteName(1, "english", "flat")).toBe("Db");
    expect(noteName(7, "latin", "sharp")).toBe("Sol");
    expect(noteName(10, "latin", "flat")).toBe("Sib");
    expect(noteName(-1, "english", "sharp")).toBe("B"); // une note sous C reste un B
  });

  test("altérations des tonalités majeures : G D A E B en dièses, F B♭ E♭ A♭ D♭ en bémols, C et F♯ selon le réglage", () => {
    [G, D, A, E, B].forEach((k) => expect(keyAccidental(k, "flat")).toBe("sharp"));
    [F, 10, 3, 8, 1].forEach((k) => expect(keyAccidental(k, "sharp")).toBe("flat"));
    expect(keyAccidental(C, "flat")).toBe("flat");
    expect(keyAccidental(6, "sharp")).toBe("sharp");
  });

  test("un accord mineur s'écrit comme sa relative majeure : B♭m (pas A♯m), G♯m (pas A♭m)", () => {
    expect(noteName(10, "english", chordAccidental(10, true, "sharp"))).toBe("Bb");
    expect(noteName(8, "english", chordAccidental(8, true, "flat"))).toBe("G#");
  });

  test("symboles d'accords : écriture jazz (∆7 ø ° +) et classique (maj7 m7♭5 dim aug), tensions gardées", () => {
    expect(chordSym("maj7", "jazz")).toBe("∆7");
    expect(chordSym("∆7", "classic")).toBe("maj7");
    expect(chordSym("m7b5", "jazz")).toBe("ø");
    expect(chordSym("ø", "classic")).toBe("m7♭5");
    expect(chordSym("dim7", "jazz")).toBe("°7");
    expect(chordSym("aug", "jazz")).toBe("+");
    expect(chordSym("maj7(♯11)", "jazz")).toBe("∆7(♯11)");
    expect(chordSym("m7", "jazz")).toBe("m7");
  });

  test("accords mineurs reconnus : m, m7, ø, °, dim — pas maj7", () => {
    ["m", "m7", "m7b5", "ø", "°7", "dim"].forEach((s) => expect(isMinorSymbol(s)).toBe(true));
    ["", "7", "maj7", "∆7", "aug"].forEach((s) => expect(isMinorSymbol(s)).toBe(false));
  });

  test("fréquences : A4 = 440 Hz, une octave double la fréquence", () => {
    expect(midiToFreq(69)).toBe(440);
    expect(midiToFreq(81)).toBeCloseTo(880);
    expect(midiToFreq(40)).toBeCloseTo(82.41, 2); // mi grave
    expect(freqToMidiFloat(440)).toBe(69);
    expect(freqToMidiFloat(midiToFreq(52.3))).toBeCloseTo(52.3);
  });
});

describe("Formules des gammes et des accords", () => {
  test("chaque gamme part de la tonique et monte sans répéter de note", () => {
    SCALES.forEach((s) => {
      const x = semis(s);
      expect(x[0]).toBe(0);
      x.slice(1).forEach((v, i) => expect(v).toBeGreaterThan(x[i]));
      expect(x[x.length - 1]).toBeLessThan(12);
    });
  });

  test("les modes sont les rotations de la gamme majeure (dorien depuis le 2e degré, … locrien depuis le 7e)", () => {
    const major = semis(scale("major"));
    const rotation = (k: number) => major.map((_, i) => pcOf(major[(i + k) % 7] - major[k]));
    expect(semis(scale("dorian"))).toEqual(rotation(1));
    expect(semis(scale("phrygian"))).toEqual(rotation(2));
    expect(semis(scale("lydian"))).toEqual(rotation(3));
    expect(semis(scale("mixolydian"))).toEqual(rotation(4));
    expect(semis(scale("minor"))).toEqual(rotation(5));
    expect(semis(scale("locrian"))).toEqual(rotation(6));
  });

  test("les pentatoniques sont la gamme majeure sans 4 ni 7, et la mineure naturelle sans 2 ni ♭6 ; blues = penta mineure + ♭5", () => {
    expect(semis(scale("pentamaj"))).toEqual([0, 2, 4, 7, 9]);
    expect(semis(scale("pentamin"))).toEqual([0, 3, 5, 7, 10]);
    expect(semis(scale("blues"))).toEqual([0, 3, 5, 6, 7, 10]);
  });

  test("accords de septième : ∆ = 1 3 5 7, 7 = 1 3 5 ♭7, m7 = 1 ♭3 5 ♭7, ø = 1 ♭3 ♭5 ♭7, °7 = 1 ♭3 ♭5 6", () => {
    expect(semis(chord("maj7"))).toEqual([0, 4, 7, 11]);
    expect(semis(chord("dom7"))).toEqual([0, 4, 7, 10]);
    expect(semis(chord("m7"))).toEqual([0, 3, 7, 10]);
    expect(semis(chord("m7b5"))).toEqual([0, 3, 6, 10]);
    expect(semis(chord("dim7"))).toEqual([0, 3, 6, 9]);
  });
});

describe("Positions des gammes (5 positions, 12 tonalités)", () => {
  test("C majeur et G majeur : la position 1 commence sur la tonique, 2e note de la corde de mi grave (G = cases 2 à 5, C = 7 à 10)", () => {
    expect(scaleBoxes(G, scale("major"))[0]).toMatchObject({ min: 2, max: 5 });
    expect(scaleBoxes(C, scale("major"))[0]).toMatchObject({ min: 7, max: 10 });
  });

  test("pentatoniques : chaque position a exactement 2 notes par corde, dans toutes les tonalités", () => {
    for (const f of PENTAS)
      for (const k of KEYS)
        scaleBoxes(k, f).forEach((b, p) => {
          const pcs = pcsIn(k, f);
          TUNING.forEach((open, string) => {
            let n = 0;
            for (let fret = b.min; fret <= b.max; fret++) if (pcs.has(pcOf(open + fret))) n++;
            if (n !== 2) throw new Error(`${f.name} en ${k}, position ${p + 1}, corde ${string} : ${n} notes`);
          });
        });
  });

  test("gammes de 7 notes : chaque position se lit du grave à l'aigu sans sauter ni répéter de note, avec les 7 notes", () => {
    for (const f of SEVEN)
      for (const k of KEYS)
        scaleBoxes(k, f, true).forEach((b, p) => {
          // la 2/2 seulement quand l'appli la propose (complète sur 22 cases)
          for (const box of [b, ...(hasFullSecond(b, 22) ? [boxVariant(b, 1)] : [])]) {
            const pcs = pcsIn(k, f);
            const pitches = cellsOf(box).map(midiOf).sort((x, y) => x - y);
            const where = `${f.name} en ${k}, position ${p + 1}`;
            expect(new Set(pitches).size).toBe(pitches.length); // pas deux fois la même note
            pitches.forEach((m) => expect(pcs.has(pcOf(m))).toBe(true));
            for (let m = pitches[0]; m <= pitches[pitches.length - 1]; m++)
              if (pcs.has(pcOf(m)) && !pitches.includes(m)) throw new Error(`${where} : note ${m} sautée`);
            expect(new Set(pitches.map(pcOf)).size).toBe(7);
          }
        });
  });

  test("une position a la même forme dans les 12 tonalités (seule la case de départ change)", () => {
    const shape = (b: BoxWindow) => cellsOf(b).map(([s, f]) => cellKey(s, f - b.min)).sort().join(" ");
    for (const f of SEVEN) {
      const ref = scaleBoxes(C, f, true).map(shape);
      for (const k of KEYS) scaleBoxes(k, f, true).forEach((b, p) => expect(shape(b)).toBe(ref[p]));
    }
  });

  test("les 5 positions commencent dans les cases 0 à 11 et couvrent toutes les notes de la gamme des cases 2 à 12", () => {
    for (const f of [...SEVEN, ...PENTAS])
      for (const k of KEYS) {
        const boxes = scaleBoxes(k, f, f.intervals.length === 7);
        expect(boxes).toHaveLength(5);
        boxes.forEach((b) => expect(b.min).toBeGreaterThanOrEqual(0));
        boxes.forEach((b) => expect(b.min).toBeLessThanOrEqual(11));
        const pcs = pcsIn(k, f);
        const inSome = (string: number, fret: number) =>
          boxes.some((b) =>
            [b, ...(hasFullSecond(b, 22) ? [boxVariant(b, 1)] : [])].some((x) => (x.cells ? x.cells.has(cellKey(string, fret)) : fret >= x.min && fret <= x.max)),
          );
        TUNING.forEach((open, string) => {
          for (let fret = 2; fret <= 12; fret++)
            if (pcs.has(pcOf(open + fret)) && !inSome(string, fret)) throw new Error(`${f.name} en ${k} : corde ${string} case ${fret} hors de toute position`);
        });
      }
  });

  test("cordes à vide : toute note de la gamme en case 0 ou 1 appartient à une position (E majeur, penta de A majeur, penta de B mineur…)", () => {
    for (const f of [...SEVEN, ...PENTAS])
      for (const k of KEYS) {
        const boxes = scaleBoxes(k, f, f.intervals.length === 7);
        const pcs = pcsIn(k, f);
        const inSome = (string: number, fret: number) =>
          boxes.some((b) =>
            [b, ...(hasFullSecond(b, 22) ? [boxVariant(b, 1)] : [])].some((x) => (x.cells ? x.cells.has(cellKey(string, fret)) : fret >= x.min && fret <= x.max)),
          );
        TUNING.forEach((open, string) => {
          for (let fret = 0; fret <= 1; fret++)
            if (pcs.has(pcOf(open + fret)) && !inSome(string, fret)) throw new Error(`${f.name} en ${k} : corde ${string} case ${fret} hors de toute position`);
        });
      }
  });

  test("E majeur : la position 1 existe aussi en position ouverte (cases 0 à 4), du mi grave à vide au mi aigu à vide", () => {
    const p1 = scaleBoxes(E, scale("major"), true)[0];
    expect(hasFullSecond(p1, 22)).toBe(true);
    const open = boxVariant(p1, 1);
    expect([open.min, open.max]).toEqual([0, 4]);
    expect(open.cells!.has(cellKey(5, 4))).toBe(true); // sol dièse en case 4 du mi grave
    expect(open.cells!.has(cellKey(5, 0))).toBe(true); // mi grave à vide
    expect(open.cells!.has(cellKey(0, 0))).toBe(true); // mi aigu à vide
  });

  test("exemples du code : C majeur position 5 (cases 5 à 8) prend le si sur la corde de sol en case 4 ; G majeur position 4 prend le do en case 13 de la corde de si, jamais la case 8", () => {
    const c5 = scaleBoxes(C, scale("major"), true)[4];
    expect(c5.cells!.has(cellKey(2, 4))).toBe(true);
    const g4 = scaleBoxes(G, scale("major"), true)[3];
    expect(g4.cells!.has(cellKey(1, 13))).toBe(true);
    expect([...g4.cells!].some((k) => k.endsWith(":8"))).toBe(false);
  });

  test("une position 2/2 n'est proposée que si elle est complète sur un manche de 22 cases (sauf les notes sous le mi grave à vide)", () => {
    for (const f of SEVEN)
      for (const k of KEYS)
        scaleBoxes(k, f, true).forEach((b) => {
          if (!hasFullSecond(b, 22)) return;
          const w = boxVariant(b, 1);
          const d = w.min > b.min ? 12 : -12;
          const have = new Set(cellsOf(w).map(midiOf));
          cellsOf(b).map(midiOf).map((m) => m + d).filter((m) => m >= TUNING[5]).forEach((m) => expect(have.has(m)).toBe(true));
          expect(w.max).toBeLessThanOrEqual(22);
          expect(w.min).toBeGreaterThanOrEqual(0);
        });
  });
});

describe("Écouter : le chemin joué", () => {
  test("C majeur sans position : de do à do une octave au-dessus, chaque note jouée là où elle s'allume", () => {
    const path = playbackPath(C, scale("major"), true, null);
    expect(path.map((p) => p.midi - path[0].midi)).toEqual([0, 2, 4, 5, 7, 9, 11, 12]);
    expect(pcOf(path[0].midi)).toBe(C);
    path.forEach((p) => expect(TUNING[p.loc!.string] + p.loc!.fret).toBe(p.midi));
  });

  test("dans une position, toutes les notes jouées sont dans la position, de la tonique la plus grave à l'octave", () => {
    for (const f of SEVEN)
      for (const k of KEYS)
        scaleBoxes(k, f, true).forEach((b) => {
          const path = playbackPath(k, f, true, b);
          expect(path.length).toBeGreaterThanOrEqual(2);
          expect(pcOf(path[0].midi)).toBe(k);
          path.forEach((p) => expect(b.cells!.has(cellKey(p.loc!.string, p.loc!.fret))).toBe(true));
        });
  });

  test("arpège de Cmaj7 : les notes de l'accord dans l'ordre, do mi sol si", () => {
    const path = playbackPath(C, chord("maj7"), false, null);
    expect(path.map((p) => pcOf(p.midi))).toEqual([C, E, G, B]);
  });
});
