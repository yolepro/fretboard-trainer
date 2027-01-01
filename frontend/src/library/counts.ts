/** What the app holds, for the Accueil and the welcome screens: counted from its own lists, never written by hand. */
import { EAR_GAMES } from "@/src/ear/games";
import { EXPLORER_ITEMS } from "@/src/library/explorer";
import { PRESETS, type ExercisePreset } from "@/src/library/exercises";
import { ARP_TYPES, TRIAD_TYPES, arpChains, triadChains } from "@/src/music/arpeggios";
import { BERTHA_FORMS } from "@/src/music/bertha";
import { enclosureScales } from "@/src/music/enclosures";
import { BROKEN_PATTERNS, INTERVAL_IDS, INTERVAL_SCALES, exerciseAllowed } from "@/src/music/exercises";
import { improFamilyGroups } from "@/src/music/improProgs";
import { MODES_BRIGHT, TONICS } from "@/src/music/modes";
import { FAMILIES } from "@/src/music/progressions";
import { SCALES } from "@/src/music/theory";
import { PATH } from "@/src/path/levels";
import { getLang } from "@/src/i18n";

const KEYS = 12;

/** The ways to play one exercise in one key: its scales, chord types, intervals, motifs or starts. Positions are not counted. */
export function versionsOf(p: ExercisePreset): number {
  const fits = (id: Parameters<typeof exerciseAllowed>[0]) => SCALES.filter((s) => exerciseAllowed(id, s)).length;
  if (p.gaps) return INTERVAL_IDS.length * INTERVAL_SCALES.length;
  if (p.subject === "intervals") return 12;
  if (p.subject === "enclosures") return enclosureScales().length;
  if (p.subject === "bertha") return BERTHA_FORMS.length;
  if (p.subject === "modes") return MODES_BRIGHT.length * TONICS.length;
  if (p.subject === "zigzag") return SCALES.length;
  if (p.subject === "arp") {
    if (!p.horizontal) return ARP_TYPES.length;
    return p.arpKind === "twoStrings" ? TRIAD_TYPES.length * new Set(triadChains("maj", 0, 22).map((c) => c.num)).size : ARP_TYPES.length * new Set(arpChains("maj7", 0, 22).map((c) => c.num)).size;
  }
  if (p.exerciseId === "broken") return BROKEN_PATTERNS.filter((b) => b.offsets.length === (p.id.endsWith("3") ? 3 : 4)).length * fits("broken");
  if (p.subject === "scale" && p.exerciseId) return fits(p.exerciseId);
  return 1;
}

export function appCounts() {
  const progressions = new Set(FAMILIES.flatMap((f) => improFamilyGroups(f.id).flatMap((g) => g.items.map((x) => x.id)))).size;
  return {
    explore: EXPLORER_ITEMS.filter((x) => x.open && !x.soon).length,
    exercises: PRESETS.length,
    versions: PRESETS.reduce((n, p) => n + versionsOf(p), 0) * KEYS,
    progressions,
    grids: progressions * KEYS,
    games: EAR_GAMES.filter((g) => !g.off).length,
  };
}

/** The same numbers, as the texts take them: « 2 700 » in French, « 2,700 » in English. */
export function countTexts(): Record<string, string | number> {
  const c = appCounts();
  return { ...c, versions: grouped(c.versions), grids: grouped(c.grids), steps: PATH.reduce((n, l) => n + l.steps.length, 0) };
}
const grouped = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, getLang() === "en" ? "," : "\u202f");
