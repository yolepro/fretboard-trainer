import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useBusyWhile } from "@/src/busy";
import { GuitarLoader } from "@/src/components/GuitarLoader";
import { clampTempo, useSharedLoop, useSharedMetronome, useSharedScale, useSharedTempo } from "@/src/playPrefs";
import { TransportButton } from "@/src/components/TransportButton";
import { useTheory } from "@/src/help/useTheory";
import { useKeepAwakeWhile } from "@/src/keepAwake";
import { shortName } from "@/src/music/shortNames";
import { resumeWebAudio, stopWebNotes, webAudioScheduling } from "@/src/audio/webAudio";
import { KeyWheelView, useSheetWheelSize } from "@/src/components/KeyWheel";
import { NeckArrows } from "@/src/components/NeckArrows";
import { Pill, PillRow } from "@/src/components/Pill";
import { Sheet } from "@/src/components/Sheet";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Metronome, Play, Repeat, Stop } from "phosphor-react-native";

import { Fretboard, fitScale } from "@/src/components/Fretboard";
import { ScalePicker } from "@/src/components/ScalePicker";
import { Chip, ChipRow, SectionLabel } from "@/src/components/Chip";
import { Score, useScore } from "@/src/components/Score";
import { runSequence } from "@/src/audio/sequencer";
import { playRendered, prerender, renderedPlayback, type RenderSpec } from "@/src/audio/render";
import { StudioBackground } from "@/src/components/StudioBackground";
import { ExerciseHeader } from "@/src/components/ExerciseFrame";
import { playClick, playNote, preloadClicks, preloadNotes, initAudio } from "@/src/audio/sampler";
import { arpeggioPosition, upAndDown } from "@/src/music/arpPositions";
import { EXTENTS, positionLadder, windowNotes, type Extent } from "@/src/music/exercises";
import { RotateHint } from "@/src/components/RotateHint";
import { useStringsLabel } from "@/src/components/useStringsLabel";
import { STRING_SETS, stringPath, stringWindow, type StringCount } from "@/src/music/strings";
import {
  CHORDS,
  DEGREE_META,
  SCALES,
  TUNING,
  buildDegreeMap,
  degreeKeyFromNum,
  formulaDegrees,
  pcOf,
  boxVariant,
  hasFullSecond,
  playbackPath,
  scaleBoxes,
  type DegreeKey,
} from "@/src/music/theory";
import { usesNativeTabs } from "@/src/navigation";
import { useSettings, useFormulaNames, useKeyNames, useChordSym } from "@/src/settings";
import { SHARED, usePref, okPc } from "@/src/prefs";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { tr } from "@/src/i18n";

export type ExploreMode = "scale" | "chord";
type Mode = ExploreMode;

/**
 * Explorer: « Les gammes » / « Les arpèges » — the whole neck, the score, playback.
 * `byString` (FS-104, « Gammes corde par corde »): the scale on one string or two neighbouring ones along the neck; the
 * arrows change strings instead of positions.
 */
export function ExplorerScreen({ initialMode, byString = false, onBack }: { initialMode: ExploreMode; byString?: boolean; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const bottomChrome = usesNativeTabs ? insets.bottom : 0;
  const styles = useStyles();
  const { colors } = useTheme();
  const { settings, update } = useSettings();
  const sym = useChordSym(); // ∆7 / ø or maj7 / m7♭5 (M2)

  const [mode, setMode] = useState<Mode>(initialMode);
  const [rootPc, setRootPc] = usePref<number>(SHARED, "key", 0, okPc);
  const [scaleId, setScaleId] = useSharedScale(); // 1.121: one scale for the whole app
  const [chordId, setChordId] = usePref(`explorer:${initialMode}`, "chord", "maj7", (id) => CHORDS.some((c) => c.id === id));
  // All notes share one color; selected degrees get their own color (tonic by default)
  const [colored, setColored] = useState<Set<DegreeKey>>(new Set(["root"]));
  const [position, setPosition] = useState<number | null>(0); // scale mode opens on Pos. 1
  // Per-position variant: 0 = 1/2 (low), 1 = 2/2 (same box 12 frets higher)
  const [variants, setVariants] = useState<number[]>([]);
  const [active, setActive] = useState<{ midi: number; string: number; fret: number } | null>(null);
  const [playing, setPlaying] = useState(false);
  const [preparing, setPreparing] = useState(false); // the sound is being mixed
  useBusyWhile(preparing, 120);
  const theory = useTheory(byString ? "approach-strings" : mode === "scale" ? "scales" : "chords"); // the « Théorie » page: the title opens it
  useKeepAwakeWhile(playing); // FS-52: the screen stays on while it plays
  const [stepIdx, setStepIdx] = useState<number | null>(null);
  const [stringCount, setStringCount] = usePref<StringCount>("explorer:strings", "count", 1, (n) => n === 1 || n === 2);
  const [stringSet, setStringSet] = usePref<number>("explorer:strings", "set", 4, (n) => Number.isInteger(n) && n >= 0 && n < 6); // the B string
  const [extent, setExtent] = usePref<Extent>("explorer:strings", "extent", "octave", (x) => EXTENTS.some((e) => e.id === x)); // FS-108
  const stringSets = STRING_SETS[stringCount];
  const setI = Math.min(stringSet, stringSets.length - 1);
  const [roundTrip, setRoundTrip] = usePref("explorer:chord", "roundTrip", true); // the arpeggios (FS-82): up and down, or up only
  const [startOnRoot, setStartOnRoot] = usePref(`explorer:${initialMode}`, "startOnRoot", true);
  // One focused sheet per pill, and the key wheel.
  const [sheet, setSheet] = useState<null | "extent" | "formula" | "display">(null);
  const closeSheet = () => setSheet(null);
  // Listening: eighth notes at this tempo (quarter note), with the same options as the Doigté section.
  const [bpmPref, setBpm] = useSharedTempo(); // 1.121: shared
  const bpm = clampTempo(bpmPref, 30, 200);
  const [loop, setLoop] = useSharedLoop();
  const [metronome, setMetronome] = useSharedMetronome();
  const [beat, setBeat] = useState<number | null>(null);
  const cancelRef = useRef<(() => void) | null>(null);

  // Landscape: frets 0→16 minimum fit on screen, rows sized to the available height.
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const usableW = width - insets.left - insets.right - 8;
  // Portrait, arpeggios: up to 8 frets from the low E to the high e, all on screen.
  const fretScale = isLandscape ? fitScale(usableW, 16) : mode === "chord" ? Math.min(1, usableW / 600) : 1;
  // Landscape: the tab bar sits at the top right, over the header (no bottom bar).
  const tabBarH = usesNativeTabs || width > height ? 0 : 49 + insets.bottom;
  useEffect(() => {
    initAudio();
    preloadClicks();
    return () => cancelRef.current?.();
  }, []);

  const formula = useMemo(
    () => (mode === "scale" ? SCALES.find((s) => s.id === scaleId)! : CHORDS.find((c) => c.id === chordId)!),
    [mode, scaleId, chordId],
  );
  const nameOf = useFormulaNames(rootPc, formula); // the notes spelled as in the scale / chord (M1)
  const degreeMap = useMemo(() => buildDegreeMap(rootPc, formula), [rootPc, formula]);
  const degrees = useMemo(() => formulaDegrees(formula), [formula]);
  const visibleLayers = useMemo(() => new Set(degrees), [degrees]);
  const coloredLayers = colored;
  // For scales, windows are widened so the visible notes form an unbroken run of the scale (chords keep the raw box).
  const boxes = useMemo(() => scaleBoxes(rootPc, formula, mode === "scale"), [rootPc, formula, mode, settings.fretCount]);
  // Scales don't have the same number of positions: drop a selection that no longer exists.
  useEffect(() => {
    if (position !== null && position >= boxes.length) {
      setPosition(mode === "scale" && boxes.length > 0 ? 0 : null);
      setVariants([]);
    }
  }, [boxes.length, position, mode]);
  // Coming back to scales (from chords): Pos. 1 again.
  useEffect(() => {
    if (mode === "scale") {
      setPosition(0);
      setVariants([]);
    }
  }, [mode]);
  // 2/2 only where the position fits on the neck (setting: 20–24 frets).
  const hasSecond = useMemo(
    () =>
      boxes.map((b) => hasFullSecond(b, settings.fretCount)),
    [boxes, settings.fretCount],
  );
  const variant = position !== null && hasSecond[position] ? (variants[position] ?? 0) : 0;
  // Memoized so the Fretboard's scroll effect only fires when the window really changes.
  const windowRange = useMemo(
    () => (byString ? stringWindow(rootPc, formula, stringSets[setI], settings.fretCount, extent) : position !== null && boxes[position] ? (mode === "chord" ? arpeggioPosition(rootPc, formula, boxVariant(boxes[position], variant), settings.fretCount) : boxVariant(boxes[position], variant)) : null),
    [boxes, position, variant, mode, byString, rootPc, formula, stringSets, setI, settings.fretCount, extent],
  );

  // The notes "Écouter" plays: also what the score under the neck shows.
  // With a scale position selected: every note of the position, from its lowest note (or lowest root) upward.
  // Otherwise: from the root up to the octave.
  const up = useMemo(() => {
    if (byString) return stringPath(rootPc, formula, stringSets[setI], settings.fretCount, extent);
    if (windowRange) {
      // A position is selected: every note of the position, scales (contiguous ladder) and chords (all chord tones).
      let ladder = mode === "scale" ? positionLadder(rootPc, formula, windowRange) : windowNotes(rootPc, formula, windowRange);
      if (startOnRoot) {
        const r = ladder.findIndex((st) => pcOf(st.midi) === pcOf(rootPc));
        if (r > 0) ladder = ladder.slice(r);
      }
      if (ladder.length) return ladder;
    }
    return playbackPath(rootPc, formula, mode === "scale", windowRange);
  }, [rootPc, formula, mode, windowRange, startOnRoot, settings.fretCount, byString, stringSets, setI, extent]);
  const path = useMemo(() => (mode === "chord" && roundTrip ? upAndDown(up, loop) : up), [up, mode, roundTrip, loop]);
  useEffect(() => {
    preloadNotes(path.map((st) => st.midi));
  }, [path]);
  useEffect(() => {
    setStepIdx(null);
  }, [path]);
  // Any change of what is played stops the playback (a loop would otherwise go on with the old notes).
  useEffect(() => {
    cancelRef.current?.();
    cancelRef.current = null;
    setPlaying(false);
    setBeat(null);
  }, [path, bpm, loop, metronome]);
  const showScore = !isLandscape || settings.showScoreLandscape;
  // Landscape: the tablature is shown only when the screen is tall enough (tablets); phones keep the staff alone.
  // Arpeggios: the badges sit above the neck, not on the high e string, where the position now goes further (FS-82).
  const badgeH = mode === "chord" ? 28 : 0;
  const landscapeRoom = height - badgeH - insets.top - tabBarH - bottomChrome - 52 - 22 - 8 - 6 * 22 - 6;
  const tabOn = settings.showTab && (!isLandscape || landscapeRoom >= 188);
  const { layout } = useScore(path, "path", 2, rootPc, formula, tabOn, false, bpm);
  const rowH = isLandscape
    ? Math.max(
        showScore ? 22 : 26,
        Math.min(34, Math.floor((height - badgeH - insets.top - tabBarH - bottomChrome - 52 - 22 - 8 - (showScore ? layout.height + 6 : 0)) / 6)),
      )
    : 34;

  // Tap a position to select it; tap the selected one again to switch between 1/2 and 2/2.
  // Changing position (or going back to "Tout le manche") puts every position back on 1/2.
  const selectPosition = useCallback(
    (i: number | null) => {
      if (i !== null && i === position) {
        if (!hasSecond[i]) return; // no 2/2 here
        setVariants((prev) => {
          const next = Array.from({ length: boxes.length }, (_, k) => prev[k] ?? 0);
          next[i] = next[i] === 1 ? 0 : 1;
          return next;
        });
      } else {
        setVariants([]);
        setPosition(i);
      }
    },
    [position, boxes.length, hasSecond],
  );

  const onNotePress = useCallback(
    (midi: number, s: number, f: number) => {
      setActive({ midi, string: s, fret: f });
      Haptics.selectionAsync().catch(() => {});
      if (settings.soundOnTap) playNote(midi, settings.volume);
    },
    [settings.soundOnTap, settings.volume],
  );

  const toggleLayer = (d: DegreeKey) => {
    setColored((prev) => {
      const next = new Set(prev);
      if (next.has(d)) next.delete(d);
      else next.add(d);
      return next;
    });
  };

  // "Écouter": climbs from the root (inside the selected position) to the root one octave above, then stops.
  // Each note is highlighted on the neck while it sounds, at the place closest to the left of the position.
  // Count-in (Réglages › Exercices, E2): none, 2 bars, or one bar — its second half ("3, 4") when the tempo is under 70.
  const countBeats = settings.countIn === 0 ? 0 : settings.countIn === 2 ? 8 : bpm < 70 ? 2 : 4;
  const countFirst = countBeats === 2 ? 2 : 0; // the beat the count-in starts on
  // iPhone / Android: the whole sequence is mixed ahead into one sound file (render.ts), so the rhythm no longer depends on
  // the JavaScript thread; it is mixed while nothing plays, a moment after each change.
  const renderSpec = (): RenderSpec => ({
    midis: path.map((st) => st.midi),
    noteMs: 60000 / bpm / 2,
    beatMs: 60000 / bpm,
    beats: countBeats,
    firstBeat: countFirst,
    loop,
    volume: settings.volume,
    metronome: metronome ? { barPulses: 4, volume: settings.volume } : null,
  });
  useEffect(() => {
    if (!renderedPlayback || playing || !path.length) return;
    let drop: (() => void) | null = null;
    const id = setTimeout(() => (drop = prerender(renderSpec())), 700);
    return () => {
      clearTimeout(id);
      drop?.(); // changed before the end: this mix is no longer needed
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, bpm, loop, metronome, settings.volume, countBeats, playing]);
  const showPathStep = (i: number) => {
    const step = path[i];
    setStepIdx(i);
    setActive(step.loc ? { midi: step.midi, string: step.loc.string, fret: step.loc.fret } : null);
  };
  const endPlay = () => {
    cancelRef.current = null;
    setPlaying(false);
    setActive(null);
    setStepIdx(null);
    setBeat(null);
  };
  const playFormula = () => {
    if (playing) {
      cancelRef.current?.();
      endPlay();
      return;
    }
    if (!path.length) return;
    if (renderedPlayback) {
      let cancelled = false;
      cancelRef.current = () => {
        cancelled = true;
        setPreparing(false);
      };
      setPlaying(true);
      setPreparing(true);
      // The screen follows the sound itself (its position in the file), not a separate timer.
      playRendered(renderSpec(), {
        onBeat: (b) => setBeat(((countFirst + b) % 4) + 1),
        onNote: (i) => {
          if (i === 0) setBeat(null);
          showPathStep(i);
        },
        onEnd: endPlay,
        cancelled: () => cancelled,
      }).then((h) => {
        if (cancelled) {
          h?.stop();
          return;
        }
        setPreparing(false);
        if (!h) {
          playLive(); // could not load the mixed file: the live sampler plays it
          return;
        }
        cancelRef.current = h.stop;
      });
      return;
    }
    playLive();
  };
  const playLive = () => {
    resumeWebAudio();
    cancelRef.current = runSequence({
      length: path.length,
      noteMs: 60000 / bpm / 2,
      beatMs: 60000 / bpm,
      beats: countBeats,
      loop,
      leadMs: 30,
      onBeat: (b) => {
        if (!webAudioScheduling) playClick((countFirst + b) % 4, settings.volume);
        setBeat(((countFirst + b) % 4) + 1);
      },
      onClick: metronome ? (k) => playClick(k % 4, settings.volume) : undefined,
      // Web: sounds scheduled ahead on the audio clock (notes, count-in and metronome stay exactly together).
      audio: webAudioScheduling
        ? {
            beat: (b, at) => playClick((countFirst + b) % 4, settings.volume, at),
            note: (i, at) => playNote(path[i].midi, settings.volume, at),
            click: metronome ? (k, at) => playClick(k % 4, settings.volume, at) : undefined,
            cancel: stopWebNotes,
          }
        : undefined,
      onNote: (i) => {
        if (i === 0) setBeat(null);
        const step = path[i];
        if (!webAudioScheduling) playNote(step.midi, settings.volume);
        setStepIdx(i);
        setActive(step.loc ? { midi: step.midi, string: step.loc.string, fret: step.loc.fret } : null);
      },
      onEnd: () => {
        cancelRef.current = null;
        setPlaying(false);
        setActive(null);
        setStepIdx(null);
        setBeat(null);
      },
    });
    setPlaying(true);
  };

  const tapScoreNote = useCallback(
    (i: number) => {
      if (playing) return;
      const step = path[i];
      if (!step) return;
      playNote(step.midi, settings.volume);
      setStepIdx(i);
      setActive(step.loc ? { midi: step.midi, string: step.loc.string, fret: step.loc.fret } : null);
    },
    [playing, path, settings.volume],
  );

  const positionLabel = position === null ? tr("Tout le manche") : hasSecond[position] ? `Pos. ${position + 1} · ${variant + 1}/2` : `Pos. ${position + 1}`;
  // FS-42: one button for the key and the colour (the scale or the chord): « C · Majeure », « A · Dorien », « C∆7 ».
  const formulaPillLabel =
    mode === "scale"
      ? `${nameOf(rootPc)} · ${isLandscape ? shortName(formula) : tr(formula.name)}`
      : isLandscape
        ? `${nameOf(rootPc)}${sym(formula.symbol ?? "")}`
        : `${nameOf(rootPc)}${sym(formula.symbol ?? "")} · ${tr(formula.name)}`;
  const wheelSize = useSheetWheelSize();

  const legend = (
    <ChipRow testID="layer-legend">
      {degrees.map((d) => (
        <Chip key={d} testID={`layer-toggle-${d}`} label={tr(DEGREE_META[d].label)} dotColor={colors[DEGREE_META[d].color]} selected={colored.has(d)} onPress={() => toggleLayer(d)} />
      ))}
    </ChipRow>
  );

  // ---- Sheets: one per pill ----
  // FS-50: the position is changed with the arrows on the neck; « départ » moved to the display sheet.
  const startBlock = windowRange && !byString ? (
    <>
      <SectionLabel>{tr("Écoute et partition : départ")}</SectionLabel>
      <ChipRow testID="manche-start-selector">
        <Chip testID="manche-start-lowest" label={tr("Note la plus grave")} selected={!startOnRoot} onPress={() => setStartOnRoot(false)} />
        <Chip testID="manche-start-root" label={tr("Tonique")} selected={startOnRoot} onPress={() => setStartOnRoot(true)} />
      </ChipRow>
    </>
  ) : null;
  const tripBlock = mode === "chord" ? (
    <>
      <SectionLabel>{tr("Écoute et partition : sens")}</SectionLabel>
      <ChipRow testID="manche-trip-selector">
        <Chip testID="manche-trip-both" label={tr("Aller-retour")} selected={roundTrip} onPress={() => setRoundTrip(true)} />
        <Chip testID="manche-trip-up" label={tr("Montée seule")} selected={!roundTrip} onPress={() => setRoundTrip(false)} />
      </ChipRow>
    </>
  ) : null;
  // The steps of the arrows follow the neck, from the nut to the body: Pos. 1, Pos. 2… then the 2/2 an octave up.
  // « Tout le manche » is its own button on the neck (the arrows bring back the last position).
  const steps = useMemo(() => {
    const out: { p: number; v: number; at: number }[] = [];
    boxes.forEach((b, i) => {
      out.push({ p: i, v: 0, at: boxVariant(b, 0).min });
      if (hasSecond[i]) out.push({ p: i, v: 1, at: boxVariant(b, 1).min });
    });
    return out.sort((a, b) => a.at - b.at || a.p - b.p);
  }, [boxes, hasSecond]);
  const lastStep = useRef({ p: 0, v: 0 });
  if (position !== null) lastStep.current = { p: position, v: variant };
  const goStep = (st: { p: number; v: number }) => {
    setPosition(st.p);
    setVariants(Array.from({ length: boxes.length }, (_, k) => (k === st.p ? st.v : 0)));
  };
  const stepAt = Math.max(0, steps.findIndex((st) => st.p === position && st.v === variant));
  const stepBy = (d: number) => {
    const next = stepAt + d;
    if (next >= 0 && next < steps.length) goStep(steps[next]); // no wrap: the arrows stop at the ends of the neck
  };
  const toggleAll = () => {
    if (position !== null) {
      setPosition(null);
      setVariants([]);
    } else goStep(boxes[lastStep.current.p] ? lastStep.current : { p: 0, v: 0 });
  };
  const title = byString ? tr("Gammes corde par corde") : mode === "scale" ? tr("Les gammes") : tr("Les arpèges");
  const stringLabel = useStringsLabel()(stringSets[setI]);
  const stringChips = byString ? (
    <>
      <Chip testID="strings-1" label={tr("1 corde")} selected={stringCount === 1} onPress={() => setStringCount(1)} />
      <Chip testID="strings-2" label={tr("2 cordes")} selected={stringCount === 2} onPress={() => setStringCount(2)} />
      <Pill testID="pill-extent" label={tr(EXTENTS.find((e) => e.id === extent)!.name)} onPress={() => setSheet("extent")} />
    </>
  ) : null;
  const displaySheet = (
    <>
      {startBlock}
              {tripBlock}
      <SectionLabel>{tr("Partition")}</SectionLabel>
      <ChipRow testID="manche-tab-selector">
        <Chip testID="manche-tab-on" label={tr("Notes + tablature")} selected={settings.showTab} onPress={() => update({ showTab: true })} />
        <Chip testID="manche-tab-off" label={tr("Notes seules")} selected={!settings.showTab} onPress={() => update({ showTab: false })} />
      </ChipRow>
      <SectionLabel>{tr("Partition en paysage")}</SectionLabel>
      <ChipRow testID="manche-score-landscape">
        <Chip testID="manche-score-landscape-on" label={tr("Affichée")} selected={settings.showScoreLandscape} onPress={() => update({ showScoreLandscape: true })} />
        <Chip testID="manche-score-landscape-off" label={tr("Masquée")} selected={!settings.showScoreLandscape} onPress={() => update({ showScoreLandscape: false })} />
      </ChipRow>
      <SectionLabel>{tr("Étiquettes")}</SectionLabel>
      <ChipRow testID="manche-label-selector">
        <Chip testID="manche-label-note" label={tr("Noms des notes")} selected={settings.labelMode === "note"} onPress={() => update({ labelMode: "note" })} />
        <Chip testID="manche-label-degree" label={tr("Degrés")} selected={settings.labelMode === "degree"} onPress={() => update({ labelMode: "degree" })} />
      </ChipRow>
      {/* Landscape: the degree colors aren't under the score, they are here. */}
      {isLandscape ? (
        <>
          <SectionLabel>{tr("Couleurs des degrés")}</SectionLabel>
          {legend}
        </>
      ) : null}
    </>
  );

  const playButton = (round: boolean) => (
    <Pressable
      testID="play-formula-button"
      onPress={playFormula}
      style={({ pressed }) => [round ? styles.playRound : styles.playBig, pressed && styles.pressed]}
      accessibilityLabel={playing ? tr("Stop") : tr("Écouter")}
    >
      {preparing ? <GuitarLoader size={round ? 26 : 30} ink={colors.onBrandPrimary} /> : playing ? <Stop size={round ? 20 : 22} color={colors.onBrandPrimary} weight="fill" /> : <Play size={round ? 20 : 22} color={colors.onBrandPrimary} weight="fill" />}
    </Pressable>
  );

  return (
    <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID="fretboard-screen">
      <StudioBackground />
      {isLandscape ? (
        // Landscape: one row aligned with the tab bar — like S'exercer.
        <ExerciseHeader onTitle={theory.onTitle}
          title={title}
          onBack={onBack}
          backLabel={tr("Explorer")}
          landscape
          testID="explorer"
          right={
            <>
          <View style={styles.headerPills}>
            <PillRow inset={false}>
              <Pill testID="pill-formula" label={formulaPillLabel} accent onPress={() => setSheet("formula")} />
            {stringChips}
              <Pill testID="pill-display" label={tr("Affichage")} icon="sliders" onPress={() => setSheet("display")} />
            </PillRow>
          </View>
          <View style={styles.transportPill} testID="transport-pill">
            {/* 1.120: one compound button (loop, metronome, tempo) — its panel opens under it. */}
            <TransportButton testID="tempo-button" bpm={bpm} min={30} max={200} onBpm={setBpm} loop={loop} onLoop={setLoop} metronome={metronome} onMetronome={setMetronome} count={beat} />
            {playButton(true)}
          </View>
            </>
          }
        />
      ) : (
        <>
          {/* The key, the scale / chord and the position are on the pills just below. */}
          <ExerciseHeader onTitle={theory.onTitle} title={title} onBack={onBack} backLabel={tr("Explorer")} landscape={false} testID="explorer" />
          <PillRow testID="manche-pills">
            <Pill testID="pill-formula" label={formulaPillLabel} accent onPress={() => setSheet("formula")} />
            {stringChips}
            <Pill testID="pill-display" label={tr("Affichage")} icon="sliders" onPress={() => setSheet("display")} />
          </PillRow>
        </>
      )}

      <View style={{ paddingTop: badgeH }}>
        <Fretboard
          fretScale={fretScale}
          rowH={rowH}
          degreeMap={degreeMap}
          visibleLayers={visibleLayers}
          coloredLayers={coloredLayers}
          windowRange={windowRange}
          labelMode={settings.labelMode}
          showNeutral={settings.showNeutral}
          nameOf={nameOf}
          activeMidi={active}
          onNotePress={onNotePress}
        />
        {byString ? (
          <NeckArrows label={stringLabel} onPrev={() => setStringSet(setI - 1)} onNext={() => setStringSet(setI + 1)} hasPrev={setI > 0} hasNext={setI < stringSets.length - 1} testID="manche-string-arrows" />
        ) : boxes.length > 0 ? (
          <NeckArrows label={positionLabel} onPrev={() => stepBy(-1)} onNext={() => stepBy(1)} all={{ on: position === null, onToggle: toggleAll }} hasPrev={stepAt > 0} hasNext={stepAt < steps.length - 1} testID="manche-position-arrows" />
        ) : null}
      </View>

      {byString ? <RotateHint /> : null}
      {isLandscape && showScore ? <Score layout={layout} activeIndex={stepIdx} onNotePress={tapScoreNote} testID="manche-score" /> : null}

      {!isLandscape ? (
        <>
          {/* Portrait: score, degree colors and intervals scroll between the neck and the playback bar (small phones). */}
          <ScrollView style={styles.middle} contentContainerStyle={styles.middleContent} showsVerticalScrollIndicator={false}>
          {showScore ? <Score layout={layout} activeIndex={stepIdx} onNotePress={tapScoreNote} testID="manche-score" /> : null}
          {legend}
          <View style={styles.formulaRow} testID="formula-intervals">
            {formula.intervals.map((i) => {
              const k = degreeKeyFromNum(i.num);
              return (
                <View key={`${i.semi}-${i.label}`} style={[styles.ivPill, { borderColor: colors[DEGREE_META[k].color] }]}>
                  <Text style={[styles.ivLabel, { color: colors[DEGREE_META[k].color] }]}>{i.label}</Text>
                  <Text style={styles.ivNote}>{nameOf(rootPc + i.semi)}</Text>
                </View>
              );
            })}
          </View>
          </ScrollView>
          {/* Playback bar: the same as in S'exercer (loop, metronome, tempo, play). */}
          <View style={[styles.bottom, { paddingBottom: bottomChrome + spacing.sm }]}>
            <View style={styles.playbar} testID="playback-bar">
              <Pressable testID="loop-toggle" onPress={() => setLoop(!loop)} style={({ pressed }) => [styles.barToggle, loop && styles.barToggleOn, pressed && styles.pressed]} accessibilityLabel={tr("Boucle")} accessibilityState={{ selected: loop }}>
                <Repeat size={20} color={loop ? colors.onBrandTertiary : colors.onSurfaceTertiary} weight="bold" />
              </Pressable>
              <Pressable testID="metronome-toggle" onPress={() => setMetronome(!metronome)} style={({ pressed }) => [styles.barToggle, metronome && styles.barToggleOn, pressed && styles.pressed]} accessibilityLabel={tr("Métronome")} accessibilityState={{ selected: metronome }}>
                <Metronome size={20} color={metronome ? colors.onBrandTertiary : colors.onSurfaceTertiary} weight="bold" />
              </Pressable>
              <TransportButton testID="tempo-button" variant="bar" bpm={bpm} min={30} max={200} onBpm={setBpm} loop={loop} onLoop={setLoop} metronome={metronome} onMetronome={setMetronome} count={beat} sub={tr("croches")} />
              {playButton(false)}
            </View>
          </View>
        </>
      ) : null}

      <ScalePicker
        visible={sheet === "formula"}
        onClose={closeSheet}
        mode={mode}
        onModeChange={setMode}
        scalesOnly
        hideLabels
        rootPc={rootPc}
        onRootChange={setRootPc}
        selectedId={mode === "scale" ? scaleId : chordId}
        onSelect={(id) => (mode === "scale" ? setScaleId(id) : setChordId(id))}
        nameOf={nameOf}
        positions={[]}
        selectedPosition={position}
        positionVariants={variants}
        onPositionChange={selectPosition}
        labelMode={settings.labelMode}
        onLabelModeChange={(m) => update({ labelMode: m })}
        title={tr("Tonalité et mode")}
        aside={<KeyWheelView size={wheelSize} rootPc={rootPc} nameOf={nameOf} onChange={setRootPc} />}
      />
      <Sheet visible={sheet === "extent"} onClose={closeSheet} title={tr("Étendue")} testID="extent-sheet">
        <ChipRow testID="strings-extent">
          {EXTENTS.map((e) => (
            <Chip key={e.id} testID={`strings-extent-${e.id}`} label={tr(e.name)} selected={extent === e.id} onPress={() => setExtent(e.id)} />
          ))}
        </ChipRow>
      </Sheet>
      <Sheet visible={sheet === "display"} onClose={closeSheet} title={tr("Affichage")} testID="manche-display-sheet">
        {displaySheet}
      </Sheet>
      {theory.page}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.surface },
  headerPills: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  playRound: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center" },
  playBig: { width: 56, height: 56, borderRadius: 28, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  middle: { flex: 1 },
  middleContent: { paddingBottom: spacing.sm },
  bottom: { paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  playbar: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.sm, borderRadius: 28, borderWidth: 1, borderColor: c.border, backgroundColor: c.panel },
  barToggle: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  barToggleOn: { backgroundColor: c.brandTertiary, borderColor: c.brandPrimary },
  barToggleSmall: { width: 40, height: 40, borderRadius: 20 },
  // Landscape: metronome + play grouped in one rounded square, same look as the setting pills.
  transportPill: { flexDirection: "row", alignItems: "center", gap: 6, padding: 4, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceTertiary, flexShrink: 0 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    gap: spacing.md,
  },
  // Phones in portrait: 4 round buttons of the same size, closer together, that never shrink or get pushed out.
  pickerBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    height: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: c.borderStrong,
    backgroundColor: c.surfaceTertiary,
  },
  playBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 44,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: c.brandPrimary,
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
  infoBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    height: 40,
    paddingHorizontal: spacing.lg,
  },
  segment: {
    flexDirection: "row",
    marginHorizontal: spacing.lg,
    marginBottom: spacing.xs,
    padding: 4,
    borderRadius: radius.pill,
    backgroundColor: c.surfaceTertiary,
  },
  formulaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    marginTop: spacing.md,
  },
  ivPill: {
    minWidth: 48,
    paddingVertical: 6,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1.5,
    alignItems: "center",
    backgroundColor: c.surfaceSecondary,
  },
  ivLabel: { fontFamily: fonts.display, fontSize: 14, fontWeight: "700" },
  ivNote: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceSecondary },
}));
