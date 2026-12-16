import { frameVerdict, isBetterRun, missFeedback, nextStable, noteMatches, octaveHint, type MicQuestion } from "./micRules";

const NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
const name = (pc: number) => NAMES[pc];

// A3 (midi 57) sur la corde de La (index 4), case 12
const a3: MicQuestion = { targetMidi: 57, pitchClassOnly: false, string: 4, fret: 12 };
const anyA: MicQuestion = { targetMidi: 57, pitchClassOnly: true };

describe("La note jouée est-elle la bonne ?", () => {
  test("A3 demandé : A3 compte, A2 et A4 non (la hauteur compte)", () => {
    expect(noteMatches(a3, 57)).toBe(true);
    expect(noteMatches(a3, 45)).toBe(false);
    expect(noteMatches(a3, 69)).toBe(false);
  });
  test("« un La, n'importe où » : tous les La comptent, à toutes les octaves", () => {
    for (const m of [45, 57, 69, 81]) expect(noteMatches(anyA, m)).toBe(true);
    expect(noteMatches(anyA, 58)).toBe(false);
  });
});

describe("Une note doit tenir pour compter", () => {
  test("la même note entendue 3 fois de suite : bonne réponse à la 3e, pas avant", () => {
    let st = { midi: -1, count: 0 };
    const verdicts = [57, 57, 57, 57].map((m) => {
      st = nextStable(st, m);
      return frameVerdict(noteMatches(a3, m), st.count, false);
    });
    expect(verdicts).toEqual([null, null, "correct", null]);
  });
  test("une fausse note doit tenir 6 fois avant d'être comptée fausse", () => {
    let st = { midi: -1, count: 0 };
    const verdicts = Array.from({ length: 7 }, () => {
      st = nextStable(st, 60);
      return frameVerdict(noteMatches(a3, 60), st.count, false);
    });
    expect(verdicts).toEqual([null, null, null, null, null, "wrong", null]);
  });
  test("une note qui change repart de zéro", () => {
    let st = nextStable({ midi: -1, count: 0 }, 57);
    st = nextStable(st, 57);
    st = nextStable(st, 58);
    expect(st).toEqual({ midi: 58, count: 1 });
  });
  test("après le raté (la réponse est montrée) : la bonne note fait continuer, une autre ne donne qu'un conseil", () => {
    expect(frameVerdict(true, 3, true)).toBe("corrected");
    expect(frameVerdict(false, 6, true)).toBe("hint");
    expect(frameVerdict(false, 3, true)).toBeNull();
  });
});

describe("Bonne note, mauvaise octave : on le dit en mots simples", () => {
  test("A2 au lieu de A3 : trop grave, sur la corde 5 (La)", () => {
    expect(octaveHint(a3, 45)).toBe("Bonne note, mais trop grave — joue-la plus aiguë, sur la corde 5 (A)");
  });
  test("A5 au lieu de A3 : beaucoup trop aiguë", () => {
    expect(octaveHint(a3, 81)).toMatch(/^Bonne note, mais beaucoup trop aiguë — joue-la bien plus grave/);
  });
  test("pas de conseil : bonne note juste, autre nom de note, ou « n'importe quelle octave »", () => {
    expect(octaveHint(a3, 57)).toBeNull();
    expect(octaveHint(a3, 58)).toBeNull();
    expect(octaveHint(anyA, 45)).toBeNull();
  });
  test("sans corde imposée : le conseil ne parle pas de corde", () => {
    expect(octaveHint({ targetMidi: 57, pitchClassOnly: false }, 45)).toBe("Bonne note, mais trop grave — joue-la plus aiguë");
  });
});

describe("Le raté : la réponse est montrée", () => {
  test("A3 sur la corde imposée : le nom et l'octave, le petit manche montre déjà l'endroit", () => {
    expect(missFeedback(a3, name)).toBe("Raté — c’était A3 · joue-la pour continuer");
  });
  test("sans corde imposée : on dit où la trouver", () => {
    expect(missFeedback({ targetMidi: 57, pitchClassOnly: false }, name)).toMatch(/^Raté — c’était A3 · .+ · joue-la pour continuer$/);
  });
  test("« un La » : pas d'octave dans la réponse", () => {
    expect(missFeedback(anyA, name)).toMatch(/^Raté — c’était A · /);
  });
});

describe("Le record", () => {
  test("premier score non nul : record ; zéro : jamais", () => {
    expect(isBetterRun(null, 3, 50_000)).toBe(true);
    expect(isBetterRun(null, 0, 50_000)).toBe(false);
  });
  test("plus de notes trouvées : record, même plus lentement", () => {
    expect(isBetterRun({ score: 7, timeMs: 30_000 }, 8, 90_000)).toBe(true);
  });
  test("autant de notes : record seulement si plus rapide", () => {
    expect(isBetterRun({ score: 8, timeMs: 40_000 }, 8, 39_000)).toBe(true);
    expect(isBetterRun({ score: 8, timeMs: 40_000 }, 8, 40_000)).toBe(false);
  });
  test("moins de notes : pas de record, même bien plus rapide", () => {
    expect(isBetterRun({ score: 8, timeMs: 40_000 }, 7, 10_000)).toBe(false);
  });
});
