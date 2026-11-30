import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CaretLeft, Play, Repeat, Stop } from "phosphor-react-native";

import { useKeepAwakeWhile } from "@/src/keepAwake";
import { LANDSCAPE_NAV_W } from "@/src/components/AppTabBar";
import { ChordScore, fitCount, windowOf } from "@/src/components/ChordScore";
import { Fretboard, fitScale, type ChordMark } from "@/src/components/Fretboard";
import { KeyWheel } from "@/src/components/KeyWheel";
import { Pill, PillRow } from "@/src/components/Pill";
import { Sheet } from "@/src/components/Sheet";
import { StudioBackground } from "@/src/components/StudioBackground";
import { initAudio, playChordNotes, playNote, preloadNotes, stopChordNotes } from "@/src/audio/sampler";
import { chordOnce } from "@/src/audio/chordPlay";
import { resumeWebAudio } from "@/src/audio/webAudio";
import { renderSwing } from "@/src/audio/backing";
import { playPads, type PadPlayback } from "@/src/audio/pad";
import {
  ALL_CADENCES,
  CADENCES,
  CHORD_STYLES,
  cadenceChords,
  chordNum,
  progressionVoicings,
  type Chord,
  type ChordStyle,
  type ChordVoicing,
} from "@/src/music/cadences";
import type { Played, Voicing } from "@/src/music/chordShapes";
import { TUNING, cellKey, degreeKeyFromNum, pcOf, type BoxWindow, type DegreeKey, type IntervalDef } from "@/src/music/theory";
import { usesNativeTabs } from "@/src/navigation";
import { useSettings } from "@/src/settings";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { tr } from "@/src/i18n";

const NO_DEGREES = new Map<number, IntervalDef>();
const NO_LAYERS = new Set<DegreeKey>();
const TEMPOS = [60, 70, 80, 100, 120];
const pretty = (l: string) => l.replace(/^b/, "♭");

/** A voicing as ChordScore reads it: strings 6 → 1, one note per string (the lowest of the position). */
function asScoreVoicing(v: ChordVoicing, ch: Chord, name: string): Voicing {
  const strings: Played[] = [0, 1, 2, 3, 4, 5].map((i) => {
    const s = 5 - i;
    const n = v.notes.filter((x) => x.string === s).sort((a, b) => a.fret - b.fret)[0];
    return n ? { fret: n.fret, finger: 0, deg: pretty(n.label) } : null;
  });
  return { name, rootPc: ch.root, symbol: ch.quality, typeName: "", strings, rootString: 6 };
}

/** Explorer › Accords › Progressions: a chord progression chosen by its name, played in a key, three ways to play it on the neck. */
export function CadenceScreen({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { colors } = useTheme();
  const { settings, nameOf } = useSettings();
  const { width, height } = useWindowDimensions();
  const landscape = width > height;

  const [keyPc, setKeyPc] = useState(7); // G
  const [cadId, setCadId] = useState("pop4");
  const [style, setStyle] = useState<ChordStyle>("simple");
  const [idx, setIdx] = useState(0);
  const [tempo, setTempo] = useState(70);
  const [loop, setLoop] = useState(true);
  // The rock backing (Pop & rock progressions): with the guitar, bass and drums only, or off.
  const [rockMode, setRockMode] = useState<"full" | "bare" | "off">("full");
  const rockOn = rockMode !== "off";
  const [playing, setPlaying] = useState(false);
  useKeepAwakeWhile(playing); // FS-52: the screen stays on while it plays
  const [keyOpen, setKeyOpen] = useState(false);
  const [sheet, setSheet] = useState<"cadence" | "style" | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const cad = ALL_CADENCES.find((c) => c.id === cadId) ?? ALL_CADENCES[0];
  const position = 0;
  const chords = useMemo(() => cadenceChords(cad, keyPc, style), [cad, keyPc, style]);
  // A chord per step; 4-note chords are chosen for the whole progression (the voices move as little as possible).
  const voicings = useMemo(() => progressionVoicings(chords, style, keyPc, position), [chords, style, keyPc]);
  const at = Math.min(idx, chords.length - 1);
  const nameOfChord = (ch: Chord) => `${nameOf(ch.root)}${ch.quality}`;
  const cur = chords[at];
  const v = voicings[at];
  const keyLabel = cad.minor ? tr("{k} · en {m}", { k: nameOf(keyPc), m: `${nameOf(pcOf(keyPc + 9))}m` }) : tr("{k} majeur", { k: nameOf(keyPc) });
  const styleDef = CHORD_STYLES.find((s) => s.id === style)!;

  // The neck: the current chord, the next one as rings (in position), muted strings.
  const neck = useMemo(() => {
    const marks = new Map<string, ChordMark>();
    if (style !== "simple" && chords.length > 1) {
      const nv = voicings[(at + 1) % chords.length];
      const nch = chords[(at + 1) % chords.length];
      nv.notes.forEach((n) => marks.set(cellKey(n.string, n.fret), { kind: "ghost", degree: degreeKeyFromNum(chordNum(nch, TUNING[n.string] + n.fret)), label: "" }));
    }
    v.muted.forEach((s) => marks.set(cellKey(s, 0), { kind: "muted", degree: "root", label: "×" }));
    v.notes.forEach((n) => marks.set(cellKey(n.string, n.fret), { kind: "played", degree: degreeKeyFromNum(chordNum(cur, TUNING[n.string] + n.fret)), label: pretty(n.label) }));
    const window: BoxWindow = { min: v.min, max: v.max, cells: new Set(v.notes.map((n) => cellKey(n.string, n.fret))) };
    return { marks, window };
  }, [v, voicings, chords, at, cur, style]);

  const scoreVoicings = useMemo(() => chords.map((ch, i) => asScoreVoicing(voicings[i], ch, nameOfChord(ch))), [chords, voicings]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    preloadNotes(Array.from({ length: 30 }, (_, i) => 40 + i));
    return () => {
      timers.current.forEach(clearTimeout);
      stopChordNotes();
    };
  }, []);

  const pad = useRef<PadPlayback | null>(null);
  const poll = useRef<ReturnType<typeof setInterval> | null>(null);
  const token = useRef(0);
  const [preparing, setPreparing] = useState(false);
  const stop = () => {
    token.current += 1;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    stopChordNotes();
    pad.current?.stop();
    pad.current = null;
    if (poll.current) clearInterval(poll.current);
    poll.current = null;
    setPreparing(false);
    setPlaying(false);
  };
  useEffect(
    () => () => {
      token.current += 1;
      pad.current?.stop();
      if (poll.current) clearInterval(poll.current);
    },
    [],
  );
  useEffect(stop, [cadId, keyPc, style, settings.chordStyle, rockMode, tempo]); // eslint-disable-line react-hooks/exhaustive-deps

  // The rock backing: for the Pop & rock progressions. Root bass in eighths, kick / snare / hi-hat, the guitar strumming
  // « 1, 2, 2-and, 3-and, 4 » — 1 bar per chord, mixed ahead (iOS / Android) and looped.
  const rockOk = CADENCES[0].items.some((c) => c.id === cadId);
  const rock = rockOk && rockOn;
  const ROCK_HITS: [number, number][] = [[0, 0.9], [1, 0.45], [1.5, 0.9], [2.5, 0.45], [3, 0.9]];
  const runRock = async () => {
    const my = ++token.current;
    const beat = 60000 / tempo;
    const part = chords.map((ch, i) => ({
      root: ch.root,
      tones: [4, 7, 10],
      beats: 4,
      hits: ROCK_HITS,
      comp: rockMode === "bare" ? null : voicings[i].notes.map((n) => TUNING[n.string] + n.fret).sort((a, b) => a - b),
    }));
    setPreparing(true);
    await new Promise((r) => setTimeout(r, 30));
    if (my !== token.current) return;
    const r = renderSwing({ style: "rock", chords: part, tempo, metronome: false, volume: settings.volume });
    const durationMs = part.length * 4 * beat;
    const p = await playPads(r.mix, loop, () => {
      if (my === token.current) stop();
    }, r.rate);
    if (my !== token.current) {
      p?.stop();
      return;
    }
    setPreparing(false);
    if (!p) return stop();
    pad.current = p;
    if (!r.guitarMixed && rockMode !== "bare") {
      // Web: the guitar live on the same grid (one pass).
      const seq: { midi: number; at: number }[] = [];
      part.forEach((c, k) => c.hits.forEach(([a]) => (c.comp ?? []).forEach((m, j) => seq.push({ midi: m, at: (k * 4 + a) * beat + j * 15 }))));
      playChordNotes(seq, settings.volume * 0.85);
    }
    poll.current = setInterval(() => setIdx(Math.min(part.length - 1, Math.floor((p.positionMs() % durationMs) / (4 * beat)))), 100);
  };

  /** One bar per chord (4 beats), played as set in Réglages › Accords : façon de jouer. */
  const play = () => {
    if (playing) return stop();
    resumeWebAudio();
    initAudio();
    if (rock) {
      setPlaying(true);
      runRock();
      return;
    }
    const beat = 60000 / tempo;
    const seq: { midi: number; at: number }[] = [];
    // Each chord once, as set in Réglages › Accords : façon de jouer (arpeggio, strum, or both), at the tempo.
    const starts: number[] = [];
    let total = 0;
    voicings.forEach((vo) => {
      const midis = vo.notes.map((n) => TUNING[n.string] + n.fret);
      const one = chordOnce(midis, settings.chordStyle, total, beat);
      starts.push(total);
      seq.push(...one.hits);
      total = one.next;
    });
    const run = () => {
      playChordNotes(seq, settings.volume * 0.85);
      starts.forEach((t, i) => timers.current.push(setTimeout(() => setIdx(i), t)));
      timers.current.push(setTimeout(() => (loopRef.current ? run() : setPlaying(false)), total));
    };
    setPlaying(true);
    run();
  };
  const loopRef = useRef(loop);
  loopRef.current = loop;

  const onNotePress = (midi: number) => {
    resumeWebAudio();
    playNote(midi, settings.volume);
  };

  const contentW = width - insets.left - insets.right - 2 * spacing.lg;

  // ---------- pieces ----------
  const pills = (
    <>
      <Pill testID="pill-key" label={keyLabel} accent onPress={() => setKeyOpen(true)} />
      <Pill testID="pill-cadence" label={tr(cad.name)} onPress={() => setSheet("cadence")} />
      <Pill testID="pill-style" label={tr(styleDef.name)} onPress={() => setSheet("style")} />
    </>
  );
  const back = (
    <Pressable testID="cadence-back" onPress={onBack} style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]} accessibilityLabel={tr("Explorer")} hitSlop={6}>
      <CaretLeft size={20} color={colors.onSurface} weight="bold" />
    </Pressable>
  );
  /** Portrait: a row of chips. Landscape (`colW`): a list, in 2 columns from 4 chords on (the score stays in view). */
  const chordChips = (colW?: number) => {
    const column = colW !== undefined;
    const per = column && chords.length >= 4 ? 2 : 1;
    const itemW = column ? Math.floor((colW - (per - 1) * 4) / per) : undefined;
    return (
    <View style={column ? styles.chipsCol : styles.chips}>
      {chords.map((ch, i) => (
        <Pressable key={i} testID={`cadence-chord-${i}`} onPress={() => setIdx(i)} style={({ pressed }) => [column ? [styles.chordRow, { width: itemW }] : styles.chordChip, i === at && styles.chordChipOn, pressed && styles.pressed]}>
          <Text style={[styles.chordName, column && styles.chordNameRow, i === at && styles.chordNameOn]}>{nameOfChord(ch)}</Text>
          <Text style={styles.chordRoman}>{ch.roman}</Text>
        </Pressable>
      ))}
    </View>
    );
  };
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
  const chordInfo = (
    <Text style={styles.muted}>
      {nameOfChord(cur)} = {cur.pcs.map((p) => nameOf(p)).join(" ")}
      {style !== "simple" ? ` · ${tr("Position {n}", { n: position + 1 })}` : ""}
    </Text>
  );
  const score = (w: number) => {
    const n = fitCount(w, chords.length);
    return (
      <View style={{ gap: 6 }}>
        <Text style={styles.sectionTitle}>{tr("Partition")}</Text>
        <ChordScore
          voicings={scoreVoicings}
          idxs={windowOf(at, n, chords.length)}
          selected={at}
          width={w}
          labelOf={(_, i) => chords[i].roman}
          colorNotes={false}
          background={colors.surface}
          onPick={setIdx}
          testID="cadence-score"
        />
      </View>
    );
  };
  const rockBtn = rockOk ? (
    // Rock with the guitar → bass and drums only → off.
    <Pressable
      testID="cadence-rock"
      onPress={() => setRockMode(rockMode === "full" ? "bare" : rockMode === "bare" ? "off" : "full")}
      style={[styles.rockBtn, rockOn && styles.roundOn]}
      accessibilityLabel={tr("Accompagnement rock")}
      accessibilityState={{ selected: rockOn }}
    >
      <Text style={[styles.rockText, rockOn && styles.rockTextOn]}>{tr("Rock")}</Text>
      <Text style={styles.rockSub}>{rockMode === "full" ? tr("avec guitare") : rockMode === "bare" ? tr("basse + batt.") : tr("coupé")}</Text>
    </Pressable>
  ) : null;
  const loopBtn = (
    <Pressable testID="cadence-loop" onPress={() => setLoop(!loop)} style={[styles.roundSmall, loop && styles.roundOn]} accessibilityLabel={tr("Boucle")}>
      <Repeat size={18} color={loop ? colors.brandPrimary : colors.onSurfaceTertiary} weight="bold" />
    </Pressable>
  );
  const tempoBtn = (compact: boolean) => (
    <Pressable testID="cadence-tempo" onPress={() => setTempo(TEMPOS[(TEMPOS.indexOf(tempo) + 1) % TEMPOS.length])} style={compact ? styles.tempoCompact : styles.tempo} accessibilityLabel={tr("Tempo")}>
      <Text style={styles.tempoText}>♩ {tempo}</Text>
      <Text style={styles.tempoSub}>{preparing ? tr("Préparation…") : rock ? tr("Rock") : tr("Tempo")}</Text>
    </Pressable>
  );
  const playBtn = (small: boolean) => (
    <Pressable testID="cadence-play" onPress={play} style={({ pressed }) => [styles.playRound, small && styles.playSmall, pressed && styles.pressed]} accessibilityLabel={playing ? tr("Arrêter") : tr("Écouter")}>
      {playing ? <Stop size={small ? 18 : 20} color={colors.onBrandPrimary} weight="fill" /> : <Play size={small ? 18 : 20} color={colors.onBrandPrimary} weight="fill" />}
    </Pressable>
  );
  const sheets = (
    <>
        <KeyWheel visible={keyOpen} rootPc={keyPc} nameOf={nameOf} onClose={() => setKeyOpen(false)} onChange={setKeyPc} />
        <Sheet visible={sheet === "cadence"} onClose={() => setSheet(null)} title={tr("Progression d’accords")} testID="cadence-sheet">
          <View style={styles.sheetBody}>
            {CADENCES.map((g) => (
              <View key={g.id} style={{ gap: 6 }}>
                <Text style={styles.sectionTitle}>{tr(g.name)}</Text>
                {g.items.map((c) => {
                  const on = c.id === cadId;
                  return (
                    <Pressable
                      key={c.id}
                      testID={`cadence-${c.id}`}
                      onPress={() => {
                        setCadId(c.id);
                        setIdx(0);
                        setSheet(null);
                      }}
                      style={({ pressed }) => [styles.row, on && styles.rowOn, pressed && styles.pressed]}
                    >
                      <View style={styles.rowHead}>
                        <Text style={styles.rowName}>{tr(c.name)}</Text>
                        <Text style={styles.rowRight}>{c.roman}</Text>
                      </View>
                      <Text style={styles.rowChords}>{cadenceChords(c, keyPc, style).map(nameOfChord).join(" – ")}</Text>
                      <Text style={styles.rowMeta}>
                        {c.minor ? `${tr("En {m}", { m: `${nameOf(pcOf(keyPc + 9))}m` })} · ` : ""}
                        {tr(c.meta)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        </Sheet>
        <Sheet visible={sheet === "style"} onClose={() => setSheet(null)} title={tr("Jouer en")} testID="cadence-style-sheet">
          <View style={styles.sheetBody}>
            {CHORD_STYLES.map((s) => {
              const on = s.id === style;
              return (
                <Pressable
                  key={s.id}
                  testID={`cadence-style-${s.id}`}
                  onPress={() => {
                    setStyle(s.id);
                    setSheet(null);
                  }}
                  style={({ pressed }) => [styles.row, on && styles.rowOn, pressed && styles.pressed]}
                >
                  <Text style={styles.rowName}>{tr(s.name)}</Text>
                  <Text style={styles.rowChords}>{cadenceChords(cad, keyPc, s.id).map(nameOfChord).join(" – ")}</Text>
                  <Text style={styles.rowMeta}>{tr(s.meta)}</Text>
                </Pressable>
              );
            })}
          </View>
        </Sheet>
    </>
  );

  // ---------- landscape (FS-40): the neck on the left, the chords and the score on its right ----------
  if (landscape) {
    const availW = width - insets.left - insets.right - 2 * spacing.lg;
    const sideW = Math.round(Math.max(240, availW * 0.32));
    const leftW = availW - sideW - spacing.md;
    return (
      <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID="cadence-screen">
        <StudioBackground />
        <View style={[styles.header, styles.headerLand, { paddingTop: insets.top + spacing.xs, paddingRight: LANDSCAPE_NAV_W + spacing.md }]}>
          {back}
          <Text style={[styles.title, styles.titleLand]} numberOfLines={1} testID="cadence-title">
            {tr(cad.name)}
          </Text>
          <View style={{ flex: 1 }} />
          {rockBtn}
          {loopBtn}
          {tempoBtn(true)}
          {playBtn(true)}
        </View>
        <View style={[styles.body, { paddingBottom: insets.bottom + spacing.sm }]}>
          <ScrollView style={{ width: leftW, flexGrow: 0 }} contentContainerStyle={{ gap: spacing.sm }} showsVerticalScrollIndicator={false}>
            {fretboard(fitScale(leftW, 15), 26)}
            <View style={styles.sidePills}>{pills}</View>
            {chordInfo}
            <Text style={styles.muted}>
              {cad.roman} · {tr(styleDef.meta)}
            </Text>
          </ScrollView>
          <ScrollView style={{ width: sideW }} contentContainerStyle={{ gap: spacing.sm }} showsVerticalScrollIndicator={false}>
            {chordChips(sideW)}
            {score(sideW)}
          </ScrollView>
        </View>
        {sheets}
      </View>
    );
  }

  // ---------- portrait ----------
  return (
    <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID="cadence-screen">
      <StudioBackground />
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        {back}
        <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} testID="cadence-title">
          {tr(cad.name)}
        </Text>
      </View>
      <PillRow testID="cadence-pills">{pills}</PillRow>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.muted}>
          {cad.roman} · {tr(styleDef.meta)}
        </Text>
        {chordChips()}
        <View style={styles.bleed}>{fretboard(1, 34)}</View>
        {chordInfo}
        {score(Math.min(contentW, 600))}
      </ScrollView>
      <View style={[styles.bottom, { paddingBottom: (usesNativeTabs ? insets.bottom : 0) + spacing.sm }]}>
        <View style={styles.playbar}>
          {rockBtn}
          {loopBtn}
          {tempoBtn(false)}
          {playBtn(false)}
        </View>
      </View>
      {sheets}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.surface },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, gap: spacing.md, minHeight: 48 },
  headerLand: { gap: spacing.sm, paddingBottom: spacing.xs },
  titleLand: { flex: 0, flexShrink: 1, fontSize: 17 },
  body: { flex: 1, flexDirection: "row", gap: spacing.md, paddingHorizontal: spacing.lg, paddingTop: spacing.xs },
  sidePills: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  chipsCol: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
  chordRow: { height: 36, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.sm },
  chordNameRow: { fontSize: 15 },
  tempoCompact: { height: 40, paddingHorizontal: spacing.sm, borderRadius: 20, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center" },
  playSmall: { width: 40, height: 40, borderRadius: 20 },
  backBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  title: { flex: 1, fontFamily: fonts.display, fontSize: 24, fontWeight: "700", color: c.onSurface },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.lg, gap: spacing.md },
  muted: { fontFamily: fonts.text, fontSize: 13, color: c.onSurfaceTertiary, lineHeight: 18 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chordChip: { flexGrow: 1, minWidth: 54, height: 54, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary, alignItems: "center", justifyContent: "center" },
  chordChipOn: { borderColor: c.brandPrimary, backgroundColor: c.brandTertiary },
  chordName: { fontFamily: fonts.display, fontSize: 17, fontWeight: "700", color: c.onSurface },
  chordNameOn: { color: c.brandPrimary },
  chordRoman: { fontFamily: fonts.text, fontSize: 11, color: c.onSurfaceTertiary },
  bleed: { marginHorizontal: -spacing.lg },
  sectionTitle: { fontFamily: fonts.text, fontSize: 11, letterSpacing: 1.2, textTransform: "uppercase", fontWeight: "600", color: c.onSurfaceTertiary },
  bottom: { paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  playbar: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.sm, borderRadius: 28, borderWidth: 1, borderColor: c.border, backgroundColor: "rgba(28,30,36,0.80)" },
  roundSmall: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, borderColor: c.border, alignItems: "center", justifyContent: "center" },
  roundOn: { borderColor: c.brandPrimary, backgroundColor: c.brandTertiary },
  rockBtn: { height: 42, minWidth: 42, paddingHorizontal: 8, borderRadius: 21, borderWidth: 1, borderColor: c.border, alignItems: "center", justifyContent: "center" },
  rockSub: { fontFamily: fonts.text, fontSize: 9, color: c.onSurfaceTertiary },
  rockText: { fontFamily: fonts.text, fontSize: 11, fontWeight: "700", color: c.onSurfaceTertiary },
  rockTextOn: { color: c.brandPrimary },
  tempo: { flex: 1, height: 42, borderRadius: 21, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center" },
  tempoText: { fontFamily: fonts.display, fontSize: 16, fontWeight: "700", color: c.onSurface },
  tempoSub: { fontFamily: fonts.text, fontSize: 11, color: c.onSurfaceTertiary },
  playRound: { width: 48, height: 48, borderRadius: 24, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center" },
  sheetBody: { paddingHorizontal: spacing.lg, gap: spacing.md },
  row: { padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary, gap: 2 },
  rowOn: { borderColor: c.brandPrimary, backgroundColor: c.brandTertiary },
  rowHead: { flexDirection: "row", justifyContent: "space-between", gap: spacing.sm },
  rowName: { fontFamily: fonts.text, fontSize: 14, fontWeight: "700", color: c.onSurface },
  rowRight: { fontFamily: fonts.display, fontSize: 12, color: c.onSurfaceTertiary },
  rowChords: { fontFamily: fonts.display, fontSize: 13, fontWeight: "600", color: c.brandPrimary },
  rowMeta: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary },
  pressed: { opacity: 0.85 },
}));
