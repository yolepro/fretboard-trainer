/**
 * The 7 modes on one tonic, side by side (FS-103, « Théorie » › Jouer le long des cordes): 12 columns, one per half
 * step — so one per fret of a string. Two groups, by their third; each starts with its reference (Ionian, Aeolian)
 * and the others show what changes from it. After Andy Bowen (Jazz guitar with Andy), from Goodrick’s parallel modes.
 */
import { MODES_BRIGHT, type ModeId } from "@/src/music/modes";
import { SCALES } from "@/src/music/theory";

export type ModeCell = { label: string; changed: boolean } | null;
export type ModeRow = { id: ModeId; name: string; cells: ModeCell[]; steps: number[] };
export type ModeGroup = { kind: "major" | "minor"; rows: ModeRow[] };

const GROUPS: { kind: ModeGroup["kind"]; ids: ModeId[] }[] = [
  { kind: "major", ids: ["major", "lydian", "mixolydian"] },
  { kind: "minor", ids: ["minor", "dorian", "phrygian", "locrian"] },
];
const intervalsOf = (id: ModeId) => SCALES.find((s) => s.id === id)!.intervals;
const pretty = (label: string) => label.replace("b", "♭").replace("#", "♯");

export function modeTable(): ModeGroup[] {
  return GROUPS.map(({ kind, ids }) => {
    const reference = new Set(intervalsOf(ids[0]).map((i) => i.semi));
    const rows = ids.map((id) => {
      const iv = intervalsOf(id);
      const cells = Array.from({ length: 12 }, (_, semi): ModeCell => {
        const i = iv.find((x) => x.semi === semi);
        return i ? { label: pretty(i.label), changed: !reference.has(semi) } : null;
      });
      const steps = iv.map((i, k) => (k + 1 < iv.length ? iv[k + 1].semi : 12) - i.semi);
      return { id, name: MODES_BRIGHT.find((m) => m.id === id)!.name, cells, steps };
    });
    return { kind, rows };
  });
}
