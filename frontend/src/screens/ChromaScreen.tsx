import React, { useCallback, useMemo, useState } from "react";
import { Text, View, useWindowDimensions } from "react-native";

import type { GrooveChoice } from "@/src/audio/groove";
import { playNote } from "@/src/audio/sampler";
import { resumeWebAudio } from "@/src/audio/webAudio";
import { Chip, ChipRow } from "@/src/components/Chip";
import { ExerciseFrame } from "@/src/components/ExerciseFrame";
import { Fretboard, fitScale, type ChordMark } from "@/src/components/Fretboard";
import { grooveLabel, type GrooveValue } from "@/src/components/GroovePicker";
import { TEMPO_MAX, TEMPO_MIN } from "@/src/components/PlayTempo";
import { Score, useScore } from "@/src/components/Score";
import { tr } from "@/src/i18n";
import { CHROMA_CARDS, lineOf, moves, type ChromaCardId, type ChromaExample } from "@/src/music/chromaLines";
import { noteName as spelledName } from "@/src/music/score";
import { SCALES, cellKey, pcOf, type BoxWindow, type DegreeKey, type IntervalDef } from "@/src/music/theory";
import { clampTempo, useSharedLoop, useSharedMetronome } from "@/src/playPrefs";
import { okGroove, okTempo, usePref } from "@/src/prefs";
import { useChromaPlayback } from "@/src/screens/chroma/useChromaPlayback";
import { useFormulaNames, useSettings } from "@/src/settings";
import { fonts, makeStyles, spacing } from "@/src/theme";

const NO_DEGREES = new Map<number, IntervalDef>();
const NO_LAYERS = new Set<DegreeKey>();
const MAJOR = SCALES.find((s) => s.id === "major")!;
const RHYTHMS: GrooveChoice[] = ["jazz", "none"];
const JAZZ: GrooveValue = { style: "jazz", guitar: true };
const okRhythm = (g: GrooveValue) => okGroove(g) && RHYTHMS.includes(g.style);
const C_SCALE = [0, 2, 4, 5, 7, 9, 11];
const C7_SCALE = [0, 2, 4, 5, 7, 9, 10];
const ZONE: BoxWindow = { min: 1, max: 7, cells: new Set() };

/** A small phone upright (iPhone SE): the examples on one row, a lower neck. */
function useCompact() {
  const { width, height } = useWindowDimensions();
  return height > width && height < 700;
}

/**
 * Explorer › Chromatismes, Notes d’approche, Enclosures: one phrase, a few examples. Touch one: the scale, then the figure
 * that ends it, are heard over the accompaniment. Always in C, always at the same place: only the figure changes.
 */
export function ChromaScreen({ card, onBack }: { card: ChromaCardId; onBack: () => void }) {
  const styles = useStyles();
  const { settings } = useSettings();
  const { title, examples } = CHROMA_CARDS[card];
  const [example, setExample] = useState<ChromaExample>(examples[0]);

  // Their own tempo and rhythm, kept apart from the exercises: bebop at 140, jazz or nothing.
  const [tempoPref, setTempo] = usePref<number>("chroma", "tempo", 140, okTempo);
  const tempo = clampTempo(tempoPref, TEMPO_MIN, TEMPO_MAX);
  const [loop, setLoop] = useSharedLoop();
  const [metronome, setMetronome] = useSharedMetronome();
  const [groove, setGroove] = usePref<GrooveValue>("chroma", "groove", JAZZ, okRhythm);
  const { play, stop, playing, preparing, count, active } = useChromaPlayback({ tempo, loop, metronome, groove, volume: settings.volume, countIn: settings.countIn });

  const compact = useCompact();
  const line = useMemo(() => lineOf(example), [example]);
  const steps = useMemo(() => line.map((n) => ({ midi: n.midi, loc: { string: n.string, fret: n.fret } })), [line]);
  const spelling = useMemo(() => line.map((n) => n.sp), [line]);
  const { layout } = useScore(steps, "path", 2, 0, MAJOR, settings.showTab, false, null, false, null, spelling);
  const nameOf = useFormulaNames(0, MAJOR);
  const written = (n: (typeof line)[number]) => spelledName(n.sp, settings.notation);

  // The colours of « Trouver les passages »: the scale in one light colour, the tonic in red, the move in violet — the
  // notes outside the scale filled, the target ringed.
  const marks = useMemo(() => {
    const out = new Map<string, ChordMark>();
    [...line].sort((a, b) => Number(a.role === "target") - Number(b.role === "target")).forEach((n) => {
      const label = spelledName(n.sp, settings.notation);
      const tonic = pcOf(n.midi) === 0;
      const outside = n.role === "figure" && !(example.chord ? C7_SCALE : C_SCALE).includes(pcOf(n.midi));
      out.set(cellKey(n.string, n.fret), outside ? { kind: "scale", degree: "root", label, colour: true } : { kind: "played", degree: "root", label, plain: !tonic, colour: n.role === "target" && example.id !== "plain" });
    });
    return out;
  }, [line, example, settings.notation]);
  const arcs = useMemo(() => moves(line, card === "chromatic"), [line, card]);

  // Always the same function: only the frets that change are drawn again at each note.
  const volume = settings.volume;
  const hear = useCallback(
    (midi: number) => {
      resumeWebAudio();
      playNote(midi, volume);
    },
    [volume],
  );
  const pick = (x: ChromaExample) => {
    setExample(x);
    play(x);
  };
  const chips = examples.map((x) => <Chip key={x.id} testID={`chroma-${x.id}`} label={tr(x.name)} selected={x.id === example.id} onPress={() => pick(x)} />);
  const choices = compact ? (
    <View style={[styles.bleed, styles.tightRow]}>
      <ChipRow testID="chroma-examples">{chips}</ChipRow>
    </View>
  ) : (
    <View style={styles.choices} testID="chroma-examples">{chips}</View>
  );
  // The end of the phrase: the figure and its target.
  const from = line.findIndex((n) => n.role === "figure");
  const end = example.id === "bebop" ? line.slice(0, 9) : from < 0 ? line.slice(0, 8) : line.slice(card === "chromatic" ? from - 1 : from);
  const text = (
    <View style={styles.text} accessibilityLiveRegion="polite">
      <Text style={styles.figure} testID="chroma-figure" numberOfLines={1} adjustsFontSizeToFit>{end.map(written).join(from < 0 || example.id === "bebop" ? " " : " → ")}</Text>
      <Text style={styles.body} testID="chroma-what">{tr(example.what)}</Text>
      <Text style={styles.hear}>{tr(example.hear)}</Text>
    </View>
  );
  const fretboard = (scale: number, rowH: number) => (
    <Fretboard
      fretScale={scale}
      rowH={rowH}
      degreeMap={NO_DEGREES}
      visibleLayers={NO_LAYERS}
      labelMode="note"
      showNeutral={false}
      nameOf={nameOf}
      onNotePress={hear}
      windowRange={ZONE}
      marks={marks}
      arcs={arcs}
      activeMidi={active === null ? null : line[active]}
    />
  );
  const score = (
    <Score
      layout={layout}
      activeIndex={active}
      onNotePress={(i) => hear(line[i].midi)}
      testID="chroma-score"
    />
  );

  return (
    <ExerciseFrame
      testID="chroma"
      theoryId={card}
      title={tr(title)}
      onBack={onBack}
      backLabel={tr("Explorer")}
      transport={{
        tempo,
        onTempo: setTempo,
        loop,
        onLoop: setLoop,
        metronome,
        onMetronome: setMetronome,
        count,
        preparing,
        sub: preparing ? tr("Préparation…") : grooveLabel(groove),
        groove,
        onGroove: setGroove,
        grooveOnly: RHYTHMS,
        playing,
        onPlay: () => (playing ? stop() : play(example)),
        testID: "chroma",
      }}
      pills={null}
      portrait={() => (
        <>
          {choices}
          {text}
          <View style={styles.bleed}>{fretboard(0.67, compact ? 20 : 28)}</View>
          <View style={[styles.bleed, compact && styles.tight]}>{score}</View>
        </>
      )}
      landscape={(leftW) => ({
        left: (
          <>
            {fretboard(fitScale(leftW, 12), 24)}
            {score}
          </>
        ),
        side: (
          <>
            {choices}
            {text}
          </>
        ),
      })}
    />
  );
}

const useStyles = makeStyles((c) => ({
  bleed: { marginHorizontal: -spacing.lg },
  tight: { marginBottom: 4 - spacing.lg },
  tightRow: { marginVertical: -6 },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  text: { gap: 2 },
  figure: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28, fontWeight: "700", color: c.onSurface },
  body: { fontFamily: fonts.text, fontSize: 14, lineHeight: 19, color: c.onSurface },
  hear: { fontFamily: fonts.text, fontSize: 14, lineHeight: 19, color: c.brandText },
}));
