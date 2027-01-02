// FS-96 : chaque morceau (Improviser › Grilles) a sa tonalité, son tempo et sa rythmique ; tes changements sont
// retenus pour ce morceau, et « Réglages du morceau » les efface.
import { SONG_DEFAULTS, okTweaks, songSettings, tweakSong } from "@/src/music/songs";
import { groovesForBars, barsOf, improFamilyGroups } from "@/src/music/improProgs";

const grids = improFamilyGroups("grid").flatMap((g) => g.items);

describe("Les réglages d’origine de chaque morceau", () => {
  test("chaque grille a les siens, avec une rythmique qu’elle peut jouer et un tempo raisonnable", () => {
    for (const p of grids) {
      const d = SONG_DEFAULTS[p.id];
      expect(d).toBeDefined();
      const offered = groovesForBars(barsOf(p)); // undefined : toutes (pas de demi-mesure)
      expect(!offered || offered.includes(d.groove)).toBe(true);
      expect(d.tempo >= 60 && d.tempo <= 220).toBe(true);
      expect(d.key >= 0 && d.key < 12).toBe(true);
    }
  });

  test("les tonalités des disques : Autumn Leaves en Gm (sur B♭), Blue Bossa et le blues mineur en Cm (sur E♭), Satin Doll et All of Me en C", () => {
    expect(SONG_DEFAULTS.autumn.key).toBe(10);
    expect(SONG_DEFAULTS.bluebossa).toMatchObject({ key: 3, groove: "bossa" });
    expect(SONG_DEFAULTS.bluesmin.key).toBe(3);
    expect(SONG_DEFAULTS.satindoll.key).toBe(0);
    expect(SONG_DEFAULTS.allofme.key).toBe(0);
    expect(SONG_DEFAULTS.blues.groove).toBe("blues");
    expect(SONG_DEFAULTS.ipanema).toMatchObject({ key: 5, groove: "bossa" }); // F, comme dans iReal Pro
    expect(SONG_DEFAULTS.atrain).toMatchObject({ key: 0, groove: "jazz" }); // C, Medium Up Swing
  });
});

describe("Tes changements, morceau par morceau", () => {
  test("sans changement : les réglages d’origine", () => {
    expect(songSettings("bluebossa", {})).toEqual({ key: 3, tempo: SONG_DEFAULTS.bluebossa.tempo, groove: "bossa", custom: false });
  });

  test("un tempo changé est retenu, le reste reste d’origine", () => {
    const t = tweakSong("bluebossa", {}, { tempo: 180 });
    expect(t).toEqual({ tempo: 180 });
    expect(songSettings("bluebossa", t)).toEqual({ key: 3, tempo: 180, groove: "bossa", custom: true });
  });

  test("revenir à la valeur d’origine efface le changement (le morceau redevient « d’origine »)", () => {
    const t = tweakSong("bluebossa", { tempo: 180, key: 5 }, { tempo: SONG_DEFAULTS.bluebossa.tempo });
    expect(t).toEqual({ key: 5 });
    expect(songSettings("bluebossa", tweakSong("bluebossa", t, { key: 3 })).custom).toBe(false);
  });

  test("ce qui est gardé est vérifié à la lecture (une valeur abîmée ne casse rien)", () => {
    expect(okTweaks({ tempo: 120, groove: "jazz", key: 4 })).toBe(true);
    expect(okTweaks({ tempo: "vite" } as never)).toBe(false);
    expect(okTweaks({ key: 14 })).toBe(false);
    expect(okTweaks({ groove: "polka" } as never)).toBe(false);
  });
});
