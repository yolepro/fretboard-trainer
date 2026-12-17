// Impro : le temps dans un accord — temps restants, anticipation de l'accord suivant, barre de progression.
import { anticipating, beatsLeftFromGroove, beatsLeftFromPad, chordTiming, grooveSteps, progressWidth } from "@/src/music/improTiming";

describe("Combien de temps dure un accord", () => {
  test("en 4/4 : 4 temps par mesure ; « 1 mesure » d'anticipation = 4 temps", () => {
    expect(chordTiming(2, "jazz", 4)).toEqual({ barBeats: 4, heard: 8, anticBeats: 4 });
    expect(chordTiming(1, "none", 1)).toEqual({ barBeats: 4, heard: 4, anticBeats: 1 });
  });

  test("en valse : chaque mesure de 4 temps se joue en 3 ; « 1 mesure » d'anticipation = 3 temps", () => {
    expect(chordTiming(2, "valse", 4)).toEqual({ barBeats: 3, heard: 6, anticBeats: 3 });
    expect(chordTiming(2, "valse", 2)).toMatchObject({ anticBeats: 2 });
  });

  test("ballade en 12/8 : 4 temps (de 3 croches) par mesure", () => {
    expect(chordTiming(1, "ballade", 1).heard).toBe(4);
  });
});

describe("Temps restants dans l'accord", () => {
  test("avec une rythmique : au 1er temps il en reste tous, au dernier il en reste 1", () => {
    const steps = grooveSteps(4);
    expect(beatsLeftFromGroove(0, 0, steps, 4, 8)).toBe(8);
    expect(beatsLeftFromGroove(0, 7, steps, 4, 8)).toBe(1);
  });

  test("progression impaire : le dernier accord est doublé pour les phrases de la rythmique, et compte comme un seul accord deux fois plus long", () => {
    const steps = grooveSteps(3);
    expect(steps).toEqual([0, 1, 2, 2]);
    expect(beatsLeftFromGroove(2, 0, steps, 3, 4)).toBe(8); // première copie : ses 4 temps et les 4 de la seconde
    expect(beatsLeftFromGroove(3, 3, steps, 3, 4)).toBe(1);
    expect(grooveSteps(4)).toEqual([0, 1, 2, 3]);
  });

  test("pendant le décompte, pas de temps restant (rien à anticiper)", () => {
    expect(beatsLeftFromGroove(0, undefined, grooveSteps(4), 4, 8)).toBe(99);
  });

  test("sans rythmique (nappe) : l'accord en cours et ses temps restants d'après la position dans l'audio", () => {
    const beatMs = 500; // 120 à la noire
    const seg = 4 * beatMs; // 1 mesure par accord
    expect(beatsLeftFromPad(0, seg, beatMs, 4, 3)).toEqual({ i: 0, left: 4 });
    expect(beatsLeftFromPad(1600, seg, beatMs, 4, 3)).toEqual({ i: 0, left: 1 });
    expect(beatsLeftFromPad(2100, seg, beatMs, 4, 3)).toEqual({ i: 1, left: 4 });
    expect(beatsLeftFromPad(99999, seg, beatMs, 4, 3).i).toBe(2); // jamais au-delà du dernier accord
  });
});

describe("Anticipation de l'accord suivant", () => {
  const base = { playing: true, paused: false, counting: false, loop: true, at: 0, n: 4 };

  test("s'affiche quand il reste au plus le nombre de temps choisi", () => {
    expect(anticipating({ ...base, left: 1, anticBeats: 1 })).toBe(true);
    expect(anticipating({ ...base, left: 2, anticBeats: 1 })).toBe(false);
    expect(anticipating({ ...base, left: 2, anticBeats: 2 })).toBe(true);
  });

  test("valse (bug 1.132) : au dernier temps d'un accord de 2 mesures, l'accord suivant est annoncé", () => {
    const steps = grooveSteps(4);
    const { heard, anticBeats } = chordTiming(2, "valse", 1);
    // 6 temps entendus : le 6e (b = 5) est le dernier
    const left = beatsLeftFromGroove(0, 5, steps, 4, heard);
    expect(left).toBe(1);
    expect(anticipating({ ...base, left, anticBeats })).toBe(true);
    // « 1 mesure » : dès le 4e temps (le 1er de la 2e mesure de 3)
    const bar = chordTiming(2, "valse", 4);
    expect(anticipating({ ...base, left: beatsLeftFromGroove(0, 3, steps, 4, bar.heard), anticBeats: bar.anticBeats })).toBe(true);
    expect(anticipating({ ...base, left: beatsLeftFromGroove(0, 2, steps, 4, bar.heard), anticBeats: bar.anticBeats })).toBe(false);
  });

  test("ni pendant le décompte, ni à l'arrêt, ni sans anticipation, ni avec un seul accord", () => {
    expect(anticipating({ ...base, left: 1, anticBeats: 1, counting: true })).toBe(false);
    expect(anticipating({ ...base, left: 1, anticBeats: 1, playing: false })).toBe(false);
    expect(anticipating({ ...base, left: 1, anticBeats: 0 })).toBe(false);
    expect(anticipating({ ...base, left: 1, anticBeats: 1, n: 1 })).toBe(false);
  });

  test("en pause, l'écran garde l'anticipation qui était affichée", () => {
    expect(anticipating({ ...base, playing: false, paused: true, left: 1, anticBeats: 1 })).toBe(true);
  });

  test("sans boucle, rien n'est annoncé après le dernier accord", () => {
    expect(anticipating({ ...base, loop: false, at: 3, left: 1, anticBeats: 1 })).toBe(false);
    expect(anticipating({ ...base, loop: true, at: 3, left: 1, anticBeats: 1 })).toBe(true);
  });
});

describe("Barre de progression de l'accord", () => {
  test("pleine pour les accords passés, vide pour les suivants, et se remplit temps par temps pour l'accord en cours", () => {
    expect(progressWidth(0, 2, false, 99, 8)).toBe("100%");
    expect(progressWidth(3, 2, false, 99, 8)).toBe("0%");
    expect(progressWidth(2, 2, true, 8, 8)).toBe("12.5%");
    expect(progressWidth(2, 2, true, 1, 8)).toBe("100%");
    expect(progressWidth(2, 2, true, 99, 8)).toBe("0%"); // pendant le décompte
  });

  test("valse : 6 temps, la barre est pleine au 6e", () => {
    expect(progressWidth(0, 0, true, 1, 6)).toBe("100%");
    expect(progressWidth(0, 0, true, 6, 6)).toBe(`${(1 / 6) * 100}%`);
  });
});
