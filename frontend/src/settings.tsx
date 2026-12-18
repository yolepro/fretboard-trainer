import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { storage } from "@/src/utils/storage";
import { MAX_FRETS, MIN_FRETS, chordAccidental, chordSym, type ChordSymbols, isMinorSymbol, keyAccidental, noteName, setFretCount, type Accidental, type Formula, type Notation } from "@/src/music/theory";
import { formulaAccidental } from "@/src/music/score";
import { loadPrefs } from "@/src/prefs";
import { setMixLevels } from "@/src/audio/mix";
import { deviceLang, setLang, type Lang } from "@/src/i18n";
import { setColorScheme, type ThemeMode } from "@/src/theme";
import { setClickSound, type ClickSound } from "@/src/audio/click";
import { DEFAULT_FRETBOARD_STYLE, isFretboardStyle, type FretboardStyleId } from "@/src/fretboardStyles";

export type Settings = {
  /** App language (French or English); the device language by default. */
  language: Lang;
  /** 1.116 — Réglages › Thème: dark (default), day, or the phone's setting. */
  theme: ThemeMode;
  fretboardStyle: FretboardStyleId;
  notation: Notation;
  accidental: Accidental;
  labelMode: "note" | "degree";
  /** Score under the fretboard: show the tablature line too. */
  showTab: boolean;
  /** Landscape: show the score under the fretboard. */
  showScoreLandscape: boolean;
  showNeutral: boolean;
  soundOnTap: boolean;
  volume: number;
  a4: number;
  /** Challenges (S’exercer): answer by playing (mic), by touching the neck, or both. */
  challengeInput: "both" | "mic" | "touch";
  /** Oreille › Accords: how the chord is played. */
  chordStyle: "both" | "block" | "arp";
  /** Number of frets of the neck (20–24). */
  fretCount: number;
  /** Chord symbols: jazz (∆7, ø, °, +) or classic (maj7, m7♭5, dim, aug) — everywhere (M2). */
  chordSymbols: ChordSymbols;
  /** E6 — how an exercise starts the first time (or after « Réglages des exercices par défaut »). */
  startTempo: number;
  startGroove: "none" | "rock" | "jazz" | "bossa" | "funk" | "valse" | "ballade" | "blues";
  startMetronome: boolean;
  /** Bars counted in before an exercise plays (0, 1 or 2) — every exercise (E2). */
  countIn: 0 | 1 | 2;
  /** Étiquettes › Doigtés (FS-85): the fingers instead of names / degrees where an exercise has them. */
  showFingers: boolean;
  /** The pick strokes (⊓ down, V up) under the score of the scale up and down — whatever the labels (FS-85). */
  showPicks: boolean;
  /** E7 — the mix: guitar, bass (and the synth pads), drums, clicks (metronome, count-in); 0…1, on top of `volume`. */
  mixGuitar: number;
  mixBass: number;
  mixDrums: number;
  mixClick: number;
  /** FS-65 — the sound of every count-in and metronome click: the claves or an electronic tick. */
  clickSound: ClickSound;
  /** Set once the 1.84 default groove (Jazz) was applied to saved settings. */
  grooveDefaultV: number;
  /** Set once the 1.20 defaults (score + tab shown in both orientations) were applied to saved settings. */
  scoreDefaultsV: number;
};

const DEFAULTS: Settings = {
  language: deviceLang(),
  theme: "dark",
  fretboardStyle: DEFAULT_FRETBOARD_STYLE,
  notation: "english",
  accidental: "sharp",
  labelMode: "note",
  showTab: true,
  showScoreLandscape: true,
  showNeutral: false,
  soundOnTap: true,
  volume: 0.8,
  a4: 440,
  challengeInput: "both",
  chordStyle: "both",
  fretCount: 22,
  chordSymbols: "jazz",
  startTempo: 80,
  startGroove: "jazz", // Jazz whenever the exercise offers a groove
  startMetronome: false,
  countIn: 1,
  scoreDefaultsV: 1,
  grooveDefaultV: 1,
  mixGuitar: 1,
  showFingers: false,
  showPicks: true,
  mixBass: 1,
  mixDrums: 0.6, // the recorded kit (1.102) is louder than the synthesized one was
  mixClick: 1,
  clickSound: "clave",
};

const KEY = "fretstudio_settings_v2";

type Ctx = {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  nameOf: (pc: number) => string;
};

const SettingsContext = createContext<Ctx | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULTS);

  useEffect(() => {
    loadPrefs(); // the exercises' remembered choices (E9), ready before a screen opens
    storage.getItem(KEY, null).then((raw) => {
      if (typeof raw === "string") {
        try {
          const saved = JSON.parse(raw);
          const fc = Number(saved?.fretCount);
          const merged: Settings = {
            ...DEFAULTS,
            ...saved,
            // 1.103: « Basse, batterie » split in two — the bass keeps the old level.
            mixBass: typeof saved?.mixBass === "number" ? saved.mixBass : typeof saved?.mixBand === "number" ? saved.mixBand : DEFAULTS.mixBass,
            fretboardStyle: isFretboardStyle(saved?.fretboardStyle) ? saved.fretboardStyle : DEFAULT_FRETBOARD_STYLE,
            clickSound: saved?.clickSound === "tick" ? "tick" : "clave",
            theme: saved?.theme === "light" || saved?.theme === "system" ? saved.theme : "dark",
            language: saved?.language === "fr" || saved?.language === "en" ? saved.language : deviceLang(),
            fretCount: fc >= MIN_FRETS && fc <= MAX_FRETS ? Math.round(fc) : 22,
          };
          // 1.20: score + tablature are now shown by default in both orientations (also for already saved settings).
          if (!saved?.scoreDefaultsV) {
            merged.showScoreLandscape = true;
            merged.showTab = true;
            merged.scoreDefaultsV = 1;
            storage.setItem(KEY, JSON.stringify(merged));
          }
          // 1.84: the exercises start with the Jazz groove (also for already saved settings).
          if (saved?.grooveDefaultV !== 1) {
            merged.startGroove = "jazz";
            merged.grooveDefaultV = 1;
            storage.setItem(KEY, JSON.stringify(merged));
          }
          setSettings(merged);
        } catch {
          // keep defaults
        }
      }
    });
  }, []);

  // The music helpers read the neck length from the theory module: keep it in step before the screens render.
  setFretCount(settings.fretCount);
  setMixLevels({ guitar: settings.mixGuitar, bass: settings.mixBass, drums: settings.mixDrums, click: settings.mixClick });
  setClickSound(settings.clickSound); // the same click everywhere (click.ts)
  setLang(settings.language);

  // The theme: an override of the phone's light / dark setting (none for « Système »).
  useEffect(() => {
    setColorScheme(settings.theme === "system" ? null : settings.theme);
  }, [settings.theme]);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      storage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const nameOf = useCallback(
    (pc: number) => noteName(pc, settings.notation, settings.accidental),
    [settings.notation, settings.accidental],
  );

  const value = useMemo(() => ({ settings, update, nameOf }), [settings, update, nameOf]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings outside SettingsProvider");
  return ctx;
}

/**
 * Note names spelled for a key (M1): in F the B♭ is « B♭ » whatever the ♯ / ♭ setting, in E the G♯ is « G♯ ».
 * `majorPc`: the MAJOR key (a minor key: its relative major). The setting only names notes outside any key.
 */
export function useKeyNames(majorPc: number) {
  const { settings } = useSettings();
  const acc = keyAccidental(majorPc, settings.accidental);
  return useCallback((pc: number) => noteName(pc, settings.notation, acc), [settings.notation, acc]);
}
/** Note names spelled for a scale or a chord (its own notes decide: C phrygian → D♭ E♭ A♭ B♭, D lydian → G♯). */
export function useFormulaNames(rootPc: number, formula: Formula) {
  const { settings } = useSettings();
  const acc = formulaAccidental(rootPc, formula, settings.accidental);
  return useCallback((pc: number) => noteName(pc, settings.notation, acc), [settings.notation, acc]);
}
/** A chord's root name spelled in its own key (B♭m, E♭7, F♯m), for lists of chords of different roots. */
export function useChordRootName() {
  const { settings } = useSettings();
  return useCallback(
    (rootPc: number, symbol: string) => noteName(rootPc, settings.notation, chordAccidental(rootPc, isMinorSymbol(symbol), settings.accidental)),
    [settings.notation, settings.accidental],
  );
}
/** A key's name (the circle of fifths): each key spelled with its own signature — B♭, E♭, F♯… */
export function useKeyName() {
  const { settings } = useSettings();
  return useCallback(
    (majorPc: number, minor = false) =>
      minor ? noteName(majorPc + 9, settings.notation, keyAccidental(majorPc, settings.accidental)) : noteName(majorPc, settings.notation, keyAccidental(majorPc, settings.accidental)),
    [settings.notation, settings.accidental],
  );
}

/** A chord symbol (what follows the root) in the user's spelling: jazz ∆7 / ø, or classic maj7 / m7♭5 (M2). */
export function useChordSym() {
  const { settings } = useSettings();
  return useCallback((symbol: string) => chordSym(symbol, settings.chordSymbols), [settings.chordSymbols]);
}
