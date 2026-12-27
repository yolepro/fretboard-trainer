// Défis d'oreille (FS-107) : le son de réussite ne couvre pas la guitare qui vient de jouer.
import { feedbackVolume } from "@/src/audio/feedback";

// Niveaux mesurés sur les fichiers (dB pondérés A, les 100 ms les plus fortes).
const LEVEL = { success: -10.7, error: -13.9, note: -19.5 };
const db = (gain: number) => 20 * Math.log10(gain);

describe("Reconnais l’accord, Reconnais l’intervalle", () => {
  test("la réussite est plus douce qu’une seule note de la guitare, l’erreur aussi", () => {
    const note = LEVEL.note + db(0.85);
    for (const k of ["success", "error"] as const) {
      const heard = LEVEL[k] + db(feedbackVolume(k, 1, { overGuitar: 1 }));
      expect(heard).toBeLessThan(note);
      expect(heard).toBeGreaterThan(note - 8); // on l'entend quand même
    }
  });

  test("guitare baissée dans le Mixage : le son de réussite baisse avec elle", () => {
    expect(feedbackVolume("success", 1, { overGuitar: 0.5 })).toBeCloseTo(feedbackVolume("success", 1, { overGuitar: 1 }) / 2);
  });

  test("les défis au micro gardent leurs niveaux : là, c’est ta guitare qui sonne", () => {
    expect(feedbackVolume("success", 0.8)).toBeCloseTo(0.44);
    expect(feedbackVolume("found", 1)).toBeCloseTo(0.45);
  });
});
