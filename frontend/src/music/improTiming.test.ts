// Impro : le temps dans un accord — temps restants, anticipation de l'accord suivant, barre de progression.
import { SCALE_LEAD_MS, anticFor, anticipating, beatsLeftFromGroove, beatsLeftFromPad, beatsLeftFromPadBeats, chordAt, chordBeats, chordTiming, grooveSteps, progressWidth } from "@/src/music/improTiming";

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

describe("Accords d'une demi-mesure (FS-86, blues)", () => {
  test("durée entendue de chaque accord : sa part de mesure × la durée choisie × les temps d'une mesure", () => {
    expect(chordBeats([1, 0.5, 0.5], 1, 4)).toEqual([4, 2, 2]);
    expect(chordBeats([1, 0.5, 0.5], 2, 4)).toEqual([8, 4, 4]);
  });

  test("le blues jazz (15 accords sur 12 mesures) n'est pas complété : le nombre de mesures est déjà pair", () => {
    const lens = [1, 1, 1, 0.5, 0.5, 1, 1, 1, 1, 1, 1, 0.5, 0.5, 0.5, 0.5];
    expect(grooveSteps(15, lens)).toEqual([...Array(15).keys()]);
    expect(grooveSteps(3, [1, 1, 1])).toEqual([0, 1, 2, 2]); // 3 mesures : comme avant
  });

  test("avec une rythmique : un accord de 2 temps a 2 temps restants au 1er temps, 1 au 2e", () => {
    const heard = chordBeats([1, 0.5, 0.5], 1, 4);
    const steps = grooveSteps(3, [1, 0.5, 0.5]);
    expect(beatsLeftFromGroove(1, 0, steps, 3, heard)).toBe(2);
    expect(beatsLeftFromGroove(1, 1, steps, 3, heard)).toBe(1);
    expect(beatsLeftFromGroove(0, 0, steps, 3, heard)).toBe(4);
  });

  test("sans rythmique (nappe) : I7 (4 temps) puis I7 et V7 (2 temps chacun)", () => {
    const beatMs = 500;
    expect(beatsLeftFromPadBeats(0, beatMs, [4, 2, 2])).toEqual({ i: 0, left: 4 });
    expect(beatsLeftFromPadBeats(2100, beatMs, [4, 2, 2])).toEqual({ i: 1, left: 2 });
    expect(beatsLeftFromPadBeats(2600, beatMs, [4, 2, 2])).toEqual({ i: 1, left: 1 });
    expect(beatsLeftFromPadBeats(3100, beatMs, [4, 2, 2])).toEqual({ i: 2, left: 2 });
    expect(beatsLeftFromPadBeats(99999, beatMs, [4, 2, 2]).i).toBe(2);
  });

  test("anticipation « 1 mesure » sur un accord de 2 temps : annoncé 1 temps avant (pas pendant tout l'accord)", () => {
    expect(anticFor(4, 2, 0.5)).toBe(1);
    expect(anticFor(2, 2, 0.5)).toBe(1);
    expect(anticFor(1, 2, 0.5)).toBe(1);
    expect(anticFor(4, 4, 0.5)).toBe(3); // « 2 mesures » par accord : la demi-mesure dure 4 temps
  });

  test("un accord d'une mesure garde l'anticipation choisie", () => {
    expect(anticFor(4, 4, 1)).toBe(4);
    expect(anticFor(2, 8, 1)).toBe(2);
  });

  test("barre de progression d'un accord de 2 temps : à moitié au 1er temps, pleine au 2e", () => {
    expect(progressWidth(1, 1, true, 2, 2)).toBe("50%");
    expect(progressWidth(1, 1, true, 1, 2)).toBe("100%");
  });
});

describe("La gamme du prochain accord s'affiche juste avant le changement (pas après)", () => {
  const beats = [4, 2, 2]; // I7 (4 temps), I7 et V7 (2 temps)
  const lead = SCALE_LEAD_MS / 500; // à 120 bpm

  test("un quart de seconde avant le 5e temps, c'est déjà la gamme du 2e accord", () => {
    expect(SCALE_LEAD_MS).toBeGreaterThanOrEqual(150);
    expect(SCALE_LEAD_MS).toBeLessThanOrEqual(300);
    expect(chordAt(4 - 0.6, beats, 0, lead, true)).toEqual({ i: 0, beat: 3 });
    expect(chordAt(4 - 0.4, beats, 0, lead, true)).toEqual({ i: 1, beat: 0 });
    expect(chordAt(6 - 0.4, beats, 0, lead, true)).toEqual({ i: 2, beat: 0 });
  });

  test("en boucle, juste avant la fin, c'est déjà le 1er accord", () => {
    expect(chordAt(8 - 0.4, beats, 0, lead, true)).toEqual({ i: 0, beat: 0 });
  });

  test("sans boucle, le dernier accord reste jusqu'au bout", () => {
    expect(chordAt(8 - 0.4, beats, 0, lead, false)).toEqual({ i: 2, beat: 1 });
  });

  test("lecture repartie du 2e accord : les temps comptent depuis lui, et la boucle reprend au 1er accord", () => {
    expect(chordAt(0, beats, 1, lead, true)).toEqual({ i: 1, beat: 0 });
    expect(chordAt(2 - 0.4, beats, 1, lead, true)).toEqual({ i: 2, beat: 0 });
    expect(chordAt(4 - 0.4, beats, 1, lead, true)).toEqual({ i: 0, beat: 0 });
  });

  test("sans avance (les autres écrans), le changement tombe sur le temps", () => {
    expect(chordAt(4 - 0.1, beats, 0, 0, true)).toEqual({ i: 0, beat: 3 });
    expect(chordAt(4, beats, 0, 0, true)).toEqual({ i: 1, beat: 0 });
  });
});
