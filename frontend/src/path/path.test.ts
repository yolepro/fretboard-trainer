// Mon parcours (FS-110) : 4 niveaux, des étapes qui ouvrent de vraies cartes, faites quand on les a jouées.
import { EAR_GAMES } from "@/src/ear/games";
import { EXPLORER_ITEMS } from "@/src/library/explorer";
import { PRESETS } from "@/src/library/exercises";
import { OPEN_CHORDS } from "@/src/music/chordShapes";
import { ideaById, ideasFor } from "@/src/music/ideas";
import { improFamilyGroups } from "@/src/music/improProgs";
import type { Family } from "@/src/music/progressions";
import { SCALES } from "@/src/music/theory";
import { PATH } from "@/src/path/levels";
import { countOf, finishedAt, levelById, nextStep, stepById, withDone, NO_PATH } from "@/src/path/progress";
import { cardOpened, chordSeen, gameFinished, leaveStep, passPlayed, playingChanged, readPath, seeStep, startStep, stepIdea, stepSeen, whenStepDone, writePath } from "@/src/path/session";

const steps = PATH.flatMap((l) => l.steps);
const MIN = 60000;

describe("Les étapes", () => {
  test("4 niveaux et un parcours sur les modes, 25 étapes, chacune son nom ; seuls les cycles de triades sont « Bientôt »", () => {
    expect(PATH.map((l) => l.steps.length)).toEqual([5, 6, 6, 6, 2]);
    expect(new Set(steps.map((s) => s.id)).size).toBe(25);
    expect(steps.filter((s) => !s.open).map((s) => s.id)).toEqual(["voices"]);
  });

  test("chaque étape ouvre une carte qui existe et qu’on peut jouer", () => {
    for (const { id, open } of steps) {
      if (!open) continue;
      const found =
        open.tab === "manche"
          ? EXPLORER_ITEMS.some((x) => x.id === open.id && x.open && !x.soon)
          : open.tab === "doigte"
            ? PRESETS.some((x) => x.id === open.id)
            : open.tab === "ear"
              ? EAR_GAMES.some((x) => x.id === open.id && !x.off)
              : improFamilyGroups(open.id as Family).length > 0;
      expect([id, found]).toEqual([id, true]);
    }
  });

  test("les réglages d’une étape sont connus de l’appli : la gamme, la grille, la consigne", () => {
    for (const { id, open } of steps) {
      for (const p of open?.prefs ?? []) {
        if (p.key === "scale" && p.screen === "shared") expect([id, SCALES.some((s) => s.id === p.value)]).toEqual([id, true]);
        if (p.key.startsWith("prog.")) {
          expect(p.key).toBe(`prog.${open!.id}`);
          expect([id, improFamilyGroups(open!.id as Family).some((g) => g.items.some((x) => x.id === p.value))]).toEqual([id, true]);
        }
      }
      if (open?.idea) {
        const strings = open.prefs!.find((p) => p.key.startsWith("strings"))!.value as 0 | 1 | 2;
        expect(ideasFor({ strings, modal: open.id === "modal" })).toContain(ideaById(open.idea));
      }
    }
  });

  test("aucune étape n’impose de tonalité : une forme est la même partout", () => {
    expect(steps.flatMap((s) => s.open?.prefs ?? []).filter((p) => p.key === "key")).toEqual([]);
  });

  test("tous les textes sont là, en français et en anglais ; une impro se compte en minutes, sans note", () => {
    for (const s of steps) {
      for (const l of [s.title, s.where, s.why, ...s.todo]) expect([s.id, !!l.fr && !!l.en && l.fr !== l.en]).toEqual([s.id, true]);
      if (s.open) expect(s.todo).toHaveLength(2);
      expect(!!s.ask).toBe(s.open?.tab === "improviser");
      if (s.ask) expect(s.goal.kind).toBe("minutes");
    }
  });
});

describe("L’avancement", () => {
  const string = levelById("string")!;
  test("la suite : l’étape d’après, puis celles qu’on a passées, puis plus rien", () => {
    let p = withDone(withDone(NO_PATH, "see-string", 1), "impro-one-string", 1);
    expect(countOf(string, p)).toEqual({ done: 2, total: 6 });
    expect(nextStep(string, p)!.id).toBe("play-string");
    expect(nextStep(string, p, "impro-one-string")!.id).toBe("two-notes");
    for (const s of string.steps) if (s.id !== "play-string") p = withDone(p, s.id, 1);
    expect(nextStep(string, p, "impro-two-strings")!.id).toBe("play-string");
    expect(nextStep(string, withDone(p, "play-string", 1))).toBeUndefined();
  });
  test("une étape « Bientôt » n’empêche pas de finir le niveau", () => {
    const l = levelById("colours")!;
    const p = l.steps.filter((s) => s.open).reduce((acc, s) => withDone(acc, s.id, 1), NO_PATH);
    expect(countOf(l, p)).toEqual({ done: 5, total: 5 });
    expect(nextStep(l, p)).toBeUndefined();
  });
});

describe("Une étape en cours", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    writePath(NO_PATH);
  });
  afterEach(() => jest.useRealTimers());
  const isDone = (id: string) => !!readPath().done[id];
  const listen = (ms: number) => {
    playingChanged(true);
    jest.advanceTimersByTime(ms);
    playingChanged(false);
  };

  test("impro sur une corde : faite après 3 minutes de jeu, en plusieurs fois, les pauses ne comptent pas", () => {
    startStep("impro-one-string");
    cardOpened("improviser", "modal");
    listen(2 * MIN);
    jest.advanceTimersByTime(20 * MIN);
    expect(isDone("impro-one-string")).toBe(false);
    expect(readPath().ms["impro-one-string"]).toBe(2 * MIN);
    startStep("impro-one-string"); // repris le lendemain
    cardOpened("improviser", "modal");
    listen(MIN - 1000);
    expect(isDone("impro-one-string")).toBe(false);
    listen(1000);
    expect(isDone("impro-one-string")).toBe(true);
  });

  test("une autre carte ouverte entre-temps ne compte pas ; revenir à la bonne, si", () => {
    startStep("impro-one-string");
    cardOpened("improviser", "modal");
    listen(MIN);
    cardOpened("doigte", "scale");
    listen(30 * MIN);
    expect(isDone("impro-one-string")).toBe(false);
    cardOpened("improviser", "modal");
    listen(2 * MIN);
    expect(isDone("impro-one-string")).toBe(true);
  });

  test("un exercice : fait quand il est joué jusqu’au bout au tempo demandé, pas avant", () => {
    startStep("play-string");
    cardOpened("doigte", "string");
    listen(10 * MIN);
    passPlayed(76);
    expect(isDone("play-string")).toBe(false);
    passPlayed(80);
    expect(isDone("play-string")).toBe(true);
  });

  test("un défi : fait quand la partie est finie, et c’est le bon défi", () => {
    startStep("find-notes");
    gameFinished("listen");
    expect(isDone("find-notes")).toBe(false);
    gameFinished("board");
    expect(isDone("find-notes")).toBe(true);
  });

  test("une carte d’Explorer : l’étape est à valider sur la carte même, et elle est faite quand on le dit", () => {
    startStep("caged");
    expect(seeStep()).toBeNull(); // la carte n'est pas encore ouverte
    cardOpened("manche", "caged");
    expect(seeStep()!.id).toBe("caged");
    listen(60 * MIN); // le temps n'y fait rien
    expect(isDone("caged")).toBe(false);
    stepSeen();
    expect(isDone("caged")).toBe(true);
    expect(seeStep()).toBeNull();
  });

  test("à valider : seulement sur la carte de l’étape, et pas pour un exercice ou une impro ; on peut fermer la barre", () => {
    startStep("caged");
    cardOpened("manche", "barre");
    expect(seeStep()).toBeNull();
    cardOpened("manche", "caged");
    expect(seeStep()).not.toBeNull();
    leaveStep();
    expect(seeStep()).toBeNull();
    expect(isDone("caged")).toBe(false);
    startStep("impro-one-string");
    cardOpened("improviser", "modal");
    expect(seeStep()).toBeNull();
  });

  const ALL = OPEN_CHORDS.map((_, i) => i);
  test("les accords ouverts : l’étape se fait toute seule quand tous les accords ont été affichés, dans n’importe quel ordre", () => {
    startStep("open-chords");
    chordSeen(3); // la carte n'est pas encore ouverte
    cardOpened("manche", "open");
    expect(seeStep()!.id).toBe("open-chords");
    stepSeen(); // pas de « C'est vu » ici
    expect(isDone("open-chords")).toBe(false);
    for (const i of ALL.slice(1).reverse()) {
      chordSeen(i);
      chordSeen(i); // revu : compté une fois
    }
    expect(readPath().seen!["open-chords"]).toHaveLength(ALL.length - 1);
    expect(isDone("open-chords")).toBe(false);
    chordSeen(0);
    expect(isDone("open-chords")).toBe(true);
    expect(readPath().seen!["open-chords"]).toBeUndefined(); // rejouée, elle repart de zéro
  });

  test("les accords déjà vus restent comptés quand on quitte la carte, et sous une autre carte rien ne compte", () => {
    startStep("open-chords");
    cardOpened("manche", "open");
    ALL.slice(0, 10).forEach(chordSeen);
    cardOpened("manche", "barre");
    chordSeen(20);
    leaveStep();
    startStep("open-chords");
    cardOpened("manche", "open");
    expect(readPath().seen!["open-chords"]).toHaveLength(10);
    ALL.slice(10).forEach(chordSeen);
    expect(isDone("open-chords")).toBe(true);
  });

  test("carte ouverte sans « Commencer » (Explorer, Reprendre, appli relancée) : l’étape du niveau choisi reprend, si elle reste à faire", () => {
    leaveStep();
    cardOpened("manche", "open");
    expect(seeStep()).toBeNull(); // aucun niveau choisi
    writePath({ ...NO_PATH, level: "link" });
    cardOpened("manche", "open");
    expect(seeStep()).toBeNull(); // pas une étape de ce niveau
    cardOpened("manche", "caged");
    expect(seeStep()!.id).toBe("caged");
    leaveStep();
    writePath({ ...NO_PATH, level: "start" });
    cardOpened("manche", "open");
    expect(seeStep()!.id).toBe("open-chords");
    leaveStep();
    writePath(withDone({ ...NO_PATH, level: "start" }, "open-chords", 1));
    cardOpened("manche", "open");
    expect(seeStep()).toBeNull(); // déjà faite
  });

  test("« Une idée » s’affiche toute seule pour l’étape qui la demande, et seulement là", () => {
    startStep("two-notes");
    expect(stepIdea()).toBeUndefined();
    cardOpened("improviser", "modal");
    expect(stepIdea()).toBe("two-notes");
    cardOpened("improviser", "cadence");
    expect(stepIdea()).toBeUndefined();
  });

  test("sans étape en cours, jouer ne change rien", () => {
    startStep("rien");
    cardOpened("improviser", "modal");
    listen(60 * MIN);
    passPlayed(200);
    expect(readPath()).toEqual(NO_PATH);
  });
});

test("les étapes se retrouvent par leur nom", () => expect(stepById("zigzag")!.open!.id).toBe("zigzag"));

describe("La fin d’un niveau", () => {
  const all = (id: string, but?: string) => levelById(id)!.steps.filter((s) => s.open && s.id !== but).reduce((p, s, i) => withDone(p, s.id, 1000 + i), NO_PATH);

  test("un niveau est fini quand toutes ses étapes sont faites, à la date de la dernière ; « Bientôt » n’empêche pas de le finir", () => {
    for (const l of PATH) {
      const open = l.steps.filter((s) => s.open);
      expect([l.id, finishedAt(l, all(l.id))]).toEqual([l.id, 1000 + open.length - 1]);
      for (const s of open) expect([s.id, finishedAt(l, all(l.id, s.id))]).toEqual([s.id, null]);
    }
  });

  test("une étape remise « à refaire » : le niveau n’est plus fini", () => {
    expect(finishedAt(levelById("start")!, withDone(all("start"), "open-chords", null))).toBeNull();
  });

  test("chaque niveau a ses propres félicitations, dans les deux langues", () => {
    for (const k of ["title", "text"] as const) for (const lang of ["fr", "en"] as const) {
      const texts = PATH.map((l) => l.cheer[k][lang]);
      expect(texts.every((x) => x.length > 10)).toBe(true);
      expect(new Set(texts).size).toBe(PATH.length);
    }
  });
});

test("une étape finie prévient une fois, avec l’étape : c’est là que part son son ; la passer à la main ne sonne pas", () => {
  writePath(NO_PATH);
  const heard: string[] = [];
  const off = whenStepDone((s) => heard.push(s.id));
  startStep("caged");
  cardOpened("manche", stepById("caged")!.open!.id);
  stepSeen();
  stepSeen();
  off();
  expect(heard).toEqual(["caged"]);
});
