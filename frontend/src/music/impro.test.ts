import { GUIDE_PROGS, guideProgById } from "@/src/music/guides";
import { improCells, improChords, improFrames, modesFor, scaleIn, type ImproChord, type ImproScaleMode } from "@/src/music/impro";
import { improFamilyGroups } from "@/src/music/improProgs";
import { SCALES, TUNING, boxVariant, cellKey, hasFullSecond, pcOf, scaleBoxes, type BoxWindow } from "@/src/music/theory";

const FRETS = 22; // the app's default neck
const MAJOR = SCALES.find((f) => f.id === "major")!;
const G = 7;

/** The positions the Impro screen offers in a key: the major key's, 1/2 and 2/2 (as in ImproScreen). */
function keyPositions(keyPc: number): { name: string; box: BoxWindow }[] {
  const out: { name: string; box: BoxWindow }[] = [];
  scaleBoxes(keyPc, MAJOR, true).forEach((b, p) => {
    out.push({ name: `${p + 1} 1/2`, box: b });
    if (hasFullSecond(b, FRETS)) out.push({ name: `${p + 1} 2/2`, box: boxVariant(b, 1) });
  });
  return out;
}

const shown = (c: ImproChord, mode: ImproScaleMode, all: { min: number; max: number }, curFrame?: BoxWindow, wholeNeck = false) =>
  new Set(improCells(c, null, { mode, targets: "arp", lo: all.min, hi: all.max, curFrame, wholeNeck }).map((x) => cellKey(x.string, x.fret)));

// Reference shapes, computed independently of the app's code: a pentatonic box = 2 notes per string from a note
// of the scale on the low E; a 7-note position = the app's scale positions (Les gammes), cells included.
function pentaShapes(pcsArr: number[]): Set<string>[] {
  const pcs = new Set(pcsArr);
  const res: Set<string>[] = [];
  for (let start = 0; start < 24; start++) {
    if (!pcs.has(pcOf(TUNING[5] + start))) continue;
    let cur = TUNING[5] + start;
    const cells = new Set<string>();
    let ok = true;
    for (let s = 5; s >= 0; s--)
      for (let n = 0; n < 2; n++) {
        if (!(s === 5 && n === 0)) {
          cur++;
          while (!pcs.has(pcOf(cur))) cur++;
        }
        const f = cur - TUNING[s];
        if (f < 0 || f > FRETS) ok = false;
        cells.add(cellKey(s, f));
      }
    if (ok) res.push(cells);
  }
  return res;
}
function sevenShapes(root: number, pcs: number[]): Set<string>[] {
  const semis = [...new Set(pcs.map((p) => pcOf(p - root)))];
  const f = { id: "ref", name: "", symbol: "", group: "", intervals: semis.map((semi, i) => ({ semi, num: i + 1, label: "" })) };
  const res: Set<string>[] = [];
  scaleBoxes(root, f, true).forEach((b) =>
    [b, boxVariant(b, 1)].forEach((x) => {
      if (x.cells && [...x.cells].every((k) => Number(k.split(":")[1]) <= FRETS)) res.push(new Set(x.cells));
    }),
  );
  return res;
}

describe("Impro — chaque accord dans la position de sa propre gamme (1.133)", () => {
  test("E dorien, position 1 ½ : Em7 en cases 2 à 5, puis la penta de Gm7 complète en cases 3 à 6", () => {
    const chords = improChords(guideProgById("dorian-i-iii"), G); // Em7 – Gm7 (tonalité de référence : G)
    const pos1 = keyPositions(G).find((p) => p.name === "1 1/2")!;
    expect([pos1.box.min, pos1.box.max]).toEqual([2, 5]);

    const { frames, all } = improFrames(chords, "penta", pos1.box, FRETS);
    expect([frames[0].min, frames[0].max]).toEqual([2, 5]);
    expect([frames[1].min, frames[1].max]).toEqual([3, 6]);
    expect([all.min, all.max]).toEqual([2, 6]);

    // Boîte 1 de G mineur : mi aigu 3-6, si 3-6, sol 3-5, ré 3-5, la 3-5, mi grave 3-6 (corde 0 = mi aigu)
    const gm = shown(chords[1], "penta", all, frames[1]);
    const box1 = [[3, 6], [3, 6], [3, 5], [3, 5], [3, 5], [3, 6]].flatMap(([a, b], string) => [cellKey(string, a), cellKey(string, b)]);
    expect([...gm].sort()).toEqual(box1.sort());
  });

  test("toutes tonalités, progressions et positions : la forme de l'accord est complète, sans note en trop", () => {
    const problems: string[] = [];
    let cases = 0;
    // The catalogue, and the grids Impro plays its own way (the blues in half bars, the standards).
    const grids = improFamilyGroups("grid").flatMap((g) => g.items).filter((p) => p.id !== "blues");
    for (const prog of [...GUIDE_PROGS, ...grids])
      for (let key = 0; key < 12; key++) {
        const chords = improChords(prog, key);
        for (const pos of keyPositions(key))
          for (const mode of modesFor(prog)) {
            const { frames, all } = improFrames(chords, mode, pos.box, FRETS);
            chords.forEach((c, i) => {
              cases++;
              const sc = scaleIn(c, mode);
              const cells = shown(c, mode, all, frames[i]);
              // « En mineur » : la tierce de l'accord s'ajoute à la position quand elle n'est pas dans le mineur (C♯ sur A7 pensé Gm).
              if (mode === "minor") for (const k of [...cells]) { const [st, f] = k.split(":").map(Number); if (pcOf(TUNING[st] + f) === c.third && !sc.pcs.includes(c.third)) cells.delete(k); }
              const refs = sc.pcs.length === 5 ? pentaShapes(sc.pcs) : sevenShapes(sc.root, sc.pcs);
              const best = refs.reduce<{ r: Set<string>; n: number } | null>((acc, r) => {
                const n = [...r].filter((k) => cells.has(k)).length;
                return !acc || n > acc.n ? { r, n } : acc;
              }, null)!;
              const missing = [...best.r].filter((k) => !cells.has(k)).length;
              const extra = [...cells].filter((k) => !best.r.has(k)).length;
              if (missing || extra) problems.push(`${prog.id} · tonalité ${key} · position ${pos.name} · ${mode} · accord ${i + 1} : ${missing} manquante(s), ${extra} en trop`);
            });
          }
      }
    expect(cases).toBe(88008); // 13 000 + les positions ouvertes (1.134) + les 7 cadences courtes (1.139) + Anatole et Christophe (1.141) + les grilles d’Impro : blues jazz, Blue Bossa (1.142) + Autumn Leaves, Satin Doll, All of Me, blues mineur (1.143) + le cycle des quintes complet, 8 accords (1.176) + « En mineur » (1.185)
    expect(problems).toEqual([]);
  });

  test("la main ne glisse jamais de plus de 2 cases (les grilles aussi), et le cadre d’une progression courte fait au plus 6 cases", () => {
    const grids = improFamilyGroups("grid").flatMap((g) => g.items).filter((p) => p.id !== "blues");
    for (const prog of [...GUIDE_PROGS, ...grids])
      for (let key = 0; key < 12; key++) {
        const chords = improChords(prog, key);
        for (const pos of keyPositions(key))
          for (const mode of modesFor(prog)) {
            const { frames, all } = improFrames(chords, mode, pos.box, FRETS);
            frames.forEach((f) => expect(Math.abs(f.min - pos.box.min)).toBeLessThanOrEqual(2));
            if (!grids.includes(prog)) expect(all.max - all.min + 1).toBeLessThanOrEqual(6); // a 32-bar grid: 7
          }
      }
  });
});

describe("Impro — tout le manche (1.124.2)", () => {
  test("la corde de Si garde ses notes sur toute sa longueur", () => {
    const chords = improChords(guideProgById("251"), 0); // II–V–I en C
    const cells = [...shown(chords[0], "chord", { min: 0, max: FRETS }, undefined, true)];
    const onB = cells.filter((k) => k.startsWith("1:")).map((k) => Number(k.split(":")[1]));
    // D dorien : 7 notes par octave, deux octaves sur 22 cases → au moins 12 notes sur la corde de Si
    expect(onB.length).toBeGreaterThanOrEqual(12);
    expect(Math.min(...onB)).toBeLessThanOrEqual(1);
  });
});
