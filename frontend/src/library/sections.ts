/**
 * The sections of S’exercer and Explorer (FS-104): the cards are grouped by the way of going through the neck, and
 * the subject (scales, triads…) is the filter. The title says the move; the inspiration is quoted under it.
 * Edit names and texts here (and their English in i18n.ts).
 */
export type SectionId = "position" | "strings" | "link" | "colours" | "soon";
export type Section = {
  id: SectionId;
  title: string;
  lead: { exercises: string; explorer: string };
  inspiration?: string;
  theoryId?: string; // its « Théorie » page (src/help)
  /** The small neck beside the title (52 × 32: 4 strings at y = 6, 13, 20, 27): the move, as an SVG path. */
  drawing: string;
};

export const SECTIONS: Section[] = [
  {
    id: "position",
    title: "En position",
    lead: {
      exercises: "La main reste en place, ce sont les notes qui changent de corde.",
      explorer: "Les formes et les gammes, la main posée à un endroit du manche.",
    },
    inspiration: "Repères : système CAGED, William Leavitt",
    theoryId: "approach-position",
    drawing: "M17 3H33V30H17Z",
  },
  {
    id: "strings",
    title: "Le long des cordes",
    lead: {
      exercises: "On garde les mêmes cordes, c’est la main qui voyage.",
      explorer: "Voir une gamme comme une distance, sur une ou deux cordes.",
    },
    inspiration: "Inspiré de l’approche de Mick Goodrick",
    theoryId: "approach-strings",
    drawing: "M5 13H46M40 8L46 13L40 18",
  },
  {
    id: "link",
    title: "Relier les positions",
    lead: { exercises: "Traverser le manche, d’une forme à l’autre.", explorer: "Le même accord, d’un bout à l’autre du manche." },
    drawing: "M4 3H16V30H4ZM36 3H48V30H36ZM20 16H31M28 12L32 16L28 20",
  },
  {
    id: "colours",
    title: "Couleurs et accords",
    lead: { exercises: "Entendre un mode, conduire les voix d’une progression.", explorer: "Comment un accord est construit, et comment les accords s’enchaînent." },
    drawing: "M10 6V27M26 6V27M42 6V27M10 13L26 13M26 20L42 20",
  },
  // The cards not yet open leave their section for this last group (E12): no dead card among the others.
  {
    id: "soon",
    title: "Bientôt",
    lead: { exercises: "En préparation : pas encore ouvert.", explorer: "En préparation : pas encore ouvert." },
    drawing: "M12 16H13M26 16H27M40 16H41",
  },
];

type Card = { section: SectionId; filter: string; soon?: boolean };

/** The cards by section, in the order of SECTIONS; `filter`: one subject only (null: all). No empty section. */
export function groupBySection<T extends Card>(items: T[], filter: string | null): { section: Section; items: T[] }[] {
  const kept = items.filter((x) => filter === null || x.filter === filter);
  return SECTIONS.map((section) => ({ section, items: kept.filter((x) => (x.soon ? "soon" : x.section) === section.id) })).filter((g) => g.items.length);
}
