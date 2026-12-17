// Oreille : questions, intervalles sur le manche, points faibles, statistiques, détection de la hauteur.
import { INTERVALS, placeInterval } from "@/src/ear/intervals";
import { DEFAULT_OPTIONS, candidateKeys, intervalsForLevel, lowestPosition, makeQuestion, scaleIntervals } from "@/src/ear/questions";
import { targetStats, tops, type Attempt } from "@/src/ear/stats";
import { pickWeakKey, weaknessScores } from "@/src/ear/weakness";
import { detectPitch, rmsOf } from "@/src/music/yin";
import { TUNING, freqToMidiFloat, midiToFreq, pcOf } from "@/src/music/theory";

const seeded = (seed = 7) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const name = (pc: number) => ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"][pc];

describe("Intervalles", () => {
  test("12 intervalles, de la seconde mineure (1 demi-ton) à l'octave (12)", () => {
    expect(INTERVALS.map((i) => i.semi)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  test("placés comme un guitariste les joue : bon écart, sur le manche, sous la main si on change de corde", () => {
    const rand = seeded();
    for (const { semi } of INTERVALS)
      for (const down of [false, true])
        for (let n = 0; n < 30; n++) {
          const { root, other } = placeInterval(semi, down, rand);
          expect(other.midi - root.midi).toBe(down ? -semi : semi);
          [root, other].forEach((s) => {
            expect(TUNING[s.string] + s.fret).toBe(s.midi);
            expect(s.fret).toBeGreaterThanOrEqual(0);
            expect(s.fret).toBeLessThanOrEqual(15);
          });
          if (other.string !== root.string) expect(Math.abs(other.fret - root.fret)).toBeLessThanOrEqual(4);
        }
  });

  test("niveaux : 1 = la quinte seule, 5 = tous les intervalles de la gamme", () => {
    expect(intervalsForLevel("major", 1)).toEqual(["5"]);
    expect(intervalsForLevel("major", 5)).toEqual(scaleIntervals("major").map((i) => i.label));
    expect(scaleIntervals("major").map((i) => i.label)).toEqual(["2", "3", "4", "5", "6", "7"]);
  });
});

describe("Questions", () => {
  test("Trouve la note : la note demandée est bien sur la corde et la case indiquées", () => {
    for (const key of candidateKeys("board", DEFAULT_OPTIONS)) {
      const q = makeQuestion("board", DEFAULT_OPTIONS, name, key);
      expect(TUNING[q.string!] + q.fret!).toBe(q.targetMidi);
      expect(q.stat.key).toBe(key);
    }
  });

  test("Degré d'accord : la note à jouer est le bon degré de l'accord, à n'importe quelle octave", () => {
    for (const key of candidateKeys("degree", DEFAULT_OPTIONS)) {
      const q = makeQuestion("degree", DEFAULT_OPTIONS, name, key);
      expect(q.pitchClassOnly).toBe(true);
      expect(q.stat.key).toBe(key);
      expect(q.badge).toBe(key.split(":")[1]);
    }
  });

  test("Intervalle : la note à jouer est à l'intervalle annoncé au-dessus de la tonique jouée", () => {
    const o = { ...DEFAULT_OPTIONS, intervals: ["3", "5", "7"] };
    const semi: Record<string, number> = { "3": 4, "5": 7, "7": 11 };
    for (let n = 0; n < 50; n++) {
      const q = makeQuestion("interval", o, name);
      expect(q.targetMidi - q.playMidi).toBe(semi[q.badge!]);
    }
  });

  test("la position la plus basse d'une note : mi grave à vide, la (110 Hz) corde de la à vide", () => {
    expect(lowestPosition(40, false)).toEqual({ string: 5, fret: 0 });
    expect(lowestPosition(45, false)).toMatchObject({ fret: 0 });
  });
});

describe("Mes points faibles", () => {
  const at = (key: string, ms: number, errors = 0, t = 0): Attempt => ({ t, s: "board", key, ms, errors });

  test("une cible jamais demandée est faible ; 3 bonnes réponses rapides de suite la sortent de la liste", () => {
    const now = Date.now();
    const attempts = [at("a", 1000, 0, now - 3), at("a", 1000, 0, now - 2), at("a", 1000, 0, now - 1), at("b", 1000, 2, now - 3), at("b", 3000, 1, now - 2), at("b", 4000, 1, now - 1)];
    const [a, b, c] = weaknessScores(["a", "b", "c"], attempts, now);
    expect(a.weak).toBe(false);
    expect(b.weak).toBe(true);
    expect(b.reason?.kind).toBe("missed");
    expect(c).toMatchObject({ weak: true, tries: 0, reason: { kind: "new" } });
  });

  test("jamais deux fois de suite la même cible", () => {
    const scores = weaknessScores(["a", "b", "c"], []);
    let prev: string | undefined;
    for (let i = 0; i < 100; i++) {
      const k = pickWeakKey(scores, prev)!.key;
      expect(k).not.toBe(prev);
      prev = k;
    }
  });

  test("statistiques : taux d'erreur et temps médian des seules réponses trouvées ; classement à partir de 3 essais", () => {
    const s = targetStats([at("x", 1000), at("x", 3000, 1), at("x", 9000, 2), at("y", 500)]).get("x")!;
    expect(s.tries).toBe(3);
    expect(s.missed).toBe(2);
    expect(s.medianMs).toBe(2000); // la réponse ratée (2 erreurs) ne compte pas dans le temps
    expect(tops([s]).ranked).toBe(1);
  });
});

describe("Détection de la hauteur (micro)", () => {
  const sine = (freq: number, sr = 44100, n = 4096, amp = 0.3) => {
    const buf = new Float32Array(n);
    // une corde : fondamentale + harmoniques
    for (let i = 0; i < n; i++) buf[i] = amp * (Math.sin((2 * Math.PI * freq * i) / sr) + 0.5 * Math.sin((4 * Math.PI * freq * i) / sr) + 0.25 * Math.sin((6 * Math.PI * freq * i) / sr));
    return buf;
  };

  test("reconnaît chaque corde à vide et les notes aiguës, à moins de 10 centièmes de demi-ton", () => {
    for (const midi of [...TUNING, 72, 76, 81, 84]) {
      const f = detectPitch(sine(midiToFreq(midi)), 44100);
      expect(f).not.toBeNull();
      expect(Math.abs(freqToMidiFloat(f!.freq) - midi)).toBeLessThan(0.1);
      expect(pcOf(Math.round(freqToMidiFloat(f!.freq)))).toBe(pcOf(midi));
    }
  });

  test("le silence ne donne pas de note", () => {
    const silent = new Float32Array(4096);
    expect(rmsOf(silent)).toBe(0);
    expect(detectPitch(silent, 44100)).toBeNull();
  });
});
