/**
 * The settings of the challenges' own games (Trouve la gamme, Perso…): one pill per setting, one sheet per pill.
 * Shared by the challenge's setup page and the Défis library card (the « Trouve la gamme » card opens with them).
 */
import { PROGRESSION_GROUPS, progressionById } from "@/src/music/progressions";
import type { OptionSheetDef, Pill } from "@/src/components/GameCard";
import { DEGREE_SCALES, SCALE_CHOICES, labelOfNum, prettyLabel, scaleOf, type ChallengeKind, type ChallengeOptions } from "@/src/challenge/rounds";
import type { ChallengeSetting } from "@/src/challenge/games";
import { tr } from "@/src/i18n";

/** The sheet of one setting of a custom game (`g`: true — a custom game, with the « Au hasard » keys). */
export function customSheet(
  id: ChallengeSetting | "natural",
  o: ChallengeOptions,
  set: (patch: Partial<ChallengeOptions>) => void,
  nameOf: (pc: number) => string,
  g = true,
): OptionSheetDef | null {
  switch (id) {
    case "key":
      return {
        title: tr("Tonalité"),
        hint: g ? tr("Une tonalité fixe sur la rosace, ou une nouvelle à chaque tour.") : undefined,
        // FS-47: the key on the circle of fifths (like everywhere else), « Au hasard » below.
        wheel: { rootPc: o.rootPc, nameOf, onPick: (pc) => set({ randomKey: false, rootPc: pc }) },
        options: g
          ? [
              { id: "random", label: tr("Au hasard"), selected: o.randomKey && !o.naturalKeys },
              { id: "random-nat", label: tr("Au hasard, sans ♯ ni ♭"), selected: o.randomKey && o.naturalKeys },
            ]
          : [],
        onPick: (id) =>
          id === "random"
            ? set({ randomKey: true, naturalKeys: false })
            : id === "random-nat"
              ? set({ randomKey: true, naturalKeys: true })
              : set({ randomKey: false, rootPc: Number(id.slice(3)) }),
      };
    case "natural":
      return {
        title: tr("Tonalité au hasard"),
        options: [
          { id: "all", label: tr("Les 12 tonalités"), selected: !o.naturalKeys },
          { id: "nat", label: tr("Sans ♯ ni ♭ (C D E F G A B)"), selected: o.naturalKeys },
        ],
        onPick: (id) => set({ naturalKeys: id === "nat" }),
      };
    case "context":
      return {
        title: tr("Tonalité majeure ou mineure"),
        options: [
          ...DEGREE_SCALES.map((id) => ({ id, label: tr(scaleOf(id).name), selected: !o.contextRandom && o.scaleId === id })),
          { id: "random", label: tr("Majeur / mineur au hasard"), selected: o.contextRandom },
        ],
        onPick: (id) => set(id === "random" ? { contextRandom: true } : { scaleId: id, contextRandom: false }),
      };
    case "degrees":
      return {
        title: tr("Degrés"),
        hint: tr("Chaque tour demande un autre degré, tiré parmi ceux choisis."),
        multi: true,
        options: scaleOf(o.scaleId).intervals.map((iv) => {
          const n = String(iv.num);
          return { id: n, label: n === "1" ? tr("Tonique (1)") : o.contextRandom ? n : prettyLabel(labelOfNum(o.scaleId, n)), selected: o.degrees.includes(n) };
        }),
        onPick: (n) => {
          const has = o.degrees.includes(n);
          if (has && o.degrees.length === 1) return;
          set({ degrees: has ? o.degrees.filter((x) => x !== n) : [...o.degrees, n] });
        },
      };
    case "scope":
      return {
        title: tr("Zone"),
        options: [
          { id: "position", label: tr("Une position"), selected: o.scope === "position" },
          { id: "neck", label: tr("Tout le manche"), selected: o.scope === "neck" },
        ],
        onPick: (id) => set({ scope: id as ChallengeOptions["scope"] }),
      };
    case "position":
      return {
        title: tr("Position"),
        options: [
          ...[0, 1, 2, 3, 4].map((p) => ({ id: String(p), label: tr("Pos. {n}", { n: p + 1 }), selected: o.position === p })),
          { id: "-2", label: tr("1 → 5"), selected: o.position === -2 },
          { id: "-1", label: tr("Au hasard"), selected: o.position === -1 },
        ],
        onPick: (id) => set({ position: Number(id) }),
      };
    case "hideTonic":
      return {
        title: tr("Tonique"),
        hint: tr("Les toniques affichées servent de repère quand elles ne sont pas demandées."),
        options: [
          { id: "show", label: tr("Tonique affichée"), selected: !o.hideTonic },
          { id: "hide", label: tr("Tonique cachée"), selected: o.hideTonic },
        ],
        onPick: (id) => set({ hideTonic: id === "hide" }),
      };
    case "scales":
      return {
        title: tr("Gammes"),
        hint: o.rounds > 1 ? tr("Une gamme différente à chaque tour, tirée parmi celles choisies.") : tr("La gamme est tirée parmi celles choisies."),
        multi: true,
        options: SCALE_CHOICES.map((id) => ({ id, label: tr(scaleOf(id).name), selected: o.scales.includes(id) })),
        onPick: (id) => {
          const has = o.scales.includes(id);
          if (has && o.scales.length === 1) return;
          set({ scales: has ? o.scales.filter((x) => x !== id) : [...o.scales, id] });
        },
      };
    case "cadences":
      return {
        title: tr("Progressions d’accords"),
        hint: tr("Les accords sont tirés des progressions d’accords choisies."),
        multi: true,
        options: PROGRESSION_GROUPS.flatMap((grp) => grp.items.map((c) => ({ id: c.id, label: `${tr(c.name)} · ${c.roman}`, selected: o.cadences.includes(c.id) }))),
        onPick: (id) => {
          const has = o.cadences.includes(id);
          if (has && o.cadences.length === 1) return;
          set({ cadences: has ? o.cadences.filter((x) => x !== id) : [...o.cadences, id] });
        },
      };
    case "cadenceOrder":
      return {
        title: tr("Ordre des accords"),
        options: [
          { id: "order", label: tr("Dans l’ordre de la progression"), selected: o.cadenceOrder === "order" },
          { id: "mix", label: tr("Mélangés"), selected: o.cadenceOrder === "mix" },
        ],
        onPick: (id) => set({ cadenceOrder: id as ChallengeOptions["cadenceOrder"] }),
      };
    case "order":
      return {
        title: tr("Ordre"),
        options: [
          { id: "free", label: tr("Libre"), selected: o.order === "free" },
          { id: "up", label: tr("Montant (grave → aigu)"), selected: o.order === "up" },
        ],
        onPick: (id) => set({ order: id as ChallengeOptions["order"] }),
      };
  }
  return null;
}

/** The pill of one setting of a custom game. */
export function customPill(kind: ChallengeKind, o: ChallengeOptions, id: ChallengeSetting, open: () => void, nameOf: (pc: number) => string): Pill | null {
  switch (id) {
    case "key":
      return { id, onPress: open, label: o.randomKey ? (o.naturalKeys ? tr("Tonalité : hasard, sans ♯ ni ♭") : tr("Tonalité : hasard")) : tr("Tonalité {k}", { k: nameOf(o.rootPc) }) };
    case "context":
      return { id, onPress: open, label: o.contextRandom ? tr("Majeur / mineur : hasard") : tr(scaleOf(o.scaleId).name) };
    case "degrees":
      return {
        id,
        onPress: open,
        label: tr("Degrés {list}", { list: o.degrees.map((n) => (o.contextRandom ? n : prettyLabel(labelOfNum(o.scaleId, n)))).join(" · ") }),
      };
    case "scope":
      return { id, onPress: open, label: o.scope === "neck" ? tr("Tout le manche") : tr("Une position") };
    case "position":
      if (kind === "degree" && o.scope === "neck") return null;
      return {
        id,
        onPress: open,
        label: o.position === -1 ? tr("Position : hasard") : o.position === -2 ? tr("Positions 1 → 5") : tr("Position {n}", { n: o.position + 1 }),
      };
    case "hideTonic":
      return { id, onPress: open, label: o.hideTonic ? tr("Tonique cachée") : tr("Tonique affichée") };
    case "scales":
      return { id, onPress: open, label: o.scales.length === 1 ? tr(scaleOf(o.scales[0]).name) : tr("{n} gammes", { n: o.scales.length }) };
    case "order":
      return { id, onPress: open, label: o.order === "up" ? tr("Du grave à l’aigu") : tr("Ordre libre") };
    case "cadences":
      return { id, onPress: open, label: o.cadences.length === 1 ? tr(progressionById(o.cadences[0]).name) : tr("{n} progressions", { n: o.cadences.length }) };
    case "cadenceOrder":
      return { id, onPress: open, label: o.cadenceOrder === "order" ? tr("Dans l’ordre") : tr("Mélangés") };
  }
  return null;
}
