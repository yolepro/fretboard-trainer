/**
 * Impro: the progressions it offers. Those of Notes guides (guideProgression: the blues written out bar by bar), except
 * the blues, which Impro plays as a real grid where chords can change in the middle of a bar (FS-86):
 * - Blues 12 mesures: the quick change (IV7 in bar 2) and the turnaround in half bars (I7 IV7 | I7 V7);
 * - Blues jazz: the bebop blues, simplified — a II–V towards IV in bar 4 (Vm7 I7), VI7 in bar 8, II–V in bars 9 and 10,
 *   then I7 VI7 | IIm7 V7 back to the top.
 * A chord's length is the 5th element of its step (cadences.ts): 1 bar if absent, ½ for half a bar.
 */
import { CADENCES, type Cadence, type CadenceGroup, type Step } from "@/src/music/cadences";
import { guideProgression } from "@/src/music/guides";
import type { GrooveId } from "@/src/audio/patterns";

const D7 = (semi: number, roman: string, bars = 1): Step => (bars === 1 ? [semi, "7", "7", roman] : [semi, "7", "7", roman, bars]);
const M7 = (semi: number, roman: string, bars = 1): Step => (bars === 1 ? [semi, "m", "m7", roman] : [semi, "m", "m7", roman, bars]);
const I = 0;
const IV = 5;
const V = 7;

const BLUES: Cadence = {
  id: "blues",
  name: "Blues 12 mesures",
  roman: "I7 – IV7 – V7",
  meta: "Quick change et turnaround à la demi-mesure",
  steps: [
    D7(I, "I7"), D7(IV, "IV7"), D7(I, "I7"), D7(I, "I7"),
    D7(IV, "IV7"), D7(IV, "IV7"), D7(I, "I7"), D7(I, "I7"),
    D7(V, "V7"), D7(IV, "IV7"), D7(I, "I7", 0.5), D7(IV, "IV7", 0.5), D7(I, "I7", 0.5), D7(V, "V7", 0.5),
  ],
};
const BLUES_JAZZ: Cadence = {
  id: "bluesjazz",
  name: "Blues jazz",
  roman: "I7 – IV7 – II–V",
  meta: "Les II–V du bebop, à la demi-mesure",
  steps: [
    D7(I, "I7"), D7(IV, "IV7"), D7(I, "I7"), M7(V, "Vm7", 0.5), D7(I, "I7", 0.5),
    D7(IV, "IV7"), D7(IV, "IV7"), D7(I, "I7"), D7(9, "VI7"),
    M7(2, "IIm7"), D7(V, "V7"), D7(I, "I7", 0.5), D7(9, "VI7", 0.5), M7(2, "IIm7", 0.5), D7(V, "V7", 0.5),
  ],
};

export const IMPRO_GROUPS: CadenceGroup[] = CADENCES.map((g) =>
  g.id === "blues" ? { ...g, items: [BLUES, BLUES_JAZZ] } : { ...g, items: g.items.map(guideProgression) },
);
const ALL = IMPRO_GROUPS.flatMap((g) => g.items);
export const improProgById = (id: string): Cadence => ALL.find((c) => c.id === id) ?? ALL.find((c) => c.id === "251")!;

/** Each chord's length in bars of the grid (1, or ½). */
export const barsOf = (p: Cadence): number[] => p.steps.map((s) => (s.length === 5 ? s[4] : 1));

type GrooveChoice = GrooveId | "none";
const ALL_GROOVES: GrooveChoice[] = ["jazz", "bossa", "valse", "ballade", "funk", "rock", "none"];
/**
 * The rhythms offered for a grid: all of them, except the Waltz when a bar holds two chords (how to share a bar of 3
 * beats between two chords is not decided yet). undefined: no restriction.
 */
export const groovesForBars = (lens: number[]): GrooveChoice[] | undefined => (lens.some((l) => l < 1) ? ALL_GROOVES.filter((g) => g !== "valse") : undefined);
/** The rhythm played on that grid: a Waltz chosen elsewhere is played as Jazz where it is not offered. */
export const grooveForBars = <T extends GrooveChoice>(style: T, lens: number[]): T | "jazz" => {
  const ok = groovesForBars(lens);
  return !ok || ok.includes(style) ? style : "jazz";
};
