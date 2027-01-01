import { hasTheory } from "@/src/help/theory";
import { hasEnglish } from "@/src/i18n";
import { EXERCISE_FILTERS, PRESETS } from "@/src/library/exercises";
import { EXPLORER_FILTERS, EXPLORER_ITEMS } from "@/src/library/explorer";
import { CHROMA_CARDS, type ChromaCardId } from "@/src/music/chromaLines";
import { SECTIONS, groupBySection, type SectionId } from "@/src/library/sections";

const show = (groups: { section: { id: string }; items: { id: string }[] }[]) => Object.fromEntries(groups.map((g) => [g.section.id, g.items.map((x) => x.id)]));

describe("Les 4 sections de S’exercer et d’Explorer", () => {
  it("S’exercer : chaque exercice est rangé selon la façon de parcourir le manche", () => {
    expect(show(groupBySection(PRESETS, null))).toEqual({
      position: ["scale", "intervals", "scale-intervals", "triads", "sevenths", "broken-3", "broken-4", "arp", "pairs"],
      strings: ["string", "intervals-h", "triads-h", "sevenths-h"],
      link: ["zigzag", "passages", "bertha", "arp-h", "arp-2"],
      colours: ["enclosures", "modes", "guides", "shells"],
    });
  });

  it("Explorer : les cartes par section ; les accords à 3 et 4 sons avant les degrés de la gamme", () => {
    const groups = groupBySection(EXPLORER_ITEMS, null);
    expect(show(groups)).toEqual({
      position: ["open", "barre", "power", "scales"],
      strings: ["strings"],
      link: ["caged", "chords"],
      colours: ["three", "four", "degrees", "cadences", "chromatic", "approach", "enclosure"],
    });
  });

  it("aucune carte perdue ni en double, avec ou sans filtre", () => {
    const check = <T extends { id: string; section: SectionId; filter: string }>(items: T[], filters: readonly string[]) => {
      const all = groupBySection(items, null).flatMap((g) => g.items.map((x) => x.id));
      expect([...all].sort()).toEqual(items.map((x) => x.id).sort());
      const byFilter = filters.flatMap((f) => groupBySection(items, f).flatMap((g) => g.items.map((x) => x.id)));
      expect([...byFilter].sort()).toEqual([...all].sort());
      filters.forEach((f) => expect(groupBySection(items, f).length).toBeGreaterThan(0));
    };
    check(PRESETS, EXERCISE_FILTERS.map((f) => f.id));
    check(EXPLORER_ITEMS, EXPLORER_FILTERS.map((f) => f.id));
  });

  it("un filtre garde les sections, sans section vide : Triades = en position, le long des cordes, relier", () => {
    expect(show(groupBySection(PRESETS, "triads"))).toEqual({ position: ["triads", "pairs"], strings: ["triads-h"], link: ["arp-2"] });
    expect(show(groupBySection(EXPLORER_ITEMS, "arps"))).toEqual({ link: ["chords"] });
  });

  it("les identifiants d’avant sont gardés (records, Reprendre, Théorie)", () => {
    expect(PRESETS.map((p) => p.id)).toEqual(expect.arrayContaining(
      ["arp", "arp-2", "arp-h", "broken-3", "broken-4", "guides", "modes", "pairs", "scale", "sevenths", "sevenths-h", "shells", "triads", "triads-h"],
    ));
  });

  it("« En position » et « Le long des cordes » ont leur page Théorie", () => {
    expect(SECTIONS.filter((s) => s.theoryId).map((s) => s.id)).toEqual(["position", "strings"]);
    SECTIONS.forEach((s) => s.theoryId && expect(hasTheory(s.theoryId)).toBe(true));
  });

  it("chaque exercice a sa page Théorie", () => {
    expect(PRESETS.filter((p) => !hasTheory(p.id)).map((p) => p.id)).toEqual([]);
  });

  it("Chromatismes, Notes d’approche, Enclosures : une page Théorie chacune, tous leurs textes en anglais", () => {
    (Object.keys(CHROMA_CARDS) as ChromaCardId[]).forEach((id) => {
      expect(hasTheory(id)).toBe(true);
      const c = CHROMA_CARDS[id];
      expect([c.title, ...c.examples.flatMap((x) => [x.name, x.what, x.hear])].filter((t) => !hasEnglish(t))).toEqual([]);
    });
  });

  it("tous les textes affichés existent en anglais", () => {
    const texts = [
      ...SECTIONS.flatMap((s) => [s.title, s.lead.exercises, s.lead.explorer, s.inspiration]),
      ...[...PRESETS, ...EXPLORER_ITEMS].flatMap((x) => [x.name, x.meta]),
      ...[...EXERCISE_FILTERS, ...EXPLORER_FILTERS].map((f) => f.label),
    ].filter((t): t is string => !!t);
    const SAME = ["Shell voicings", "Power chords", "Modes"];
    expect(texts.filter((t) => !hasEnglish(t) && !SAME.includes(t))).toEqual([]);
  });
});
