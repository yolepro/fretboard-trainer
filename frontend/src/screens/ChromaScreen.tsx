import React, { useMemo, useState } from "react";
import { Text, View } from "react-native";

import { FOUR_FOUR } from "@/src/audio/groove";
import { playNote } from "@/src/audio/sampler";
import { resumeWebAudio } from "@/src/audio/webAudio";
import { Chip } from "@/src/components/Chip";
import { ExerciseFrame } from "@/src/components/ExerciseFrame";
import { Fretboard, fitScale, type ChordMark } from "@/src/components/Fretboard";
import { grooveLabel } from "@/src/components/GroovePicker";
import { TEMPO_MAX, TEMPO_MIN } from "@/src/components/PlayTempo";
import { Score, useScore } from "@/src/components/Score";
import { tr } from "@/src/i18n";
import { CHROMA_CARDS, lineOf, type ChromaCardId, type ChromaExample } from "@/src/music/chromaLines";
import { noteName as spelledName } from "@/src/music/score";
import { SCALES, cellKey, type BoxWindow, type DegreeKey, type IntervalDef } from "@/src/music/theory";
import { clampTempo, useSharedGroove, useSharedLoop, useSharedMetronome, useSharedTempo } from "@/src/playPrefs";
import { useChromaPlayback } from "@/src/screens/chroma/useChromaPlayback";
import { useChordSym, useFormulaNames, useSettings } from "@/src/settings";
import { fonts, makeStyles, spacing } from "@/src/theme";

const NO_DEGREES = new Map<number, IntervalDef>();
const NO_LAYERS = new Set<DegreeKey>();
const MAJOR = SCALES.find((s) => s.id === "major")!;
const ZONE: BoxWindow = { min: 1, max: 6, cells: new Set() };

/**
 * Explorer › Chromatismes, Notes d’approche, Enclosures: one phrase, a few examples. Touch one: the scale, then the figure
 * that ends it, are heard over the accompaniment. Always in C, always at the same place: only the figure changes.
 */
export function ChromaScreen({ card, onBack }: { card: ChromaCardId; onBack: () => void }) {
  const styles = useStyles();
  const { settings } = useSettings();
  const sym = useChordSym();
  const { title, idea, examples } = CHROMA_CARDS[card];
  const [example, setExample] = useState<ChromaExample>(examples[0]);

  const [tempoPref, setTempo] = useSharedTempo();
  const tempo = clampTempo(tempoPref, TEMPO_MIN, TEMPO_MAX);
  const [loop, setLoop] = useSharedLoop();
  const [metronome, setMetronome] = useSharedMetronome();
  const [shared, setGroove] = useSharedGroove();
  // The phrase is in 4/4: a waltz or a ballad chosen elsewhere is played as Jazz here.
  const groove = useMemo(() => (FOUR_FOUR.includes(shared.style) ? shared : { ...shared, style: "jazz" as const }), [shared]);
  const { play, stop, playing, preparing, count, active } = useChromaPlayback({ tempo, loop, metronome, groove, volume: settings.volume, countIn: settings.countIn });

  const line = useMemo(() => lineOf(example), [example]);
  const steps = useMemo(() => line.map((n) => ({ midi: n.midi, loc: { string: n.string, fret: n.fret } })), [line]);
  const spelling = useMemo(() => line.map((n) => n.sp), [line]);
  const { layout } = useScore(steps, "path", 2, 0, MAJOR, settings.showTab, false, null, false, null, spelling);
  const nameOf = useFormulaNames(0, MAJOR);
  const written = (n: (typeof line)[number]) => spelledName(n.sp, settings.notation);

  const marks = useMemo(() => {
    const out = new Map<string, ChordMark>();
    const rank = { scale: 0, figure: 1, target: 2 };
    [...line].sort((a, b) => rank[a.role] - rank[b.role]).forEach((n) => {
      const label = spelledName(n.sp, settings.notation);
      out.set(cellKey(n.string, n.fret), n.role === "target" ? { kind: "played", degree: "root", label } : n.role === "figure" ? { kind: "incoming", degree: "root", label, lead: true } : { kind: "scale", degree: "root", label });
    });
    return out;
  }, [line, settings.notation]);

  const pick = (x: ChromaExample) => {
    setExample(x);
    play(x);
  };
  const choices = (
    <View style={styles.choices} testID="chroma-examples">
      {examples.map((x) => (
        <Chip key={x.id} testID={`chroma-${x.id}`} label={tr(x.name)} selected={x.id === example.id} onPress={() => pick(x)} />
      ))}
    </View>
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
      onNotePress={(midi) => {
        resumeWebAudio();
        playNote(midi, settings.volume);
      }}
      windowRange={ZONE}
      marks={marks}
      activeMidi={active === null ? null : line[active]}
    />
  );
  const score = (
    <Score
      layout={layout}
      activeIndex={active}
      onNotePress={(i) => {
        resumeWebAudio();
        playNote(line[i].midi, settings.volume);
      }}
      testID="chroma-score"
    />
  );
  const ideaText = <Text style={styles.idea}>{tr(idea)}</Text>;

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
        sub: preparing ? tr("Préparation…") : groove.style === "none" ? `C${sym(example.chord ? "7" : "maj7")}` : grooveLabel(groove),
        groove,
        onGroove: setGroove,
        grooveOnly: FOUR_FOUR,
        noneName: "Nappe",
        playing,
        onPlay: () => (playing ? stop() : play(example)),
        testID: "chroma",
      }}
      pills={null}
      portrait={() => (
        <>
          {ideaText}
          {choices}
          {text}
          <View style={styles.bleed}>{fretboard(0.78, 32)}</View>
          <View style={styles.bleed}>{score}</View>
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
  idea: { fontFamily: fonts.text, fontSize: 15, lineHeight: 21, color: c.onSurfaceSecondary },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  text: { gap: 2 },
  figure: { fontFamily: fonts.display, fontSize: 24, lineHeight: 32, fontWeight: "700", color: c.onSurface },
  body: { fontFamily: fonts.text, fontSize: 15, lineHeight: 21, color: c.onSurface },
  hear: { fontFamily: fonts.text, fontSize: 15, lineHeight: 21, color: c.brandText },
}));
