/**
 * Impro: the progressions it offers. Those of Notes guides (guideProgression: the blues written out bar by bar), except
 * the blues, which Impro plays as a real grid where chords can change in the middle of a bar (FS-86):
 * - Blues 12 mesures: the quick change (IV7 in bar 2) and the turnaround in half bars (I7 IV7 | I7 V7);
 * - Blues jazz: the bebop blues, simplified — a II–V towards IV in bar 4 (Vm7 I7), VI7 in bar 8, II–V in bars 9 and 10,
 *   then I7 VI7 | IIm7 V7 back to the top.
 * A chord's length is the 5th element of its step (progressions.ts): 1 bar if absent, ½ for half a bar.
 */
import { PROGRESSION_GROUPS, type Family, type Progression, type ProgressionGroup, type Step } from "@/src/music/progressions";
import { guideProgression } from "@/src/music/guides";
import type { GrooveId } from "@/src/audio/patterns";

const D7 = (semi: number, roman: string, bars = 1): Step => (bars === 1 ? [semi, "7", "7", roman] : [semi, "7", "7", roman, bars]);
const M7 = (semi: number, roman: string, bars = 1): Step => (bars === 1 ? [semi, "m", "m7", roman] : [semi, "m", "m7", roman, bars]);
const I = 0;
const IV = 5;
const V = 7;

const BLUES: Progression = {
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
const BLUES_JAZZ: Progression = {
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

const Q = (semi: number, four: string, roman: string, bars = 1): Step => {
  const tri = four === "m7" ? "m" : four === "ø" ? "°" : "";
  return bars === 1 ? [semi, tri, four, roman] : [semi, tri, four, roman, bars];
};
/**
 * Blue Bossa (Kenny Dorham), 16 bars in C minor — written over E♭ major, its relative (minor: true): Cm7 · Fm7 ·
 * Dø G7 · Cm7, then the bars in D♭ (E♭m7 A♭7 · D♭∆7), Dø G7 back to Cm7, and Dø G7 in half bars to start again.
 */
const BLUE_BOSSA: Progression = {
  id: "bluebossa",
  name: "Blue Bossa",
  roman: "i – iv – iiø V – i · ii V en ♭II",
  meta: "Bossa, 16 mesures · Kenny Dorham",
  minor: true,
  sections: [["A", 0], ["B", 8]],
  steps: [
    Q(9, "m7", "i"), Q(9, "m7", "i"), Q(2, "m7", "iv"), Q(2, "m7", "iv"), Q(11, "ø", "iiø"), Q(4, "7", "V7"), Q(9, "m7", "i"), Q(9, "m7", "i"),
    Q(0, "m7", "ii/♭II"), Q(5, "7", "V/♭II"), Q(10, "∆7", "♭II∆7"), Q(10, "∆7", "♭II∆7"), Q(11, "ø", "iiø"), Q(4, "7", "V7"), Q(9, "m7", "i"), Q(11, "ø", "iiø", 0.5), Q(4, "7", "V7", 0.5),
  ],
};

export const IMPRO_GROUPS: ProgressionGroup[] = [
  ...PROGRESSION_GROUPS.map((g) => (g.id === "blues" ? { ...g, items: [BLUES, BLUES_JAZZ] } : { ...g, items: g.items.map(guideProgression) })),
  { id: "standards", name: "Standards de jazz", family: "grid", items: [BLUE_BOSSA] },
];
const ALL = IMPRO_GROUPS.flatMap((g) => g.items);
export const improProgById = (id: string): Progression => ALL.find((c) => c.id === id) ?? ALL.find((c) => c.id === "251")!;

/** Improviser (FS-87): the groups of one family — Sur une cadence, Progressions tonales, Progressions modales, Grilles. */
export const improFamilyGroups = (family: Family): ProgressionGroup[] => IMPRO_GROUPS.filter((g) => g.family === family);
/** The progression played in a family: the one chosen there (`id`), else the family's first. */
export const improProgIn = (family: Family, id: string): Progression => {
  const items = improFamilyGroups(family).flatMap((g) => g.items);
  return items.find((p) => p.id === id) ?? items[0];
};
/** Where the choice is kept, one per family (the old single « prog » is read as the starting choice). */
export const improProgKey = (family: Family) => `prog.${family}`;

/** Each chord's length in bars of the grid (1, or ½). */
export const barsOf = (p: Progression): number[] => p.steps.map((s) => (s.length === 5 ? s[4] : 1));

type GrooveChoice = GrooveId | "none";
const ALL_GROOVES: GrooveChoice[] = ["jazz", "blues", "bossa", "valse", "ballade", "funk", "rock", "none"];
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
