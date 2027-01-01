import { BROKEN_PATTERNS, exerciseAllowed, fittingExercise, INTERVAL_IDS, INTERVAL_SCALES, intervalScale, sameNotesAsMajor } from "./exercises";
import { SCALES, TUNING, pcOf } from "./theory";
import {
  beatStart,
  brokenMotif,
  countIn,
  groupCells,
  nextPassTempo,
  positionSteps,
  practicePlan, placeKey, routeKey,
  tapTarget,
  type PracticeChoice,
} from "./practicePlan";

const scale = (id: string) => SCALES.find((s) => s.id === id)!;
const LOWEST = Math.min(...TUNING); // le Mi grave à vide
const KEYS = Array.from({ length: 12 }, (_, i) => i);

function choice(over: Partial<PracticeChoice> = {}): PracticeChoice {
  return {
    rootPc: 0,
    formula: scale("major"),
    subject: "scale",
    exerciseId: "scale",
    startOnRoot: false,
    brokenOffsets: undefined,
    repeat: false,
    position: 0,
    variants: [],
    horizontal: false,
    setIdx: 0,
    stringCount: null,
    extent: "octave",
    pairStyle: "up",
    berthaForm: "dominant",
    arpType: "maj7",
    arpShape: 0,
    arpVariant: 0,
    chainFrom: null,
    triadFrom: 1,
    arpKind: "shapes",
    arpTriad: "maj",
    interval: 5,
    intervalFret: 5,
    passage: "pair",
    passageFrom: 0,
    zigzagFrom: 0,
    zigzagCount: 0,
    fretCount: 22,
    ...over,
  };
}

const pcsOf = (steps: { midi: number }[]) => new Set(steps.map((s) => pcOf(s.midi)));
const frets = (steps: { loc: { fret: number } | null }[]) => steps.flatMap((s) => (s.loc ? [s.loc.fret] : []));

describe("Gammes brisées : le motif joué", () => {
  test("par 3, motif perso pas encore tapé : « 123 · 234 · 345 » joue en attendant", () => {
    expect(brokenMotif({ subject: "scale", exerciseId: "broken", brokenId: "custom", brokenSize: 3, custom: [] })).toEqual([0, 1, 2]);
  });
  test("par 4, motif perso pas encore tapé : « 1234 · 2345 » joue en attendant", () => {
    expect(brokenMotif({ subject: "scale", exerciseId: "broken", brokenId: "custom", brokenSize: 4, custom: [] })).toEqual([0, 1, 2, 3]);
  });
  test("motif perso tapé (1-3-2) : c'est lui qui joue", () => {
    expect(brokenMotif({ subject: "scale", exerciseId: "broken", brokenId: "custom", brokenSize: 3, custom: [0, 2, 1] })).toEqual([0, 2, 1]);
  });
  test("chaque motif de la liste joue tel quel", () => {
    for (const b of BROKEN_PATTERNS)
      expect(brokenMotif({ subject: "scale", exerciseId: "broken", brokenId: b.id, brokenSize: b.offsets.length === 4 ? 4 : 3, custom: [] })).toEqual(b.offsets);
  });
  test("pas de motif hors des gammes brisées (tierces, arpèges, paires)", () => {
    expect(brokenMotif({ subject: "scale", exerciseId: "thirds", brokenId: "p3", brokenSize: 3, custom: [] })).toBeUndefined();
    expect(brokenMotif({ subject: "arp", exerciseId: "broken", brokenId: "p3", brokenSize: 3, custom: [] })).toBeUndefined();
  });
});

describe("Montée & descente de gamme sur une position", () => {
  test("C majeure, position 1 : les notes de C majeure, sans sortir de la position", () => {
    const p = practicePlan(choice());
    expect(p.sequence.length).toBeGreaterThan(10);
    expect([...pcsOf(p.sequence)].sort((a, b) => a - b)).toEqual([0, 2, 4, 5, 7, 9, 11]);
    for (const f of frets(p.sequence)) {
      expect(f).toBeGreaterThanOrEqual(p.positionWindow.min);
      expect(f).toBeLessThanOrEqual(p.positionWindow.max);
    }
  });
  test.each(["major", "minor", "pentamin", "dorian"])("%s, 12 tonalités × toutes les positions : jouable, dans la gamme et dans la position", (id) => {
    const f = scale(id);
    for (const k of KEYS) {
      const pcs = new Set(f.intervals.map((i) => pcOf(k + i.semi)));
      const n = practicePlan(choice({ rootPc: k, formula: f })).boxes.length;
      for (let pos = 0; pos < n; pos++) {
        const p = practicePlan(choice({ rootPc: k, formula: f, position: pos }));
        expect(p.sequence.length).toBeGreaterThan(0);
        for (const st of p.sequence) expect(pcs.has(pcOf(st.midi))).toBe(true);
        for (const fr of frets(p.sequence)) {
          expect(fr).toBeGreaterThanOrEqual(p.positionWindow.min);
          expect(fr).toBeLessThanOrEqual(p.positionWindow.max);
        }
      }
    }
  });
  test("la 2/2 d'une position (l'octave au-dessus) reprend toutes les notes de la 1/2, une octave plus haut (ou plus bas, vers le sillet, quand la 1/2 est haute : sauf ce qui passerait sous le Mi grave à vide)", () => {
    for (const k of KEYS) {
      const p = practicePlan(choice({ rootPc: k }));
      p.hasSecond.forEach((ok, pos) => {
        if (!ok) return;
        const low = practicePlan(choice({ rootPc: k, position: pos }));
        const high = practicePlan(choice({ rootPc: k, position: pos, variants: Array.from({ length: pos + 1 }, (_, i) => (i === pos ? 1 : 0)) }));
        expect(high.variant).toBe(1);
        const shift = high.positionWindow.min > low.positionWindow.min ? 12 : -12;
        expect(Math.abs(high.positionWindow.min - low.positionWindow.min)).toBeGreaterThanOrEqual(8);
        const other = new Set(high.sequence.map((s) => s.midi));
        for (const s of low.sequence) if (s.midi + shift >= LOWEST) expect(other.has(s.midi + shift)).toBe(true);
      });
    }
  });
  test("une position qui n'existe plus (gamme plus courte) : on reste sur la dernière", () => {
    const p = practicePlan(choice({ formula: scale("pentamin"), position: 40 }));
    expect(p.pos).toBe(p.boxes.length - 1);
  });
});

describe("Arpèges, paires de triades, triade sur 2 cordes", () => {
  test("arpège ∆7 de C : C, E, G et B, les quatre", () => {
    for (let shape = 0; shape < 5; shape++) {
      const p = practicePlan(choice({ subject: "arp", arpType: "maj7", arpShape: shape }));
      expect([...pcsOf(p.sequence)].sort((a, b) => a - b)).toEqual([0, 4, 7, 11]);
      expect(p.rhythmId).toBe("sevenths");
    }
  });
  test("arpège Ø de A : A, C, Eb et G", () => {
    const p = practicePlan(choice({ subject: "arp", arpType: "m7b5", rootPc: 9 }));
    expect([...pcsOf(p.sequence)].sort((a, b) => a - b)).toEqual([0, 3, 7, 9]);
  });
  test("paires de triades en C : les triades de F et de G, en triolets", () => {
    const p = practicePlan(choice({ subject: "pairs" }));
    expect(p.sequence.length).toBeGreaterThan(0);
    for (const pc of pcsOf(p.sequence)) expect([5, 9, 0, 7, 11, 2]).toContain(pc);
    expect(p.rhythmId).toBe("triads");
  });
  test("triade de C en octaves : C, E, G seulement, en triolets", () => {
    const p = practicePlan(choice({ subject: "arp", horizontal: true, arpKind: "twoStrings" }));
    expect(p.twoStrings).toBe(true);
    expect([...pcsOf(p.sequence)].sort((a, b) => a - b)).toEqual([0, 4, 7]);
    expect(p.rhythmId).toBe("triads");
  });
  test("triade en octaves, départ tierce : E, G, C, montée puis la même descente", () => {
    const p = practicePlan(choice({ subject: "arp", horizontal: true, arpKind: "twoStrings", triadFrom: 3 }));
    expect(p.sequence.slice(0, 3).map((s) => pcOf(s.midi))).toEqual([4, 7, 0]);
    expect(p.sequence).toHaveLength(18);
    expect(p.sequence.map((s) => s.midi)).toEqual(p.sequence.map((s) => s.midi).reverse());
  });
  test("triade diminuée de B en octaves : B, D, F", () => {
    const p = practicePlan(choice({ subject: "arp", horizontal: true, arpKind: "twoStrings", arpTriad: "dim", rootPc: 11 }));
    expect([...pcsOf(p.sequence)].sort((a, b) => a - b)).toEqual([2, 5, 11]);
  });
  test("enchaînement d'arpèges : 12 notes à la montée, les mêmes à la descente, 4 par temps ; le départ choisi reste quand la tonalité ou l'accord change", () => {
    const chain = (over: Partial<PracticeChoice>) => practicePlan(choice({ subject: "arp", horizontal: true, ...over }));
    const p = chain({ chainFrom: 7 });
    expect(p.sequence).toHaveLength(24);
    expect(p.sequence.map((s) => s.midi)).toEqual(p.sequence.map((s) => s.midi).reverse());
    expect(p.rhythmId).toBe("sevenths");
    for (const arpType of ["maj7", "dom7", "m7", "m7b5", "dim7"] as const) for (let rootPc = 0; rootPc < 12; rootPc++) for (const num of [1, 3, 5, 7]) {
      const q = chain({ arpType, rootPc, chainFrom: num });
      expect(q.chains[q.chainI].num).toBe(num);
      expect(chain({ arpType, rootPc, chainFrom: num + 10 }).chainI).toBeGreaterThanOrEqual(q.chainI);
    }
    expect(chain({}).chainI).toBe(0); // sans choix : le départ le plus bas sur le manche
  });
});

describe("Exercices horizontaux", () => {
  test("tierces de C sur 2 cordes, tout le manche : les notes remontent le manche", () => {
    const p = practicePlan(choice({ exerciseId: "thirds", horizontal: true, extent: "all" }));
    const fr = frets(p.sequence);
    expect(Math.max(...fr) - Math.min(...fr)).toBeGreaterThan(8);
    for (const st of p.sequence) expect(p.stringSets[p.setI].strings).toContain(st.loc!.string);
  });
  test("un jeu de cordes qui n'existe pas pour cet exercice : on prend le dernier", () => {
    const p = practicePlan(choice({ exerciseId: "thirds", horizontal: true, setIdx: 99 }));
    expect(p.setI).toBe(p.stringSets.length - 1);
  });
});

describe("Le groupe entouré sur le manche", () => {
  const seq = Array.from({ length: 9 }, (_, i) => ({ midi: 60 + i, loc: { string: 0, fret: i } }));
  test("en jouant la 5e note d'un exercice par 3 : le groupe des notes 4 à 6", () => {
    expect([...groupCells(seq, 3, 4, null)!]).toEqual(["0:3", "0:4", "0:5"]);
  });
  test("pendant le décompte : le premier groupe", () => {
    expect([...groupCells(seq, 3, null, 2)!]).toEqual(["0:0", "0:1", "0:2"]);
  });
  test("une note à la fois (gamme) ou à l'arrêt : rien d'entouré", () => {
    expect(groupCells(seq, 1, 4, null)).toBeNull();
    expect(groupCells(seq, 3, null, null)).toBeNull();
  });
});

describe("Le décompte", () => {
  test("réglé à aucun : on part tout de suite", () => {
    expect(countIn(0, 100, 4)).toEqual({ beats: 0, offset: 0 });
  });
  test("deux mesures en 4/4 : 8 temps", () => {
    expect(countIn(2, 100, 4)).toEqual({ beats: 8, offset: 0 });
  });
  test("une mesure en 4/4 à 100 : « 1, 2, 3, 4 »", () => {
    expect(countIn(1, 100, 4)).toEqual({ beats: 4, offset: 0 });
  });
  test("une mesure en 4/4 sous 70 : la demi-mesure « 3, 4 »", () => {
    expect(countIn(1, 60, 4)).toEqual({ beats: 2, offset: 2 });
  });
  test("en 3/4 lent : toute la mesure", () => {
    expect(countIn(1, 60, 3)).toEqual({ beats: 3, offset: 0 });
  });
});

describe("Pause et note touchée", () => {
  test("pause sur la 7e note, 4 notes par temps : on repartira du début du temps (5e note)", () => {
    expect(beatStart(6, 4, 32)).toBe(4);
  });
  test("triolets : la 6e note repart de la 4e", () => {
    expect(beatStart(5, 3, 24)).toBe(3);
  });
  test("jamais au-delà de la dernière note", () => {
    expect(beatStart(40, 4, 10)).toBe(9);
  });
  const seq = [0, 2, 4, 2, 0].map((f, i) => ({ midi: 60 + f, loc: { string: 1, fret: f + i * 0 } }));
  test("une note touchée sur le manche : sa prochaine occurrence après la note en cours", () => {
    expect(tapTarget(seq, 1, 2, 1)).toBe(3);
    expect(tapTarget(seq, 1, 0, 0)).toBe(4);
  });
  test("après la dernière occurrence : on revient à la première", () => {
    expect(tapTarget(seq, 1, 2, 3)).toBe(1);
  });
  test("une note hors de l'exercice : aucune place", () => {
    expect(tapTarget(seq, 3, 7, null)).toBe(-1);
  });
});

describe("Les flèches de position", () => {
  test("C majeure : les positions dans l'ordre du manche, les 2/2 après la 5e quand elles tiennent", () => {
    const p = practicePlan(choice());
    const steps = positionSteps(p.boxes, p.hasSecond);
    const at = steps.map((s) => s.at);
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(steps.filter((s) => s.v === 0)).toHaveLength(p.boxes.length);
    expect(steps.filter((s) => s.v === 1)).toHaveLength(p.hasSecond.filter(Boolean).length);
  });
});

describe("Le tempo qui monte (entraîneur de vitesse)", () => {
  test("de 80, par pas de 4 : 84, 88… jusqu'au plafond, puis on s'arrête", () => {
    expect(nextPassTempo(80, 1, 4, 100)).toBe(84);
    expect(nextPassTempo(80, 2, 4, 100)).toBe(88);
    expect(nextPassTempo(80, 5, 4, 100)).toBe(100);
    expect(nextPassTempo(80, 6, 4, 100)).toBeNull();
  });
});

describe("Intervalles : ni gamme ni tonalité (FS-11)", () => {
  const KEYLESS = (over: Partial<PracticeChoice>) => practicePlan(choice({ subject: "intervals", interval: 9, ...over }));
  test("changer de tonalité ou de gamme ne change rien à l’exercice", () => {
    const want = KEYLESS({}).sequence;
    expect(want.length).toBeGreaterThan(0);
    for (const f of SCALES) for (const rootPc of KEYS) expect(KEYLESS({ formula: f, rootPc }).sequence).toEqual(want);
  });
  test("sur une position : la case choisie, ramenée au manche quand l’intervalle n’y tient pas", () => {
    expect(KEYLESS({ intervalFret: 5 }).sequence[0].loc).toEqual({ string: 5, fret: 5 });
    const p = KEYLESS({ interval: 1, intervalFret: 1 }); // la seconde mineure revient 4 cases en arrière
    expect(p.sequence[0].loc).toEqual({ string: 5, fret: 5 });
    expect(Math.min(...frets(p.sequence))).toBe(1);
  });
});

describe("Gamme par intervalles : de la seconde à l’octave (FS-11)", () => {
  const SEVEN = SCALES.filter((s) => s.intervals.length === 7 && !s.special);
  const GAPS = [["seconds", 1], ["thirds", 2], ["fourths", 3], ["fifths", 4], ["sixths", 5], ["seventh", 6], ["octaves", 7]] as const;
  const names = (seq: { midi: number }[]) => seq.map((s) => ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"][pcOf(s.midi)]);

  test("G majeur en quartes : G–C, A–D, B–E, C–F♯ (maquette)", () => {
    const p = practicePlan(choice({ rootPc: 7, exerciseId: "fourths", startOnRoot: true }));
    expect(names(p.sequence).slice(0, 8)).toEqual(["G", "C", "A", "D", "B", "E", "C", "F#"]);
  });

  test("les sept intervalles sont proposés dans l’ordre, de la seconde à l’octave", () => {
    expect([...INTERVAL_IDS]).toEqual(GAPS.map(([id]) => id));
  });

  test("C majeur depuis la tonique : secondes C–D, tierces C–E, quintes C–G, septièmes C–B", () => {
    const first = (exerciseId: (typeof INTERVAL_IDS)[number]) => names(practicePlan(choice({ exerciseId, startOnRoot: true })).sequence).slice(0, 4).join(" ");
    expect([first("seconds"), first("thirds"), first("fifths"), first("seventh")]).toEqual(["C D D E", "C E D F", "C G D A", "C B D C"]);
  });

  test("le long du manche : secondes, tierces et quintes sur deux cordes voisines, septièmes en sautant une corde", () => {
    for (const [id, gap] of GAPS) expect(practicePlan(choice({ exerciseId: id, horizontal: true })).stringSets).toHaveLength(gap <= 4 ? 5 : 4);
  });

  test("C majeur le long du manche : les quartes sur deux cordes voisines, les sixtes et les octaves en sautant une corde", () => {
    const sets = (id: "fourths" | "sixths" | "octaves") => practicePlan(choice({ exerciseId: id, horizontal: true })).stringSets.map((s) => s.strings);
    expect(sets("fourths")).toEqual([[5, 4], [4, 3], [3, 2], [2, 1], [1, 0]]);
    expect(sets("sixths")).toEqual([[5, 3], [4, 2], [3, 1], [2, 0]]);
    expect(sets("octaves")).toEqual([[5, 3], [4, 2], [3, 1], [2, 0]]);
  });

  test("C majeur, sixtes sur Sol et Mi aigu : C–A en cases 5 et 5, D–B en 7 et 7, E–C en 9 et 8", () => {
    const p = practicePlan(choice({ exerciseId: "sixths", horizontal: true, setIdx: 3 }));
    expect(frets(p.sequence).slice(0, 6)).toEqual([5, 5, 7, 7, 9, 8]);
  });

  test("toutes les gammes de 7 notes × 12 tonalités × 5 positions : chaque paire a le bon écart, la position a toujours quelque chose à jouer", () => {
    for (const f of SEVEN)
      for (const k of KEYS)
        for (const [id, gap] of GAPS)
          for (const startOnRoot of [false, true])
            for (let position = 0; position < 5; position++) {
              const p = practicePlan(choice({ rootPc: k, formula: f, exerciseId: id, startOnRoot, position }));
              if (p.sequence.length < 4) throw new Error(`${f.id} ${k} ${id} position ${position + 1} : rien à jouer`);
              const semis = f.intervals.map((i) => i.semi);
              const degree = (m: number) => Math.floor((m - k) / 12) * 7 + semis.indexOf(pcOf(m - k));
              for (let i = 0; i < p.sequence.length; i += 2)
                if (Math.abs(degree(p.sequence[i + 1].midi) - degree(p.sequence[i].midi)) !== gap) throw new Error(`${f.id} ${k} ${id} : paire ${i / 2}`);
            }
  });

  test("le long du manche, toutes les gammes de 7 notes × 12 tonalités × jeux de cordes : les deux notes tiennent sous la main (4 cases d’écart au plus)", () => {
    for (const f of SEVEN)
      for (const k of KEYS)
        for (const [id] of GAPS)
          for (const extent of ["octave", "two", "all"] as const) {
            const n = practicePlan(choice({ exerciseId: id, horizontal: true })).stringSets.length;
            for (let setIdx = 0; setIdx < n; setIdx++) {
              const seq = practicePlan(choice({ rootPc: k, formula: f, exerciseId: id, horizontal: true, setIdx, extent })).sequence;
              if (!seq.length) throw new Error(`${f.id} ${k} ${id} jeu ${setIdx} : rien à jouer`);
              const fr = frets(seq);
              for (let i = 0; i < fr.length; i += 2) if (Math.abs(fr[i] - fr[i + 1]) > 4) throw new Error(`${f.id} ${k} ${id} jeu ${setIdx} : cases ${fr[i]} et ${fr[i + 1]}`);
            }
          }
  });
});

describe("L’exercice joué quand la gamme ne s’y prête pas", () => {
  test("Gamme par triades puis penta : la gamme seule en position, les tierces le long du manche ; de retour en majeur, les triades reviennent", () => {
    expect(fittingExercise("triads", scale("pentamin"), false)).toBe("scale");
    expect(fittingExercise("triads", scale("pentamin"), true)).toBe("thirds");
    expect(fittingExercise("triads", scale("major"), true)).toBe("triads");
  });
  test("Gamme sur une corde : va avec toutes les gammes, penta et chromatique comprises", () => {
    for (const f of SCALES) expect(fittingExercise("string", f, true)).toBe("string");
  });
  test("Gamme sur une corde : la corde de Mi grave d’abord, puis les 6 cordes au choix ; tout l’exercice sur la corde choisie", () => {
    for (let setIdx = 0; setIdx < 6; setIdx++) {
      const p = practicePlan(choice({ exerciseId: "string", horizontal: true, setIdx }));
      expect(p.stringSets.map((s) => s.strings)).toEqual([[5], [4], [3], [2], [1], [0]]);
      expect(new Set(p.sequence.map((s) => s.loc!.string))).toEqual(new Set([5 - setIdx]));
    }
  });
});

describe("Gamme par intervalles : trois gammes suffisent", () => {
  const pcs = (root: number, id: string) => scale(id).intervals.map((i) => pcOf(root + i.semi)).sort((a, b) => a - b);

  test("un mode ou une mineure naturelle ouvre sur sa majeure : D dorien et A mineur naturel donnent C majeur", () => {
    expect(intervalScale(2, "dorian")).toEqual({ rootPc: 0, scaleId: "major" });
    expect(intervalScale(9, "minor")).toEqual({ rootPc: 0, scaleId: "major" });
    expect(intervalScale(9, "pentamin")).toEqual({ rootPc: 0, scaleId: "major" });
  });

  test("majeure, mineure harmonique et mineure mélodique restent telles quelles", () => {
    for (const id of INTERVAL_SCALES) for (const k of KEYS) expect(intervalScale(k, id)).toEqual({ rootPc: k, scaleId: id });
  });

  test("toutes les gammes de 7 notes × 12 tonalités : exactement les mêmes notes qu’avant", () => {
    for (const f of SCALES.filter((x) => x.intervals.length === 7))
      for (const k of KEYS) {
        const to = intervalScale(k, f.id);
        expect(pcs(to.rootPc, to.scaleId)).toEqual(pcs(k, f.id));
      }
  });

  test("toutes les gammes, pentas et spéciales comprises, ouvrent sur une gamme où l’exercice se joue", () => {
    for (const f of SCALES) for (const k of KEYS) for (const id of INTERVAL_IDS) expect(exerciseAllowed(id, scale(intervalScale(k, f.id).scaleId))).toBe(true);
  });

  test("les gammes qui ont les mêmes notes que C majeur : D dorien, E phrygien, F lydien, G mixolydien, A mineur naturel, B locrien", () => {
    expect(sameNotesAsMajor(0).map((x) => [x.rootPc, x.scaleId])).toEqual([[2, "dorian"], [4, "phrygian"], [5, "lydian"], [7, "mixolydian"], [9, "minor"], [11, "locrian"]]);
  });
});

describe("Trouver les passages : la paire de positions choisie (FS-114)", () => {
  const plan = (over: Partial<PracticeChoice>) => practicePlan(choice({ subject: "passages", ...over }));
  test("au départ : positions 1 et 2 ; elles restent quand on change de tonalité", () => {
    for (const rootPc of KEYS) expect(plan({ rootPc }).line!.boxes.map((b) => b.pos + 1)).toEqual([1, 2]);
  });
  test("chaque paire proposée par les flèches se retrouve par son numéro", () => {
    for (const rootPc of KEYS) {
      const { routes } = plan({ rootPc });
      routes.forEach((_, i) => expect(plan({ rootPc, passageFrom: routeKey(routes, i) }).routeAt).toBe(i));
    }
  });
  test("une paire qui n’a pas de deuxième place dans la nouvelle tonalité revient à la première", () => {
    for (const rootPc of KEYS) for (let from = 5; from < 10; from++) expect(plan({ rootPc, passageFrom: from }).line!.boxes[0].pos).toBe(from - 5);
  });
  test("tout le manche : les notes de la route ; rien à jouer là où elle ne tient pas", () => {
    expect(plan({ rootPc: 8, passage: "4-5", repeat: true }).sequence).toHaveLength(40);
    expect(plan({ rootPc: 6, passage: "4-5", fretCount: 20 }).sequence).toEqual([]);
  });
});

describe("Gamme en zigzag : le départ choisi (FS-113)", () => {
  const plan = (over: Partial<PracticeChoice>) => practicePlan(choice({ subject: "zigzag", ...over }));
  test("au départ : la position 1, dans toutes les tonalités", () => {
    for (const rootPc of KEYS) {
      const p = plan({ rootPc });
      expect(p.line!.boxes[0].pos).toBe(0);
      expect(p.sequence).toBe(p.line!.steps);
    }
  });
  test("chaque départ proposé par les flèches se retrouve par son numéro, sur toutes les gammes", () => {
    for (const formula of SCALES)
      for (const rootPc of KEYS) {
        const { starts } = plan({ rootPc, formula });
        starts.forEach((_, i) => expect(plan({ rootPc, formula, zigzagFrom: placeKey(starts, i) }).startAt).toBe(i));
      }
  });
  test("une position qui n’existe pas dans la gamme choisie ouvre sur un départ qui se joue", () => {
    for (const formula of SCALES) for (const rootPc of KEYS) for (let from = 0; from < 15; from++) expect(plan({ rootPc, formula, zigzagFrom: from }).sequence.length).toBeGreaterThan(20);
  });
});
