// S'exercer › Majeure et Bertha (FS-118) : passer de la gamme majeure à la gamme diminuée (le mode de Bertha) et revenir,
// sans quitter la position ni sauter de note.
import { BERTHA_FORMS, berthaAt, berthaLine, berthaRoot, berthaFormula, berthaSoon, berthaSpelling, type BerthaForm } from "./bertha";
import { noteName } from "./score";
import { SCALES, TUNING, boxVariant, hasFullSecond, pcOf, scaleBoxes } from "./theory";

const MAJOR = SCALES.find((s) => s.id === "major")!;
const KEYS = Array.from({ length: 12 }, (_, i) => i);
const FORMS = BERTHA_FORMS.map((f) => f.id);
const box = (pc: number, i: number) => scaleBoxes(pc, MAJOR, true)[i];
const names = (pc: number, form: BerthaForm, i = 0, loop = false) => {
  const l = berthaLine(pc, form, box(pc, i), loop);
  return berthaSpelling(l, pc, form, "sharp").map((s) => noteName(s, "english").replace("#", "♯").replace("b", "♭"));
};
const pcs = (root: number, semis: number[]) => new Set(semis.map((x) => pcOf(root + x)));

test("les notes de Bertha en C : sur G7, demi-ton / ton (G A♭ B♭ B C♯ D E F) ; sur C°7, ton / demi-ton (C D E♭ F G♭ A♭ A B)", () => {
  const notes = (form: BerthaForm) => berthaFormula(form).intervals.map((i) => pcOf(berthaRoot(0, form) + i.semi));
  expect(notes("dominant")).toEqual([7, 8, 10, 11, 1, 2, 4, 5]);
  expect(notes("tonic")).toEqual([0, 2, 3, 5, 6, 8, 9, 11]);
});

test("C majeur, position 1 : on part de C, huit notes de C majeur, puis huit notes de Bertha sur G7", () => {
  const n = names(0, "dominant");
  expect(n.slice(0, 8).every((x) => "CDEFGAB".includes(x))).toBe(true);
  expect(n[0]).toBe("C");
  expect(n.slice(8, 16).some((x) => ["A♭", "B♭", "C♯"].includes(x))).toBe(true);
});

test("12 tonalités × 5 positions × 2 places × 2 formes × boucle ou non : toujours la note voisine de la gamme du moment", () => {
  for (const pc of KEYS) for (const b of scaleBoxes(pc, MAJOR, true)) for (const v of hasFullSecond(b, 22) ? [0, 1] : [0]) for (const form of FORMS) for (const loop of [false, true]) {
    const w = boxVariant(b, v);
    const l = berthaLine(pc, form, w, loop);
    const where = `${pc} ${w.min}-${w.max} ${form} ${loop}`;
    const major = pcs(pc, [0, 2, 4, 5, 7, 9, 11]);
    const bertha = pcs(berthaRoot(pc, form), berthaFormula(form).intervals.map((i) => i.semi));
    expect([where, l.steps.length >= 32]).toEqual([where, true]);
    l.steps.forEach((s, i) => {
      const b8 = Math.floor(i / 8) % 2 === 1;
      expect(berthaAt(i)).toBe(b8);
      expect([where, i, (b8 ? bertha : major).has(pcOf(s.midi))]).toEqual([where, i, true]);
      expect(TUNING[s.loc!.string] + s.loc!.fret).toBe(s.midi);
      expect(s.loc!.fret).toBeGreaterThanOrEqual(Math.max(0, w.min - 1));
      expect([where, s.loc!.fret <= w.max + 1]).toEqual([where, true]); // la main reste en place
      if (i) {
        const step = Math.abs(s.midi - l.steps[i - 1].midi);
        expect([where, i, step >= 1 && step <= 2]).toEqual([where, i, true]); // jamais de saut, même au passage
      }
    });
    if (loop) {
      expect(l.steps.length % 16).toBe(0); // des tours entiers : majeure, Bertha
      expect(l.steps.length).toBeLessThanOrEqual(16 * 3);
      const join = Math.abs(l.steps[0].midi - l.steps[l.steps.length - 1].midi);
      expect([where, join >= 1 && join <= 2]).toEqual([where, true]); // la boucle se referme sans saut
    } else {
      const end = l.steps[l.steps.length - 1];
      expect([where, [0, 4, 7].includes(pcOf(end.midi - pc))]).toEqual([where, true]); // on finit posé, sur l'accord de tonique
    }
  }
});

test("l’écriture reste simple : jamais de double altération, et les notes communes gardent leur nom de la tonalité", () => {
  for (const pc of KEYS) for (const form of FORMS) for (let i = 0; i < 5; i++) {
    const n = names(pc, form, i, true);
    expect([pc, form, n.filter((x) => /♯♯|♭♭|x/.test(x))]).toEqual([pc, form, []]);
  }
});

test("en boucle aussi, on part toujours de la tonique", () => {
  for (const pc of KEYS) for (const form of FORMS) for (let i = 0; i < 5; i++) expect([pc, form, i, pcOf(berthaLine(pc, form, box(pc, i), true).steps[0].midi)]).toEqual([pc, form, i, pc]);
});

test("la gamme qui vient s’annonce pendant les quatre dernières notes, dans les deux sens ; à la fin de la boucle aussi, mais pas à la fin de l’exercice", () => {
  const soon = (len: number, loop: boolean) => Array.from({ length: len }, (_, i) => (berthaSoon(i, len, loop) ? "x" : ".")).join("");
  expect(soon(32, true)).toBe("....xxxx".repeat(4));
  expect(soon(32, false)).toBe("....xxxx".repeat(3) + "........");
});
