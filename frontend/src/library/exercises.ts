// S’exercer: its cards (FS-104: grouped by section, see sections.ts; the subject is the filter).
import type { SectionId } from "@/src/library/sections";
import type { ExerciseId } from "@/src/music/exercises";

export type ExerciseFilter = "scales" | "intervals" | "triads" | "arps" | "modes" | "chords";
export const EXERCISE_FILTERS: { id: ExerciseFilter; label: string }[] = [
  { id: "scales", label: "Gammes" },
  { id: "intervals", label: "Intervalles" },
  { id: "triads", label: "Triades" },
  { id: "arps", label: "Arpèges" },
  { id: "modes", label: "Modes" },
  { id: "chords", label: "Accords" },
];

export type ExercisePreset = {
  id: string;
  section: SectionId; // the way of going through the neck
  filter: ExerciseFilter; // the subject
  name: string;
  meta: string;
  subject: "scale" | "arp" | "pairs" | "intervals" | "passages" | "zigzag" | "enclosures" | "bertha" | "modes" | "guides" | "shells"; // modes, guides, shells: their own screens (Impro: the Improviser tab)
  exerciseId?: ExerciseId;
  gaps?: boolean; // Gamme par intervalles: from the second to the octave, chosen on the screen
  horizontal: boolean;
  arpKind?: "shapes" | "twoStrings";
  pattern?: string; // Gammes brisées: the first motif shown (BROKEN_PATTERNS id); the card shows the motifs of its size
};

/** One card per exercise, in the order shown. Edit names here. The ids stay (records, Reprendre, Théorie). */
export const PRESETS: ExercisePreset[] = [
  { id: "scale", section: "position", filter: "scales", name: "Montée & descente de gamme", meta: "Sur une position · toutes les gammes", subject: "scale", exerciseId: "scale", horizontal: false },
  { id: "intervals", section: "position", filter: "intervals", name: "Intervalles", meta: "De la seconde à l’octave · la même forme, de corde en corde", subject: "intervals", horizontal: false },
  { id: "scale-intervals", section: "position", filter: "intervals", name: "Gamme par intervalles", meta: "De la seconde à l’octave, sur chaque degré · sur une position", subject: "scale", exerciseId: "thirds", gaps: true, horizontal: false },
  { id: "triads", section: "position", filter: "triads", name: "Gamme par triades diatoniques", meta: "Sur une position · 1-3-5 sur chaque degré", subject: "scale", exerciseId: "triads", horizontal: false },
  { id: "sevenths", section: "position", filter: "arps", name: "Gamme par arpèges 7e diatoniques", meta: "Sur une position · 1-3-5-7 sur chaque degré", subject: "scale", exerciseId: "sevenths", horizontal: false },
  { id: "broken-3", section: "position", filter: "scales", name: "Gammes brisées par 3", meta: "123 · 234 · 345, 321 · 432 · 543, 124 · 235… ou ton motif · en triolets", subject: "scale", exerciseId: "broken", pattern: "p3", horizontal: false },
  { id: "broken-4", section: "position", filter: "scales", name: "Gammes brisées par 4", meta: "1234 · 2345, 4321 · 5432, 3135 · 4246… ou ton motif · en doubles croches", subject: "scale", exerciseId: "broken", pattern: "p4", horizontal: false },
  { id: "arp", section: "position", filter: "arps", name: "Arpèges à 4 sons", meta: "5 schémas · ∆7, 7, m7, Ø · le °7 de Bertha", subject: "arp", horizontal: false, arpKind: "shapes" },
  { id: "pairs", section: "position", filter: "triads", name: "Paires de triades", meta: "IV et V de la tonalité · Up, Down, Alterné", subject: "pairs", horizontal: false },
  { id: "string", section: "strings", filter: "scales", name: "Gamme sur une corde", meta: "Trois notes, puis la main glisse · du sillet à la case 12", subject: "scale", exerciseId: "string", horizontal: true },
  { id: "intervals-h", section: "strings", filter: "intervals", name: "Gamme par intervalles horizontale", meta: "De la seconde à l’octave, sur chaque degré · sur 2 cordes, le long du manche", subject: "scale", exerciseId: "thirds", gaps: true, horizontal: true },
  { id: "triads-h", section: "strings", filter: "triads", name: "Gamme par triades horizontales", meta: "Sur 2 ou 3 cordes, le long du manche", subject: "scale", exerciseId: "triads", horizontal: true },
  { id: "sevenths-h", section: "strings", filter: "arps", name: "Gamme par arpèges 7e horizontaux", meta: "Sur 2 à 4 cordes, le long du manche", subject: "scale", exerciseId: "sevenths", horizontal: true },
  { id: "zigzag", section: "link", filter: "scales", name: "Gamme en zigzag", meta: "Monter une position, redescendre la suivante · toutes les gammes", subject: "zigzag", horizontal: false },
  { id: "passages", section: "link", filter: "scales", name: "Trouver les passages", meta: "Glisser d’une position à la suivante · aller-retour ou tout le manche", subject: "passages", horizontal: false },
  { id: "arp-h", section: "link", filter: "arps", name: "Enchaînement d’arpèges", meta: "Traverser le manche, deux notes par corde · départ fondamentale, tierce, quinte ou septième", subject: "arp", horizontal: true, arpKind: "shapes" },
  { id: "arp-2", section: "link", filter: "triads", name: "Triade en octaves", meta: "Une forme sur 2 cordes, remontée sur Mi-La, Ré-Sol, Si-Mi · majeure, mineure, diminuée", subject: "arp", horizontal: true, arpKind: "twoStrings" },
  { id: "enclosures", section: "colours", filter: "scales", name: "Gamme en enclosures", meta: "Entourer chaque note d’une position, de l’aigu au grave · majeure, mineures harmonique et mélodique", subject: "enclosures", horizontal: false },
  { id: "bertha", section: "colours", filter: "scales", name: "Majeure et Bertha", meta: "Passer de la gamme majeure à la gamme diminuée (ton / demi-ton) et revenir, sans quitter la position", subject: "bertha", horizontal: false },
  { id: "modes", section: "colours", filter: "modes", name: "Les modes sur une tonique", meta: "Lydien → Locrien sur la même tonique : une note change à chaque accord", subject: "modes", horizontal: false },
  { id: "guides", section: "colours", filter: "chords", name: "Les notes guides", meta: "La 3ce et la 7e de chaque accord : une progression d’accords qui avance d’une case à la fois", subject: "guides", horizontal: false },
  { id: "shells", section: "colours", filter: "chords", name: "Shell voicings", meta: "Une progression d’accords en 1 – 3 – 7, la basse entre Mi et La · rythme Charleston", subject: "shells", horizontal: false },
];
