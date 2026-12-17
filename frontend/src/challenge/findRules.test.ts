// Défis › Trouve sur le manche : les règles d'une partie, sans écran.
import { afterRound, isNewRecord, judge, micTargets, missingOnReveal, progressOf, remaining, roundComplete, tooManyMistakes } from "@/src/challenge/findRules";
import { DEFAULT_CHALLENGE, buildRound, type Cell } from "@/src/challenge/rounds";

const scaleRound = () => buildRound("scale", { ...DEFAULT_CHALLENGE, scope: "position" }, { rootPc: 0, position: 0, scaleId: "major", degrees: [] }); // C majeure, cases 7 à 10
const cell = (r: ReturnType<typeof scaleRound>, id: string) => r.targets.find((c) => `${c.string}-${c.fret}` === id)!;

describe("Une note jouée ou touchée", () => {
  test("une note de la gamme pas encore trouvée : trouvée", () => {
    const r = scaleRound();
    const c = r.targets[0];
    expect(judge(r, [], [c], null, false)).toEqual({ kind: "found", cell: c });
  });

  test("une note hors de la gamme : erreur « pas ici »", () => {
    expect(judge(scaleRound(), [], [], null, false)).toEqual({ kind: "mistake", reason: "notHere" });
  });

  test("une note déjà trouvée : ni trouvée ni erreur", () => {
    const r = scaleRound();
    const c = r.targets[3];
    expect(judge(r, [c], [c], null, false)).toEqual({ kind: "already" });
  });

  test("dans l'ordre : il faut la note la plus grave qui reste, sinon erreur « dans l'ordre »", () => {
    const r = scaleRound();
    expect(judge(r, [], [r.targets[2]], null, true)).toEqual({ kind: "mistake", reason: "order" });
    expect(judge(r, [], [r.targets[0]], null, true)).toEqual({ kind: "found", cell: r.targets[0] });
  });

  test("la même note à plusieurs endroits (tout le manche, au micro) : la plus proche de la dernière trouvée", () => {
    const r = buildRound("scale", { ...DEFAULT_CHALLENGE, scope: "neck" }, { rootPc: 0, position: 0, scaleId: "major", degrees: [] });
    const e4 = r.targets.filter((c) => c.midi === 64); // le mi de la corde de mi aigu à vide, de si case 5, de sol case 9…
    expect(e4.length).toBeGreaterThan(1);
    const last: Cell = { string: 2, fret: 10, midi: 65, label: "4", num: 4 };
    const v = judge(r, [], e4, last, false);
    expect(v.kind).toBe("found");
    if (v.kind === "found") expect(v.cell).toMatchObject({ string: 2, fret: 9 });
  });
});

describe("Le tour", () => {
  test("une gamme : complet quand toutes ses notes sont trouvées", () => {
    const r = scaleRound();
    expect(roundComplete(r, r.targets.slice(0, -1))).toBe(false);
    expect(roundComplete(r, r.targets)).toBe(true);
    expect(progressOf(r, r.targets.slice(0, 5))).toEqual({ got: 5, goal: 17 });
    expect(remaining(r, r.targets.slice(0, 5))).toHaveLength(12);
  });

  test("un accord : complet dès qu'on a trouvé chaque degré une fois, quelle que soit la corde", () => {
    const r = buildRound("chord", { ...DEFAULT_CHALLENGE, chordStyle: "triads", cadences: ["251"] }, { rootPc: 0, position: 1, scaleId: "major", degrees: [], chordStep: 0 });
    const oneOfEach = [...new Map(r.targets.map((c) => [c.label, c])).values()];
    expect(progressOf(r, oneOfEach.slice(0, 2))).toEqual({ got: 2, goal: 3 });
    expect(roundComplete(r, oneOfEach)).toBe(true);
  });

  test("trop d'erreurs : 3 dans une position, 5 sur tout le manche", () => {
    expect(tooManyMistakes(2, "position")).toBe(false);
    expect(tooManyMistakes(3, "position")).toBe(true);
    expect(tooManyMistakes(4, "neck")).toBe(false);
    expect(tooManyMistakes(5, "neck")).toBe(true);
  });

  test("révéler : les notes qui manquent ; pour un accord, seulement les degrés pas encore trouvés", () => {
    const r = scaleRound();
    expect(missingOnReveal(r, r.targets.slice(0, 10))).toEqual(r.targets.slice(10));
    const chord = buildRound("chord", { ...DEFAULT_CHALLENGE, chordStyle: "triads", cadences: ["251"] }, { rootPc: 0, position: 1, scaleId: "major", degrees: [], chordStep: 0 });
    const root = chord.targets.find((c) => c.label === "1")!;
    expect(missingOnReveal(chord, [root]).some((c) => c.label === "1")).toBe(false);
  });

  test("après un tour : le suivant, ou la fin au dernier tour ; en contre-la-montre, la fin quand le temps est écoulé", () => {
    const o = { ...DEFAULT_CHALLENGE, rounds: 3, sprintSec: 0 };
    expect(afterRound(0, o, 1000)).toBe("next");
    expect(afterRound(2, o, 1000)).toBe("finish");
    const sprint = { ...o, sprintSec: 60 };
    expect(afterRound(10, sprint, 59_000)).toBe("next");
    expect(afterRound(10, sprint, 60_000)).toBe("finish");
  });
});

describe("Le record", () => {
  test("parcours : le temps le plus court, et seulement si tous les tours sont réussis", () => {
    const res = { sprint: false, ms: 30_000, errors: 2, done: 5, failed: 0 };
    expect(isNewRecord(null, res)).toBe(true);
    expect(isNewRecord({ timeMs: 31_000, errors: 0, at: 0 }, res)).toBe(true);
    expect(isNewRecord({ timeMs: 29_000, errors: 0, at: 0 }, res)).toBe(false);
    expect(isNewRecord(null, { ...res, failed: 1 })).toBe(false);
  });

  test("contre-la-montre : le plus de tours, puis le moins d'erreurs ; zéro tour n'est jamais un record", () => {
    const res = { sprint: true, ms: 60_000, errors: 3, done: 8, failed: 0 };
    expect(isNewRecord({ timeMs: 60_000, errors: 0, at: 0, score: 7 }, res)).toBe(true);
    expect(isNewRecord({ timeMs: 60_000, errors: 5, at: 0, score: 8 }, res)).toBe(true);
    expect(isNewRecord({ timeMs: 60_000, errors: 1, at: 0, score: 8 }, res)).toBe(false);
    expect(isNewRecord(null, { ...res, done: 0 })).toBe(false);
  });
});

describe("Au micro", () => {
  test("une note juste est reconnue même si le micro la prend une octave trop haut ou trop bas", () => {
    const r = scaleRound();
    const c = cell(r, `${r.targets[0].string}-${r.targets[0].fret}`);
    expect(micTargets(r, c.midi).cands).toContainEqual(c);
    const shifted = micTargets(r, c.midi + 12);
    if (!r.targets.some((t) => t.midi === c.midi + 12)) expect(shifted.cands).toContainEqual(c);
  });

  test("jouer la tonique affichée pour se repérer n'est pas une erreur", () => {
    const r = buildRound("degree", { ...DEFAULT_CHALLENGE, hideTonic: false }, { rootPc: 0, position: 0, scaleId: "major", degrees: ["3"] });
    const tonic = r.tonics[0];
    expect(micTargets(r, tonic.midi)).toMatchObject({ cands: [], landmark: true });
  });
});
