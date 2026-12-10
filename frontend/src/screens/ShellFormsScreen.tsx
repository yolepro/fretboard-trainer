import React, { useEffect, useMemo, useRef, useState } from "react";
import { NeckArrows } from "@/src/components/NeckArrows";
import { useTheory } from "@/src/help/useTheory";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Play, Stop } from "phosphor-react-native";

import { useKeepAwakeWhile } from "@/src/keepAwake";
import { ChordScore, fitCount, windowOf } from "@/src/components/ChordScore";
import { Chip, ChipRow } from "@/src/components/Chip";
import { Fretboard, fitScale, type ChordMark } from "@/src/components/Fretboard";
import { KeyWheel } from "@/src/components/KeyWheel";
import { Pill, PillRow } from "@/src/components/Pill";
import { StudioBackground } from "@/src/components/StudioBackground";
import { ExerciseHeader, InfoNote, InfoScope } from "@/src/components/ExerciseFrame";
import { initAudio, playChordNotes, playNote, preloadNotes, stopChordNotes } from "@/src/audio/sampler";
import { chordOnce } from "@/src/audio/chordPlay";
import { resumeWebAudio } from "@/src/audio/webAudio";
import type { Voicing } from "@/src/music/chordShapes";
import { BASSES, SHELL_QUALITIES, firstShell, type Bass, type Shell, type ShellNote, type ShellQuality } from "@/src/music/shells";
import { cellKey, isMinorSymbol, type BoxWindow, type DegreeKey, type IntervalDef } from "@/src/music/theory";
import { usesNativeTabs } from "@/src/navigation";
import { useSettings, useKeyNames, useChordSym } from "@/src/settings";
import { SHARED, usePref, okPc, oneOf } from "@/src/prefs";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { tr } from "@/src/i18n";

const NO_DEGREES = new Map<number, IntervalDef>();
const NO_LAYERS = new Set<DegreeKey>();
const degreeOf = (n: ShellNote): DegreeKey => n.role;

/** A shell as ChordScore reads it: strings 6 → 1. */
export function shellScoreVoicing(s: Shell, rootPc: number, symbol: string, name: string): Voicing {
  return {
    name,
    rootPc,
    symbol,
    typeName: "",
    strings: [0, 1, 2, 3, 4, 5].map((i) => {
      const n = s.notes.find((x) => x.string === 5 - i);
      return n ? { fret: n.fret, finger: 0, deg: n.label } : null;
    }),
    rootString: s.bass,
  };
}

/**
 * Explorer › Accords › Shell voicings (FS-53): the 2 shapes (root on the low E, root on the A) of the 4 qualities
 * (∆7, m7, 7, ø) in a key, on the neck and on the score. The other shape is shown as rings.
 */
export function ShellFormsScreen({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { colors } = useTheme();
  const { settings } = useSettings();
  const sym = useChordSym(); // ∆7 / ø or maj7 / m7♭5 (M2)
  const { width, height } = useWindowDimensions();
  const landscape = width > height;

  const [rootPc, setRootPc] = usePref<number>(SHARED, "key", 0, okPc); // C
  const [keyOpen, setKeyOpen] = useState(false);
  const theory = useTheory("shell-forms"); // the « Théorie » page: the title opens it
  const [quality, setQuality] = usePref<ShellQuality>("shellForms", "quality", "∆7", oneOf<ShellQuality>(["∆7", "m7", "7", "ø"]));
  const nameOf = useKeyNames(isMinorSymbol(quality) ? rootPc + 3 : rootPc); // spelled as in the chord's key (M1)
  const [bass, setBass] = usePref<Bass>("shellForms", "bass", 6, oneOf<Bass>([6, 5]));
  const [playing, setPlaying] = useState(false);
  useKeepAwakeWhile(playing);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const shellOf = (q: ShellQuality, b: Bass) => firstShell(q, b, rootPc);
  const cur = shellOf(quality, bass);
  const other = shellOf(quality, bass === 6 ? 5 : 6);
  const qIdx = SHELL_QUALITIES.findIndex((q) => q.id === quality);
  const chordName = (q: ShellQuality) => `${nameOf(rootPc)}${sym(q)}`;

  const neck = useMemo(() => {
    const marks = new Map<string, ChordMark>();
    other.notes.forEach((n) => marks.set(cellKey(n.string, n.fret), { kind: "ghost", degree: degreeOf(n), label: "" }));
    cur.muted.forEach((s) => marks.set(cellKey(s, 0), { kind: "muted", degree: "root", label: "×" }));
    cur.notes.forEach((n) => marks.set(cellKey(n.string, n.fret), { kind: "played", degree: degreeOf(n), label: n.label }));
    const window: BoxWindow = { min: cur.min, max: cur.max, cells: new Set(cur.notes.map((n) => cellKey(n.string, n.fret))) };
    return { marks, window };
  }, [cur, other]);

  // The score: the 4 qualities on the chosen bass string.
  const scoreShells = useMemo(() => SHELL_QUALITIES.map((q) => shellOf(q.id, bass)), [rootPc, bass]); // eslint-disable-line react-hooks/exhaustive-deps
  const scoreVoicings = useMemo(() => scoreShells.map((s, i) => shellScoreVoicing(s, rootPc, SHELL_QUALITIES[i].id, chordName(SHELL_QUALITIES[i].id))), [scoreShells]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    preloadNotes(Array.from({ length: 30 }, (_, i) => 40 + i));
    return () => {
      timers.current.forEach(clearTimeout);
      stopChordNotes();
    };
  }, []);
  const stop = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    stopChordNotes();
    setPlaying(false);
  };
  useEffect(stop, [rootPc, bass]); // eslint-disable-line react-hooks/exhaustive-deps

  /** The 4 qualities one after the other, as set in Réglages › Accords : façon de jouer. */
  const play = () => {
    if (playing) return stop();
    resumeWebAudio();
    initAudio();
    const seq: { midi: number; at: number }[] = [];
    const starts: number[] = [];
    let t = 0;
    scoreShells.forEach((s) => {
      const one = chordOnce(s.notes.map((n) => n.midi), settings.chordStyle, t);
      starts.push(t);
      seq.push(...one.hits);
      t = one.next;
    });
    playChordNotes(seq, settings.volume * 0.85);
    starts.forEach((at, i) => timers.current.push(setTimeout(() => setQuality(SHELL_QUALITIES[i].id), at)));
    timers.current.push(setTimeout(() => setPlaying(false), t));
    setPlaying(true);
  };
  const playOne = (q: ShellQuality) => {
    stop();
    setQuality(q);
    resumeWebAudio();
    initAudio();
    playChordNotes(chordOnce(shellOf(q, bass).notes.map((n) => n.midi), settings.chordStyle).hits, settings.volume * 0.85);
  };
  // As in Les gammes: arrows on the neck go from one shape to the next — ∆7 on E, on A, then m7, 7, ø (round).
  const shapes = SHELL_QUALITIES.flatMap((q) => BASSES.map((b) => ({ q: q.id, b: b.id, bassName: b.name })));
  const shapeAt = Math.max(0, shapes.findIndex((x) => x.q === quality && x.b === bass));
  const goShape = (d: number) => {
    const x = shapes[(shapeAt + d + shapes.length) % shapes.length];
    stop();
    setBass(x.b);
    setQuality(x.q);
    resumeWebAudio();
    initAudio();
    playChordNotes(chordOnce(shellOf(x.q, x.b).notes.map((n) => n.midi), settings.chordStyle).hits, settings.volume * 0.85);
  };
  const shapeArrows = (
    <NeckArrows label={`${chordName(quality)} · ${tr(shapes[shapeAt].bassName)} · ${shapeAt + 1}/${shapes.length}`} onPrev={() => goShape(-1)} onNext={() => goShape(1)} testID="shells-arrows" />
  );
  const onNotePress = (midi: number) => {
    resumeWebAudio();
    playNote(midi, settings.volume);
  };

  // ---------- pieces ----------
  const keyPill = <Pill testID="pill-key" label={nameOf(rootPc)} accent onPress={() => setKeyOpen(true)} />;
  const qualityChips = (
    <ChipRow testID="shells-quality">
      {SHELL_QUALITIES.map((q) => (
        <Chip key={q.id} testID={`shells-q-${q.id}`} label={chordName(q.id)} selected={quality === q.id} onPress={() => playOne(q.id)} />
      ))}
    </ChipRow>
  );
  const bassChips = (
    <ChipRow testID="shells-bass">
      {BASSES.map((b) => (
        <Chip key={b.id} testID={`shells-bass-${b.id}`} label={`${tr(b.name)} · ${b.order}`} selected={bass === b.id} onPress={() => setBass(b.id)} />
      ))}
    </ChipRow>
  );
  const fretboard = (scale: number, rowH: number) => (
    <Fretboard
      fretScale={scale}
      rowH={rowH}
      degreeMap={NO_DEGREES}
      visibleLayers={NO_LAYERS}
      labelMode="degree"
      showNeutral={false}
      nameOf={nameOf}
      onNotePress={onNotePress}
      windowRange={neck.window}
      marks={neck.marks}
    />
  );
  const info = (
    <Text style={styles.muted}>
      {chordName(quality)} = {cur.notes.map((n) => nameOf(n.midi % 12)).join(" ")}
      <InfoNote>
        {" · "}
        {quality === "ø" ? tr("la ♭5 reste : sans elle, plus de couleur demi-diminuée.") : tr("la 5te n’est pas jouée.")}{" "}
        {tr("Étouffe les cordes marquées × avec les doigts posés : tu peux gratter toutes les cordes.")}
      </InfoNote>
    </Text>
  );
  const score = (w: number) => (
    <View style={{ gap: 6 }}>
      <Text style={styles.sectionTitle}>{tr("Partition")}</Text>
      <ChordScore
        voicings={scoreVoicings}
        idxs={windowOf(qIdx, fitCount(w, 4), 4)}
        selected={qIdx}
        width={w}
        labelOf={(v) => v.name}
        colorNotes={false}
        background={colors.surface}
        onPick={(i) => playOne(SHELL_QUALITIES[i].id)}
        testID="shells-score"
      />
    </View>
  );
  const playBar = (small: boolean) => (
    <Pressable testID="shells-play" onPress={play} style={({ pressed }) => [styles.playRow, small && styles.playRowSmall, pressed && styles.pressed]}>
      <View style={[styles.playRound, small && styles.playSmall]}>
        {playing ? <Stop size={18} color={colors.onBrandPrimary} weight="fill" /> : <Play size={18} color={colors.onBrandPrimary} weight="fill" />}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.playTitle}>{tr("Écouter les 4 accords")}</Text>
        {small ? null : <Text style={styles.playSub}>{tr("∆7, m7, 7, ø · façon de jouer dans Réglages")}</Text>}
      </View>
    </Pressable>
  );
  const keyWheel = <KeyWheel visible={keyOpen} rootPc={rootPc} nameOf={nameOf} onClose={() => setKeyOpen(false)} onChange={setRootPc} />;

  if (landscape) {
    const availW = width - insets.left - insets.right - 2 * spacing.lg;
    const sideW = Math.round(Math.max(240, availW * 0.32));
    const leftW = availW - sideW - spacing.md;
    return (
      <InfoScope>
      <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID="shells-screen">
        <StudioBackground />
        <ExerciseHeader onTitle={theory.onTitle}
          title={tr("Shell voicings")}
          onBack={onBack}
          backLabel={tr("Explorer")}
          landscape
          testID="shells"
          right={
            <>
              {keyPill}
            </>
          }
        />
        <View style={[styles.body, { paddingBottom: insets.bottom + spacing.sm }]}>
          <ScrollView style={{ width: leftW, flexGrow: 0 }} contentContainerStyle={{ gap: spacing.sm }} showsVerticalScrollIndicator={false}>
            <View>
              {fretboard(fitScale(leftW, 15), 26)}
              {shapeArrows}
            </View>
            <View style={styles.bleed}>{qualityChips}</View>
            <View style={styles.bleed}>{bassChips}</View>
          </ScrollView>
          <ScrollView style={{ width: sideW }} contentContainerStyle={{ gap: spacing.sm }} showsVerticalScrollIndicator={false}>
            {playBar(true)}
            {score(sideW)}
            {info}
          </ScrollView>
        </View>
        {keyWheel}
      </View>
      {theory.page}
    </InfoScope>
    );
  }

  const contentW = width - insets.left - insets.right - 2 * spacing.lg;
  return (
    <InfoScope>
    <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID="shells-screen">
      <StudioBackground />
      <ExerciseHeader onTitle={theory.onTitle} title={tr("Shell voicings")} onBack={onBack} backLabel={tr("Explorer")} landscape={false} testID="shells" />
      <PillRow testID="shells-pills">{keyPill}</PillRow>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <InfoNote style={styles.muted}>{tr("Le squelette d’un accord : la fondamentale à la basse, la 3ce et la 7e. Deux formes à connaître par type d’accord.")}</InfoNote>
        <View style={styles.bleed}>{qualityChips}</View>
        <View style={styles.bleed}>{bassChips}</View>
        <View style={styles.bleed}>
          {fretboard(1, 34)}
          {shapeArrows}
        </View>
        {info}
        {score(Math.min(contentW, 600))}
      </ScrollView>
      <View style={[styles.bottom, { paddingBottom: (usesNativeTabs ? insets.bottom : 0) + spacing.sm }]}>{playBar(false)}</View>
      {keyWheel}
    </View>
      {theory.page}
    </InfoScope>
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.surface },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.lg, gap: spacing.md },
  body: { flex: 1, flexDirection: "row", gap: spacing.md, paddingHorizontal: spacing.lg, paddingTop: spacing.xs },
  bleed: { marginHorizontal: -spacing.lg },
  muted: { fontFamily: fonts.text, fontSize: 13, color: c.onSurfaceTertiary, lineHeight: 18 },
  sectionTitle: { fontFamily: fonts.text, fontSize: 11, letterSpacing: 1.2, textTransform: "uppercase", fontWeight: "600", color: c.onSurfaceTertiary },
  bottom: { paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  playRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.sm, borderRadius: 28, borderWidth: 1, borderColor: c.border, backgroundColor: "rgba(28,30,36,0.80)" },
  playRowSmall: { borderRadius: radius.md, padding: 6 },
  playRound: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center" },
  playSmall: { width: 36, height: 36, borderRadius: 18 },
  playTitle: { fontFamily: fonts.text, fontSize: 14, fontWeight: "600", color: c.onSurface },
  playSub: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary },
  pressed: { opacity: 0.85 },
}));
