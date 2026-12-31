// Mon parcours : le son d'une étape finie, et celui d'un niveau fini, dans la tonalité de ce qu'on joue.
jest.mock("@/src/audio/sampler", () => ({ playChordNotes: jest.fn() }));
import { levelJingle, stepJingle, stepKey } from "@/src/path/jingle";
import { PATH } from "@/src/path/levels";
import { stepById } from "@/src/path/progress";
import { SHARED, writePref } from "@/src/prefs";

const KEYS = [...Array(12).keys()];

test("étape finie : la fondamentale, la quinte et leurs octaves — ni tierce ni septième, juste dans tous les modes, 12 tonalités", () => {
  for (const key of KEYS) {
    const notes = stepJingle(key);
    expect(new Set(notes.map((n) => (n.midi - key + 120) % 12))).toEqual(new Set([0, 7]));
    notes.forEach((n, i) => i && expect(n.midi).toBeGreaterThan(notes[i - 1].midi)); // ça monte
    expect(notes[notes.length - 1].at).toBeLessThan(500); // court : la musique continue
  }
});

test("niveau fini : un arpège majeur, puis l’accord entier, plus long que le son d’une étape", () => {
  for (const key of KEYS) {
    const notes = levelJingle(key);
    expect(new Set(notes.map((n) => (n.midi - key + 120) % 12))).toEqual(new Set([0, 4, 7]));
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
