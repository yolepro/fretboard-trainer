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
import { RELATIVE, formulaOf, modeById, type ModeId } from "@/src/music/modes";
import { pcOf } from "@/src/music/theory";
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
  const tri = four === "m7" || four === "m6" ? "m" : four === "ø" || four === "°7" ? "°" : "";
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

const half = (semi: number, four: string, roman: string): Step => Q(semi, four, roman, 0.5);
const ii_V = (ii: number, iiRoman: string, vRoman: string): Step[] => [half(ii, "m7", iiRoman), half((ii + 5) % 12, "7", vRoman)];

/**
 * Autumn Leaves (Kosma), 32 bars AABC in G minor — over B♭ major (minor: true): the tonic is Gm6, as in the Real
 * Book. The last line: the chromatic ii–V (Gm7 G♭7 | Fm7 E7) down to E♭∆7.
 */
const AL_A: Step[] = [Q(2, "m7", "ii"), Q(7, "7", "V7"), Q(0, "∆7", "I∆7"), Q(5, "∆7", "IV∆7"), Q(11, "ø", "iiø"), Q(4, "7", "V7/vi"), Q(9, "m6", "i"), Q(9, "m6", "i")];
const AUTUMN: Progression = {
  id: "autumn",
  name: "Autumn Leaves",
  roman: "ii V I IV · iiø V i",
  meta: "Swing, 32 mesures AABC · Joseph Kosma",
  minor: true,
  sections: [["A", 0], ["A", 8], ["B", 16], ["C", 24]],
  steps: [
    ...AL_A,
    ...AL_A,
    Q(11, "ø", "iiø"), Q(4, "7", "V7/vi"), Q(9, "m6", "i"), Q(9, "m6", "i"), Q(2, "m7", "ii"), Q(7, "7", "V7"), Q(0, "∆7", "I∆7"), Q(5, "∆7", "IV∆7"),
    Q(11, "ø", "iiø"), Q(4, "7", "V7/vi"), half(9, "m7", "vi"), half(8, "7", "♭VI7"), half(7, "m7", "v"), half(6, "7", "♯IV7"),
    Q(5, "∆7", "IV∆7"), half(11, "ø", "iiø"), half(4, "7", "V7/vi"), Q(9, "m6", "i"), Q(9, "m6", "i"),
  ],
};
/** Satin Doll (Ellington), 32 bars AABA in C: ii–Vs in half bars that climb (Dm7 G7, Em7 A7), then slide (Am7 D7, A♭m7 D♭7). */
const SD_A: Step[] = [...ii_V(2, "ii", "V7"), ...ii_V(2, "ii", "V7"), ...ii_V(4, "iii", "VI7"), ...ii_V(4, "iii", "VI7"), ...ii_V(9, "vi", "II7"), ...ii_V(8, "♭vi", "♭II7"), Q(0, "∆7", "I∆7"), Q(0, "∆7", "I∆7")];
const SATIN_DOLL: Progression = {
  id: "satindoll",
  name: "Satin Doll",
  roman: "ii V · iii VI · ii V/IV",
  meta: "Swing, 32 mesures AABA · Duke Ellington",
  sections: [["A", 0], ["A", 8], ["B", 16], ["A", 24]],
  steps: [
    ...SD_A,
    ...SD_A,
    ...ii_V(7, "v", "I7"), ...ii_V(7, "v", "I7"), Q(5, "∆7", "IV∆7"), Q(5, "∆7", "IV∆7"), ...ii_V(9, "vi", "II7"), ...ii_V(9, "vi", "II7"), ...ii_V(2, "ii", "V7"), ...ii_V(2, "ii", "V7"),
    ...SD_A,
  ],
};
/** All of Me (Simons / Marks), 32 bars ABAC in C: the chain of dominants (E7, A7), and the Christophe at the end (F6 Fm6), E♭°7 passing down to Dm7. */
const AOM_A: Step[] = [Q(0, "6", "I6"), Q(0, "6", "I6"), Q(4, "7", "III7"), Q(4, "7", "III7"), Q(9, "7", "VI7"), Q(9, "7", "VI7"), Q(2, "m7", "ii"), Q(2, "m7", "ii")];
const ALL_OF_ME: Progression = {
  id: "allofme",
  name: "All of Me",
  roman: "I III7 VI7 ii · IV iv",
  meta: "Swing, 32 mesures ABAC · Simons et Marks",
  sections: [["A", 0], ["B", 8], ["A", 16], ["C", 24]],
  steps: [
    ...AOM_A,
    Q(4, "7", "III7"), Q(4, "7", "III7"), Q(9, "m7", "vi"), Q(9, "m7", "vi"), Q(2, "7", "II7"), Q(2, "7", "II7"), Q(2, "m7", "ii"), Q(7, "7", "V7"),
    ...AOM_A,
    Q(5, "6", "IV6"), Q(5, "m6", "iv6"), Q(4, "m7", "iii"), Q(3, "°7", "♭III°7"), Q(2, "m7", "ii"), Q(7, "7", "V7"), Q(0, "6", "I6"), ...ii_V(2, "ii", "V7"),
  ],
};
/** The minor blues (Mr. PC, Equinox), 12 bars in C minor — over E♭ major: i, iv, i, then ♭VI7 V7 i and Dø G7 back to the top. */
const BLUES_MIN: Progression = {
  id: "bluesmin",
  name: "Blues mineur",
  roman: "i – iv – ♭VI7 V7",
  meta: "12 mesures · Mr. PC, Equinox",
  minor: true,
  steps: [
    Q(9, "m7", "i"), Q(9, "m7", "i"), Q(9, "m7", "i"), Q(9, "m7", "i"), Q(2, "m7", "iv"), Q(2, "m7", "iv"), Q(9, "m7", "i"), Q(9, "m7", "i"),
    Q(5, "7", "♭VI7"), Q(4, "7", "V7"), Q(9, "m7", "i"), half(11, "ø", "iiø"), half(4, "7", "V7"),
  ],
};

/**
 * Un mode, un accord (FS-103): one chord held, one mode — as Andy Bowen practises Goodrick's parallel modes. The key is
 * the TONIC here, for the 7 modes: going from C ionian to C dorian, only the notes change. Major ones first, then minor,
 * each family from its reference. The pentatonic lies inside the mode: on the tonic, except Lydian (the II's major one,
 * which holds the ♯4) and Locrian (the minor one of its ♭3, which holds the ♭5).
 */
const ONE_MODES: { id: string; mode: ModeId; kind: "major" | "minor"; quality: string; color: string; penta?: number }[] = [
  { id: "one-ionian", mode: "major", kind: "major", quality: "∆7", color: "7" },
  { id: "one-lydian", mode: "lydian", kind: "major", quality: "∆7", color: "♯4", penta: 2 },
  { id: "one-mixolydian", mode: "mixolydian", kind: "major", quality: "7", color: "♭7" },
  { id: "one-aeolian", mode: "minor", kind: "minor", quality: "m7", color: "♭6" },
  { id: "one-dorian", mode: "dorian", kind: "minor", quality: "m7", color: "6" },
  { id: "one-phrygian", mode: "phrygian", kind: "minor", quality: "m7", color: "♭2" },
  { id: "one-locrian", mode: "locrian", kind: "minor", quality: "ø", color: "♭5", penta: 3 },
];
const PENTAS = { major: { name: "Penta majeure", steps: [0, 2, 4, 7, 9] }, minor: { name: "Penta mineure", steps: [0, 3, 5, 7, 10] } };
const oneMode = ({ id, mode, kind, quality, color, penta = 0 }: (typeof ONE_MODES)[number]): Progression => {
  const { name } = modeById(mode);
  const roman = kind === "major" ? "I" : "i";
  return {
    id,
    name,
    roman: `${roman}${quality}`,
    meta: "Un accord tenu, un mode",
    modal: {
      tonic: 0,
      name,
      color,
      parent: pcOf(-RELATIVE[mode].semi),
      scales: [{ name, root: 0, steps: formulaOf(mode).intervals.map((i) => i.semi) }],
      pentas: [{ ...PENTAS[kind], root: penta }],
    },
    steps: [Q(0, quality, roman)],
  };
};
export const ONE_MODE_GROUP: ProgressionGroup = { id: "onemode", name: "Un mode, un accord", family: "modal", items: ONE_MODES.map(oneMode) };
export const isOneMode = (id: string) => ONE_MODES.some((m) => m.id === id);
/** The 7 modes in two families, by their third: the choice under the neck. */
export const oneModeGroups = () =>
  (["major", "minor"] as const).map((kind) => ({ kind, items: ONE_MODE_GROUP.items.filter((_, i) => ONE_MODES[i].kind === kind) }));

/** The major key whose notes and positions the neck shows: the key chosen, or the mode's parent (C dorian: B♭). */
export const homeKey = (p: Progression, keyPc: number) => pcOf(keyPc + (p.modal?.parent ?? 0));

/**
 * The Girl from Ipanema (Jobim), 40 bars AABA in F, as in iReal Pro: the A on F∆7 and G7♯11, the bridge of 16 bars
 * that starts a half step up (F♯∆7) and comes back by ii–Vs. The ♯11 and altered (♭9♭5) chords are played as 7.
 */
const IPA_A: Step[] = [Q(0, "∆7", "I∆7"), Q(0, "∆7", "I∆7"), Q(2, "7", "II7♯11"), Q(2, "7", "II7♯11"), Q(2, "m7", "ii"), Q(1, "7", "♭II7♯11"), Q(0, "∆7", "I∆7")];
const IPANEMA: Progression = {
  id: "ipanema",
  name: "The Girl from Ipanema",
  roman: "I∆7 II7 · ii ♭II7 · ♭II∆7 (pont)",
  meta: "Bossa, 40 mesures AABA · A. C. Jobim",
  sections: [["A", 0], ["A", 8], ["B", 16], ["A", 32]],
  steps: [
    ...IPA_A, Q(1, "7", "♭II7"),
    ...IPA_A, Q(0, "∆7", "I∆7"),
    Q(1, "∆7", "♭II∆7"), Q(1, "∆7", "♭II∆7"), Q(6, "7", "V7/♭II"), Q(6, "7", "V7/♭II"), Q(1, "m7", "♭ii"), Q(1, "m7", "♭ii"), Q(9, "7", "V7/ii"), Q(9, "7", "V7/ii"),
    Q(2, "m7", "ii"), Q(2, "m7", "ii"), Q(10, "7", "♭VII7"), Q(10, "7", "♭VII7"), Q(4, "m7", "iii"), Q(9, "7", "VI7alt"), Q(2, "m7", "ii"), Q(7, "7", "V7alt"),
    ...IPA_A, Q(1, "7", "♭II7"),
  ],
};
/** Take the A Train (Strayhorn), 32 bars AABA in C, as in iReal Pro: C6 and D7♯11, the bridge on F∆7 (Gm7 C7 leading to it). */
const ATR_A: Step[] = [Q(0, "6", "I6"), Q(0, "6", "I6"), Q(2, "7", "II7♯11"), Q(2, "7", "II7♯11"), Q(2, "m7", "ii"), Q(7, "7", "V7")];
const A_TRAIN: Progression = {
  id: "atrain",
  name: "Take the A Train",
  roman: "I6 II7♯11 ii V · IV∆7 (pont)",
  meta: "Swing, 32 mesures AABA · Billy Strayhorn",
  sections: [["A", 0], ["A", 8], ["B", 16], ["A", 24]],
  steps: [
    ...ATR_A, Q(0, "6", "I6"), ...ii_V(2, "ii", "V7"),
    ...ATR_A, Q(0, "6", "I6"), ...ii_V(7, "v", "I7"),
    Q(5, "∆7", "IV∆7"), Q(5, "∆7", "IV∆7"), Q(5, "∆7", "IV∆7"), Q(5, "∆7", "IV∆7"), Q(2, "7", "II7"), Q(2, "7", "II7"), Q(2, "m7", "ii"), Q(7, "7", "V7"),
    ...ATR_A, Q(0, "6", "I6"), ...ii_V(2, "ii", "V7"),
  ],
};

export const IMPRO_GROUPS: ProgressionGroup[] = [
  ...PROGRESSION_GROUPS.map((g) => (g.id === "blues" ? { ...g, items: [BLUES, BLUES_JAZZ] } : { ...g, items: g.items.map(guideProgression) })),
  ONE_MODE_GROUP,
  { id: "standards", name: "Standards de jazz", family: "grid", items: [AUTUMN, BLUE_BOSSA, SATIN_DOLL, ALL_OF_ME, BLUES_MIN, IPANEMA, A_TRAIN] },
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
