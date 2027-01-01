// Progressions, degrés de la tonalité, notes guides, shells, modes, paires de triades : les règles d'harmonie.
import { ALL_PROGRESSIONS, QUALITIES, progressionChords, progressionVoicings, voicingOf } from "@/src/music/progressions";
import { GUIDE_PROGS, guideChords, guideProgById, lineNotes, movesOf, moveTag, positionNotes, twoStringVoicings, twoStringZones } from "@/src/music/guides";
import { BASSES, degreeChords, degreeVoicing, keyVoicings, swapDegree, fnOfDegree, commonPcs } from "@/src/music/harmony";
import { MODES_BRIGHT, MODES_SCALE, RELATIVE, changedDegrees, formulaOf, modeById, modeRootOf, runOf, tonicLine } from "@/src/music/modes";
import { SHELL_QUALITIES, firstShell, progressionShells, rhythmPlan, twelveKeys, type ShellQuality } from "@/src/music/shells";
import { pairRoots, pairTriads, pairSequence } from "@/src/music/triadPairs";
import { SCALES, TUNING, pcOf, scaleBoxes } from "@/src/music/theory";

const KEYS = [...Array(12).keys()];
const MAJOR = SCALES.find((s) => s.id === "major")!;
const majorPcs = (k: number) => new Set([0, 2, 4, 5, 7, 9, 11].map((s) => pcOf(k + s)));
const pcAt = (n: { string: number; fret: number }) => pcOf(TUNING[n.string] + n.fret);

// Chiffrage romain → demi-tons au-dessus de la tonique (I = 0 … VII = 11, ♭ = un demi-ton plus bas)
const ROMAN: Record<string, number> = { I: 0, II: 2, III: 4, IV: 5, V: 7, VI: 9, VII: 11 };
function romanOf(r: string): { semi: number; minor: boolean } {
  const m = r.match(/^(♭?)([iIvV]+)/)!;
  const base = m[2];
  return { semi: pcOf(ROMAN[base.toUpperCase()] - (m[1] ? 1 : 0)), minor: base === base.toLowerCase() };
}

describe("Progressions (Explorer › Progressions)", () => {
  test("le chiffrage romain correspond à l'accord : degré, et minuscule = accord mineur", () => {
    for (const c of ALL_PROGRESSIONS) {
      const tonic = c.minor ? 9 : 0; // les progressions mineures se chiffrent depuis le vi de la majeure
      c.steps.forEach(([semi, tri, , roman]) => {
        const r = romanOf(roman);
        expect(`${c.id} ${roman} : ${pcOf(semi - tonic)}`).toBe(`${c.id} ${roman} : ${r.semi}`);
        expect(`${c.id} ${roman} : ${tri.startsWith("m") || tri === "°"}`).toBe(`${c.id} ${roman} : ${r.minor}`);
      });
    }
  });

  test("l'accord à 4 sons prolonge la triade (mêmes 3 notes, plus la 7e) ; le blues garde ses 7 même en triades", () => {
    for (const c of ALL_PROGRESSIONS)
      c.steps.forEach(([, tri, four]) => {
        expect(QUALITIES[four]).toHaveLength(4);
        if (c.id === "blues") expect(tri).toBe("7");
        else expect(QUALITIES[four].slice(0, 3)).toEqual(QUALITIES[tri]);
      });
  });

  test("progressions modales : chaque accord est contenu dans la gamme à jouer dessus", () => {
    for (const c of ALL_PROGRESSIONS.filter((x) => x.modal))
      for (const k of KEYS)
        progressionChords(c, k, "four").forEach((ch, i) => {
          const sc = c.modal!.scales[i];
          const scale = new Set(sc.steps.map((s) => pcOf(k + sc.root + s)));
          ch.pcs.forEach((p) => expect(scale.has(p)).toBe(true));
        });
  });

  test("accords simples : basse = tonique sur la corde de Mi ou de La, toutes les notes de l'accord, rien d'autre", () => {
    for (const c of ALL_PROGRESSIONS)
      for (const k of KEYS)
        progressionChords(c, k, "simple").forEach((ch) => {
          const v = voicingOf(ch, "simple", k, 0);
          const lowest = [...v.notes].sort((a, b) => b.string - a.string)[0];
          expect([5, 4]).toContain(lowest.string);
          expect(pcAt(lowest)).toBe(ch.root);
          expect(new Set(v.notes.map(pcAt))).toEqual(new Set(ch.pcs));
        });
  });

  test("triades en position : 3 cordes voisines, les 3 notes de l'accord, dans les 5 positions et les 12 tonalités", () => {
    for (const c of ALL_PROGRESSIONS)
      for (const k of KEYS)
        for (let pos = 0; pos < 5; pos++)
          progressionVoicings(progressionChords(c, k, "triads"), "triads", k, pos).forEach((v, i) => {
            const ch = progressionChords(c, k, "triads")[i];
            expect(v.notes).toHaveLength(3);
            const strings = v.notes.map((n) => n.string).sort();
            expect(strings[2] - strings[0]).toBe(2);
            // 3 notes différentes de l'accord, dont la tonique (un accord de 7 du blues en garde 3 sur 4)
            const pcs = new Set(v.notes.map(pcAt));
            expect(pcs.size).toBe(3);
            pcs.forEach((p) => expect(ch.pcs).toContain(p));
            if (ch.pcs.length === 3) expect(pcs).toEqual(new Set(ch.pcs));
          });
  });

  test("accords à 4 sons en position : une note par corde, les 4 notes de l'accord, 4 cases au plus", () => {
    for (const c of ALL_PROGRESSIONS)
      for (const k of KEYS)
        for (let pos = 0; pos < 5; pos++) {
          const chords = progressionChords(c, k, "four");
          progressionVoicings(chords, "four", k, pos).forEach((v, i) => {
            const where = `${c.id} en ${k}, position ${pos + 1}, accord ${i + 1}`;
            if (v.notes.length !== 4) throw new Error(`${where} : ${v.notes.length} notes`);
            expect(new Set(v.notes.map((n) => n.string)).size).toBe(4);
            expect(new Set(v.notes.map(pcAt))).toEqual(new Set(chords[i].pcs));
            const fretted = v.notes.map((n) => n.fret).filter((f) => f > 0);
            expect(Math.max(...fretted) - Math.min(...fretted)).toBeLessThanOrEqual(3);
          });
        }
  });
});

describe("Les degrés de la tonalité (Harmonie)", () => {
  test("I∆ IIm7 IIIm7 IV∆ V7 VIm7 VIIø : les 7 accords n'utilisent que les notes de la gamme", () => {
    for (const k of KEYS) {
      const chords = degreeChords(k);
      expect(chords.map((c) => c.quality)).toEqual(["∆7", "m7", "m7", "∆7", "7", "m7", "ø"]);
      chords.forEach((c) => c.pcs.forEach((p) => expect(majorPcs(k).has(p)).toBe(true)));
    }
  });

  test("fonctions : tonique I iii vi, sous-dominante ii IV, dominante V viiø ; un accord se remplace par un autre de même fonction", () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(fnOfDegree)).toEqual(["T", "SD", "T", "SD", "D", "T", "D"]);
    for (let d = 0; d < 7; d++) expect(fnOfDegree(swapDegree(d))).toBe(fnOfDegree(d));
    // VIm7 relatif de I∆ : 3 notes communes ; VIIø = V7 sans sa fondamentale : 3 notes communes
    const c = degreeChords(0);
    expect(commonPcs(c[0], c[5])).toHaveLength(3);
    expect(commonPcs(c[4], c[6])).toHaveLength(3);
  });

  test("formes à 4 sons sur les cordes 6, 5 et 4 : tonique à la basse, les 4 notes, pas de corde à vide, dans les 12 tonalités", () => {
    for (const k of KEYS)
      for (const bass of BASSES)
        degreeChords(k).forEach((ch) => {
          const v = degreeVoicing(ch, bass);
          const low = [...v.notes].sort((a, b) => b.string - a.string)[0];
          expect(low.string).toBe(bass - 1);
          expect(pcAt(low)).toBe(ch.root);
          expect(new Set(v.notes.map(pcAt))).toEqual(new Set(ch.pcs));
          v.notes.forEach((n) => expect(n.fret).toBeGreaterThanOrEqual(1));
        });
  });

  test("« dans une zone » : les 7 accords restent sous la main (au plus la case 15)", () => {
    for (const k of KEYS)
      for (const bass of BASSES) keyVoicings(degreeChords(k), bass, "zone").forEach((v) => expect(v.max).toBeLessThanOrEqual(15));
  });
});

describe("Notes guides (3ce et 7e)", () => {
  // These go down chord after chord (seven fifths in a row, for the cycle): the hand has to climb back once a turn.
  const climbs = (id: string) => id === "andalusian" || id === "cycle";
  const all = () => GUIDE_PROGS.flatMap((p) => KEYS.map((k) => ({ p, k, chords: guideChords(p, k) })));

  test("la 3ce et la 7e de chaque accord : ∆7 = 3 et 7, m7 = ♭3 et ♭7, 7 = 3 et ♭7, ø = ♭3 et ♭7", () => {
    const expected: Record<string, [number, number]> = { "∆7": [4, 11], m7: [3, 10], "7": [4, 10], ø: [3, 10] };
    for (const { chords } of all())
      chords.forEach((c) => expect([pcOf(c.third - c.root), pcOf(c.seventh - c.root)]).toEqual(expected[c.quality]));
  });

  test("le blues fait 12 mesures : I I I I IV IV I I V IV I V (I7, IV7, V7)", () => {
    const b = guideProgById("blues");
    expect(b.steps.map((s) => s[3])).toEqual(["I7", "IV7", "I7", "I7", "IV7", "IV7", "I7", "I7", "V7", "IV7", "I7", "V7"]);
  });

  test("dans la position : uniquement des 3ces et des 7es, dans les cases demandées", () => {
    for (const { chords } of all())
      chords.forEach((c) =>
        positionNotes(c, 5, 8).forEach((n) => {
          expect(n.fret).toBeGreaterThanOrEqual(5);
          expect(n.fret).toBeLessThanOrEqual(8);
          expect(pcOf(n.midi)).toBe(n.role === "third" ? c.third : c.seventh);
        }),
      );
  });

  test("sur 2 cordes (ré et sol) : une 3ce et une 7e par accord, sur ces deux cordes", () => {
    for (const { chords } of all())
      twoStringVoicings(chords, 5, 12).forEach((pair, i) => {
        expect(pair.map((n) => n.string)).toEqual([3, 2]);
        expect(new Set(pair.map((n) => n.role))).toEqual(new Set(["third", "seventh"]));
        pair.forEach((n) => expect(pcOf(n.midi)).toBe(n.role === "third" ? chords[i].third : chords[i].seventh));
      });
  });

  test("sur 2 cordes : d'un accord au suivant (retour au début compris), la main bouge de 3 cases au plus — 5 pour la cadence andalouse et le cycle des quintes, qui descendent puis remontent", () => {
    for (const { p, k, chords } of all())
      for (const centre of [5, 7]) {
        const v = twoStringVoicings(chords, centre, 12);
        const limit = climbs(p.id) ? 5 : 3;
        v.forEach((pair, i) => {
          const prev = v[(i + v.length - 1) % v.length];
          const move = Math.max(...pair.map((n, j) => Math.abs(n.fret - prev[j].fret)));
          if (move > limit) throw new Error(`${p.id} en ${k} (centre ${centre}), accord ${i + 1} : la main bouge de ${move} cases`);
        });
      }
  });

  test("sur 2 cordes : les deux doigts restent à 3 cases au plus l'un de l'autre, et le premier accord à 4 cases au plus du centre de la position", () => {
    for (const { chords } of all()) {
      const v = twoStringVoicings(chords, 7, 12);
      v.forEach((pair) => expect(Math.abs(pair[0].fret - pair[1].fret)).toBeLessThanOrEqual(3));
      const off = Math.abs((v[0][0].fret + v[0][1].fret) / 2 - 7);
      if (off > 4) throw new Error(`premier accord à ${off} cases du centre : ${chords.map((c) => c.root + c.quality).join(" ")} → ${v.map((p) => p.map((n) => n.fret).join("/")).join("  ")}`);
    }
  });

  test("sur 2 cordes, zones du manche : toutes différentes, de la plus grave à la plus aiguë, au moins 2 par progression", () => {
    for (const { p, k, chords } of all()) {
      const zones = twoStringZones(chords, 17);
      const keys = zones.map((z) => z.voicings.map((pair) => pair.map((n) => n.fret).join("/")).join(" "));
      if (new Set(keys).size !== keys.length) throw new Error(`${p.id} en ${k} : deux zones identiques`);
      expect(zones.length).toBeGreaterThanOrEqual(2);
      zones.slice(1).forEach((z, i) => expect(z.centre).toBeGreaterThan(zones[i].centre));
      zones.forEach((z) => {
        const frets = z.voicings.flat().map((n) => n.fret);
        expect([z.min, z.max]).toEqual([Math.min(...frets), Math.max(...frets)]);
        expect(z.max).toBeLessThanOrEqual(17);
      });
    }
  });

  test("sur 2 cordes, dans chaque zone la main bouge de 3 cases au plus (5 pour la cadence andalouse et le cycle des quintes)", () => {
    for (const { p, k, chords } of all())
      twoStringZones(chords, 17).forEach((z, zi) =>
        z.voicings.forEach((pair, i) => {
          const prev = z.voicings[(i + z.voicings.length - 1) % z.voicings.length];
          const move = Math.max(...pair.map((n, j) => Math.abs(n.fret - prev[j].fret)));
          if (move > (climbs(p.id) ? 5 : 3)) throw new Error(`${p.id} en ${k}, zone ${zi + 1} : la main bouge de ${move} cases`);
        }),
      );
  });

  test("Les bases du rock en E♭ : 2 zones, l'une autour de la case 6, l'autre une demi-octave plus haut", () => {
    const zones = twoStringZones(guideChords(guideProgById("rock"), 3), 17);
    expect(zones).toHaveLength(2);
    expect(Math.round(zones[0].centre)).toBe(6);
    expect(Math.round(zones[1].centre)).toBe(12);
  });

  test("une ligne : une note guide par accord, dans la position, et elle commence sur la 3ce", () => {
    for (const { chords } of all()) {
      const line = lineNotes(chords, 4, 9);
      expect(line[0][0].role).toBe("third");
      line.forEach((n) => {
        expect(n).toHaveLength(1);
        expect(n[0].fret).toBeGreaterThanOrEqual(4);
        expect(n[0].fret).toBeLessThanOrEqual(9);
      });
    }
  });

  test("une ligne sur un cycle de quintes (II–V–I, cycle iii–vi–ii–V–I) : chaque note reste ou glisse d'un ton au plus", () => {
    for (const id of ["251", "cycle"])
      for (const k of KEYS) {
        const line = lineNotes(guideChords(guideProgById(id), k), 4, 9);
        line.slice(1).forEach((n, i) => {
          const jump = Math.abs(n[0].midi - line[i][0].midi);
          if (jump > 2) throw new Error(`${id} en ${k} : saut de ${jump} demi-tons à l'accord ${i + 2}`);
        });
      }
  });

  test("II–V–I : la 7e du II descend d'un demi-ton sur la 3ce du V, la 3ce du II reste et devient la 7e du V", () => {
    const [ii, v] = guideChords(guideProgById("251"), 0); // Dm7 → G7
    const moves = movesOf(ii, v);
    expect(moves[0]).toMatchObject({ fromRole: "third", toRole: "seventh", semis: 0 }); // F reste
    expect(moves[1]).toMatchObject({ fromRole: "seventh", toRole: "third", semis: -1 }); // C → B
    expect([0, -1, 2, -3].map(moveTag)).toEqual(["=", "↓½", "↑1", "↓1½"]);
  });
});

describe("Shell voicings (1-3-7)", () => {
  test("tonique à la basse (Mi ou La), puis la 3ce et la 7e (la 6te des accords 6) ; le ø et le °7 ajoutent leur ♭5 ; dans les 12 tonalités", () => {
    const semis: Record<ShellQuality, number[]> = { "∆7": [0, 4, 11], m7: [0, 3, 10], "7": [0, 4, 10], ø: [0, 3, 6, 10], "6": [0, 4, 9], m6: [0, 3, 9], "°7": [0, 3, 6, 9] };
    expect(SHELL_QUALITIES.every(({ id }) => id in semis)).toBe(true);
    for (const id of Object.keys(semis) as ShellQuality[])
      for (const bass of [6, 5] as const)
        for (const k of KEYS) {
          const s = firstShell(id, bass, k);
          expect(s.ok).toBe(true);
          const low = [...s.notes].sort((a, b) => a.midi - b.midi)[0];
          expect(low.string).toBe(bass - 1);
          expect(pcOf(low.midi)).toBe(k);
          expect(new Set(s.notes.map((n) => pcOf(n.midi - k)))).toEqual(new Set(semis[id]));
          expect(s.max - s.min).toBeLessThanOrEqual(4);
        }
  });

  test("dans une progression, la main reste dans une zone : la tonique ne saute jamais de plus de 5 cases", () => {
    for (const p of GUIDE_PROGS)
      for (const k of KEYS)
        for (const bass of [6, 5] as const) {
          const shells = progressionShells(guideChords(p, k), bass);
          shells.slice(1).forEach((s, i) => {
            const jump = Math.abs(s.rootFret - shells[i].rootFret);
            if (jump > 5) throw new Error(`${p.id} en ${k} (basse ${bass}) : saut de ${jump} cases à l'accord ${i + 2}`);
          });
        }
  });

  test("II–V–I dans les 12 tonalités : cycle des quartes, chaque shell sonne juste (1, 3, 7) et la main ne descend pas sous la case 1", () => {
    const { chords, shells, keys } = twelveKeys();
    expect([...new Set(keys)]).toEqual([0, 5, 10, 3, 8, 1, 6, 11, 4, 9, 2, 7]);
    shells.forEach((s, i) => {
      const c = chords[i];
      const pcs = new Set(s.notes.map((n) => pcOf(n.midi)));
      expect(pcs).toEqual(new Set([c.root, c.third, c.seventh]));
      expect(pcOf([...s.notes].sort((a, b) => a.midi - b.midi)[0].midi)).toBe(c.root);
      expect(s.min).toBeGreaterThanOrEqual(1);
    });
  });

  test("rythmes : charleston = temps 1 et « et » du 2 (swingué : dernier tiers du 2) ; « doublé » = 2 + 2 + 4 temps", () => {
    expect(rhythmPlan(1, "charleston", 1, false)[0].hits.map((h) => h[0])).toEqual([0, 1.5]);
    expect(rhythmPlan(1, "charleston", 1, true)[0].hits[1][0]).toBeCloseTo(1 + 2 / 3);
    expect(rhythmPlan(3, "doubled", 1, false).map((c) => c.beats)).toEqual([2, 2, 4]);
    expect(rhythmPlan(2, "whole", 2, false).map((c) => c.beats)).toEqual([8, 8]);
  });
});

describe("Les modes sur une tonique", () => {
  test("du plus clair au plus sombre, une seule note baisse d'un demi-ton à chaque pas", () => {
    MODES_BRIGHT.slice(1).forEach((m, i) => {
      const prev = MODES_BRIGHT[i];
      const a = formulaOf(prev.id).intervals.map((x) => x.semi);
      const b = formulaOf(m.id).intervals.map((x) => x.semi);
      const diff = b.map((s, j) => s - a[j]).filter((d) => d !== 0);
      expect(diff).toEqual([-1]);
      expect(changedDegrees(prev, m)).toEqual([m.changed]);
    });
  });

  test("l'accord de chaque mode est fait de notes du mode (avec son extension caractéristique)", () => {
    for (const m of MODES_BRIGHT) {
      const scale = new Set(formulaOf(m.id).intervals.map((x) => x.semi));
      m.tones.forEach((t) => expect(scale.has(pcOf(t))).toBe(true));
    }
  });

  test("modes relatifs : en C, D dorien, E phrygien, F lydien, G mixolydien, A éolien, B locrien — les notes de C majeur", () => {
    expect(MODES_SCALE.map((id) => modeRootOf(0, id, "relative"))).toEqual([0, 2, 4, 5, 7, 9, 11]);
    for (const id of MODES_SCALE) {
      const root = RELATIVE[id].semi;
      formulaOf(id).intervals.forEach((x) => expect(majorPcs(0).has(pcOf(root + x.semi))).toBe(true));
    }
    expect(modeRootOf(0, "dorian", "fixed")).toBe(0);
  });

  test("au hasard : les 7 tirages, jamais deux fois le même mode d'affilée", () => {
    let seed = 1;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let n = 0; n < 50; n++) {
      const run = runOf("random", rand);
      expect(run).toHaveLength(7);
      run.slice(1).forEach((m, i) => expect(m.id).not.toBe(run[i].id));
    }
    expect(runOf("scale").map((m) => m.id)).toEqual(MODES_SCALE);
    expect(modeById("dorian").name).toBe("Dorien");
  });

  test("ligne de guitare : part de la tonique la plus grave, monte, descend, revient sur la tonique ; tonique doublée en route", () => {
    const ladder = [55, 57, 59, 60, 62, 64, 65, 67, 69]; // sol la si do ré mi fa sol la
    const line = tonicLine(ladder, 0); // tonique do
    expect(line[0][0]).toBe(60);
    expect(line[line.length - 1]).toEqual([60, 1]);
    expect(Math.max(...line.map(([m]) => m))).toBe(69); // jusqu'en haut de la position
    expect(Math.min(...line.map(([m]) => m))).toBe(55); // et jusqu'en bas
    // une tonique atteinte en route est jouée deux fois de suite, en croches
    const i = line.findIndex(([m], j) => j > 0 && m === 60);
    expect(line[i + 1]).toEqual([60, 0.5]);
  });
});

describe("Paires de triades (IV et V)", () => {
  test("en C : F et G ; chaque triade est majeure, et elles alternent F G F G… dans la position", () => {
    expect(pairRoots(0)).toEqual([5, 7]);
    for (const k of KEYS)
      scaleBoxes(k, MAJOR, true).forEach((box) => {
        const triads = pairTriads(k, box);
        expect(triads.length).toBeGreaterThanOrEqual(4);
        triads.forEach((t, i) => {
          const pcs = t.notes.map((n) => pcOf(n.midi));
          expect(new Set(pcs)).toEqual(new Set([t.rootPc, pcOf(t.rootPc + 4), pcOf(t.rootPc + 7)]));
          if (i) expect(t.first).not.toBe(triads[i - 1].first);
        });
      });
  });

  test("l'exercice monte puis redescend en miroir exact", () => {
    const box = scaleBoxes(0, MAJOR, true)[0];
    const seq = pairSequence(0, box, "up").map((n) => n.midi);
    expect(seq).toEqual([...seq].reverse());
  });
});

