// Explorer: its cards (FS-104: grouped by section, see sections.ts; the subject is the filter). Edit names here.
import type { ChromaCardId } from "@/src/music/chromaLines";
import type { SectionId } from "@/src/library/sections";

export type ExplorerFilter = "chords" | "arps" | "harmony" | "scales";
export const EXPLORER_FILTERS: { id: ExplorerFilter; label: string }[] = [
  { id: "chords", label: "Accords" },
  { id: "arps", label: "Arpèges" },
  { id: "harmony", label: "Harmonie" },
  { id: "scales", label: "Gammes" },
];

/** What a card opens (`byString`: the scales, one or two strings at a time). */
export type ExplorerView = { explore: "scale" | "chord"; byString?: boolean } | { shape: "open" | "barre" | "power" | "caged" } | { lesson: "degrees" } | { cadence: true } | { sounds: "three" | "four" } | { chroma: ChromaCardId };
export type ExplorerItem = { id: string; section: SectionId; filter: ExplorerFilter; name: string; meta: string; open?: ExplorerView; soon?: boolean; isNew?: boolean };

export const EXPLORER_ITEMS: ExplorerItem[] = [
  { id: "open", section: "position", filter: "chords", name: "Accords ouverts", meta: "C, A, G, E, D, F, B, Am, Em, Dm, Fm, Bm et leurs 7 · cases 0 à 5 (F, B, Fm et Bm se jouent barrés : pas de forme ouverte)", open: { shape: "open" } },
  { id: "barre", section: "position", filter: "chords", name: "Accords barrés", meta: "Forme de Mi, forme de La · majeur, mineur, 7, m7, maj7", open: { shape: "barre" } },
  { id: "power", section: "position", filter: "chords", name: "Power chords", meta: "1-5 et 1-5-8 · fondamentale sur Mi, La ou Ré", open: { shape: "power" } },
  { id: "scales", section: "position", filter: "scales", name: "Les gammes", meta: "Majeure, mineures, modes, pentatoniques, blues · 5 positions", open: { explore: "scale" } },
  { id: "strings", section: "strings", filter: "scales", name: "Gammes corde par corde", meta: "Une corde, ou deux cordes voisines, sur tout le manche", open: { explore: "scale", byString: true }, isNew: true },
  { id: "caged", section: "link", filter: "chords", name: "Système CAGED", meta: "Les 5 formes d’un accord le long du manche", open: { shape: "caged" } },
  { id: "chords", section: "link", filter: "arps", name: "Les arpèges", meta: "Triades, sus, septièmes, 6, 9, 11, 13 · partition et écoute", open: { explore: "chord" } },
  { id: "three", section: "colours", filter: "chords", name: "Accords à 3 sons", meta: "Majeur, mineur, diminué, augmenté · 1 3 5, ce que fait chaque degré · 3 renversements sur 3 cordes", open: { sounds: "three" }, isNew: true },
  { id: "four", section: "colours", filter: "chords", name: "Accords à 4 sons", meta: "∆7, 7, m7, ø, °7 · la septième, et ce qu’elle change · Drop 2 et Drop 3, 4 renversements", open: { sounds: "four" }, isNew: true },
  { id: "degrees", section: "colours", filter: "harmony", name: "Les degrés de la gamme", meta: "IΔ, IIm7, IIIm7, IVΔ, V7, VIm7, VIIø · tonique, sous-dominante, dominante, relatifs", open: { lesson: "degrees" } },
  { id: "cadences", section: "colours", filter: "chords", name: "Progressions d’accords", meta: "Les bases du rock, Pop 4 accords, II–V–I… · accords simples ou dans la position", open: { cadence: true } },
  { id: "chromatic", section: "colours", filter: "harmony", name: "Chromatismes", meta: "Les notes hors de la gamme · note de passage, broderie, gamme bebop", open: { chroma: "chromatic" }, isNew: true },
  { id: "approach", section: "colours", filter: "harmony", name: "Notes d’approche", meta: "Préparer une note, la cible · diatonique, chromatique, double, appoggiature", open: { chroma: "approach" }, isNew: true },
  { id: "enclosure", section: "colours", filter: "harmony", name: "Enclosures", meta: "Encercler une note avant de la jouer · diatonique, mixte, chromatique, étendue", open: { chroma: "enclosure" }, isNew: true },
];
