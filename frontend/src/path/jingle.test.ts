// Mon parcours : le son d'une étape finie, et celui d'un niveau fini, dans la tonalité de ce qu'on joue.
jest.mock("@/src/audio/pad", () => ({ playPads: jest.fn() }));
import { LEVEL_BEAT, STEP_BEAT, levelJingle, renderJingle, stepJingle, stepKey } from "@/src/path/jingle";
import { PATH } from "@/src/path/levels";
import { stepById } from "@/src/path/progress";
import { SHARED, writePref } from "@/src/prefs";

const KEYS = [...Array(12).keys()];

test("étape finie : la fondamentale, la quinte et la neuvième — ni tierce ni septième, juste dans tous les modes, 12 tonalités", () => {
  for (const key of KEYS) {
    const notes = stepJingle(key);
    expect(new Set(notes.map((n) => (n.midi - key + 120) % 12))).toEqual(new Set([0, 7, 2]));
    notes.forEach((n, i) => i && expect(n.midi).toBeGreaterThan(notes[i - 1].midi)); // ça monte
    expect(notes[notes.length - 1].at).toBeLessThan(500); // court : la musique continue
  }
});

test("niveau fini : un arpège majeur, puis l’accord entier, plus long que le son d’une étape", () => {
  for (const key of KEYS) {
    const notes = levelJingle(key);
    expect(new Set(notes.map((n) => (n.midi - key + 120) % 12))).toEqual(new Set([0, 2, 4, 7]));
    expect(notes[notes.length - 1].at).toBeGreaterThan(600);
    expect(notes.every((n) => n.midi >= 40 && n.midi <= 74)).toBe(true); // des notes que l'appli a enregistrées
  }
});

test("la tonalité : celle du morceau pour le blues ou un standard, sinon la tonalité de travail", () => {
  writePref(SHARED, "key", 4);
  expect(stepKey(stepById("play-string")!)).toBe(4);
  writePref("impro", "songs", { blues: { key: 7 } });
  expect(stepKey(stepById("first-solo")!)).toBe(7);
  for (const s of PATH.flatMap((l) => l.steps)) expect(stepKey(s)).toBeGreaterThanOrEqual(0);
});

test("les notes sont en rythme : toutes sur la même grille, et chacune part exactement à sa place dans le son", () => {
  for (const n of stepJingle(0)) expect(n.at % STEP_BEAT).toBe(0);
  for (const n of levelJingle(0)) expect(n.at % LEVEL_BEAT).toBe(0);
  const alone = renderJingle([{ midi: 55, at: 0, gain: 1 }], 800);
  const later = renderJingle([{ midi: 55, at: 240, gain: 1 }], 800);
  const shift = Math.round(240 * 22.05);
  for (let i = 0; i < 4000; i += 97) expect(later[i + shift]).toBeCloseTo(alone[i], 6);
  for (let i = 0; i < shift; i++) if (later[i] !== 0) throw new Error("un son avant la note");
});

test("le son ne sature pas et n’est pas muet, dans les 12 tonalités", () => {
  for (const key of KEYS) for (const [notes, ring] of [[stepJingle(key), 1300], [levelJingle(key), 2200]] as const) {
    const peak = renderJingle(notes, ring).reduce((m, x) => Math.max(m, Math.abs(x)), 0);
    expect(peak).toBeLessThanOrEqual(1);
    expect(peak).toBeGreaterThan(0.25);
  }
});
