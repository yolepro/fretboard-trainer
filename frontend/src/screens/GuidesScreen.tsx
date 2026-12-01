import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CaretLeft, Play, Repeat, Stop } from "phosphor-react-native";

import { useKeepAwakeWhile } from "@/src/keepAwake";
import { LANDSCAPE_NAV_W } from "@/src/components/AppTabBar";
import { Chip, ChipRow, SectionLabel } from "@/src/components/Chip";
import { Fretboard, fitScale, type ChordMark } from "@/src/components/Fretboard";
import { KeyWheel } from "@/src/components/KeyWheel";
import { NeckArrows } from "@/src/components/NeckArrows";
import { Pill, PillRow } from "@/src/components/Pill";
import { Sheet } from "@/src/components/Sheet";
import { StudioBackground } from "@/src/components/StudioBackground";
import { playNote } from "@/src/audio/sampler";
import { RATE as PAD_RATE, playPads, synthPads, type PadPlayback } from "@/src/audio/pad";
import { useGroove } from "@/src/audio/groove";
import { addMetronome, withCountIn } from "@/src/audio/backing";
import { PlayTempo } from "@/src/components/PlayTempo";
import { GroovePicker, grooveLabel, type GrooveValue } from "@/src/components/GroovePicker";
import { resumeWebAudio } from "@/src/audio/webAudio";
import { CADENCES } from "@/src/music/cadences";
import {
  GUIDE_BARS,
  VOICES,
  cellsOf,
  guideChords,
  guideProgById,
  lineNotes,
  moveTag,
  movesOf,
  positionNotes,
  twoStringVoicings,
  type GuideChord,
  type GuideNote,
  type GuideShow,
  type Voice,
} from "@/src/music/guides";
import { boxVariant, cellKey, hasFullSecond, pcOf, scaleBoxes, SCALES, TUNING, type BoxWindow, type DegreeKey } from "@/src/music/theory";
import { usesNativeTabs } from "@/src/navigation";
import { useSettings, useKeyNames, useChordSym } from "@/src/settings";
import { SHARED, usePref, okGroove, okPc, okTempo, oneOf } from "@/src/prefs";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { tr } from "@/src/i18n";

const TEMPOS = [60, 70, 80, 90, 100, 120];
const MAJOR = SCALES.find((f) => f.id === "major")!;
const NO_DEGREES = new Map();
const NO_LAYERS = new Set<DegreeKey>();
const TURQUOISE = "#2DD4BF";

/**
 * S’exercer › Arpèges › Les notes guides (FS-13, mockups 53 to 55): only the 3rd and the 7th of each chord of a chord
 * progression; each voice stays (=) or slides by a half step (↓½, ringed), the next chord's guide tones as rings.
 * A synth pad plays the bass and the two guide tones, in a loop.
 */
export function GuidesScreen({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { colors } = useTheme();
  const { settings, update } = useSettings();
  const sym = useChordSym(); // ∆7 / ø or maj7 / m7♭5 (M2)
  const { width, height } = useWindowDimensions();
  const landscape = width > height;

  const [keyPc, setKeyPc] = usePref(SHARED, "key", 0, okPc); // C
  const nameOf = useKeyNames(keyPc); // the notes spelled in the key (M1)
  const [keyOpen, setKeyOpen] = useState(false);
  const [progId, setProgId] = usePref("guides", "prog", "251");
  const [voice, setVoice] = usePref<Voice>("guides", "voice", "position", oneOf<Voice>(["two", "position", "line"]));
  const [bars, setBars] = usePref("guides", "bars", 2, (n) => n >= 1 && n <= 4);
  // Notes or degrees: the app's one setting (Réglages › Manche › Étiquettes), changed here for every screen (E3).
  const show = settings.labelMode;
  const setShow = (v: "degree" | "note") => update({ labelMode: v });
  const [sheet, setSheet] = useState<"prog" | "settings" | null>(null);
  const [at, setAt] = useState(0);
  const [bar, setBar] = useState(0);
  const [playing, setPlaying] = useState(false);
  useKeepAwakeWhile(playing); // FS-52
  const [loop, setLoop] = usePref("guides", "loop", true);
  const [tempo, setTempo] = usePref("guides", "tempo", settings.startTempo, okTempo);
  const [metronome, setMetronome] = usePref("guides", "metronome", settings.startMetronome);
  const [count, setCount] = useState<number | null>(null); // the count-in beat
  const [posStep, setPosStep] = useState<number | null>(null); // null: the position with the tonic on the low E
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const prog = guideProgById(progId);
  const chords = useMemo(() => guideChords(prog, keyPc), [prog, keyPc]);
  const n = chords.length;
  const cur = chords[Math.min(at, n - 1)];
  const prevChord = chords[(at - 1 + n) % n];
  const nameOfChord = (ch: GuideChord) => `${nameOf(ch.root)}${sym(ch.quality)}`;

  // The position: the major scale's (Pos. 1–5, 1/2 and 2/2), in the order of the neck, as in the modes.
  const majorBoxes = useMemo(() => scaleBoxes(keyPc, MAJOR, true), [keyPc, settings.fretCount]);
  const posSteps = useMemo(() => {
    const out: { p: number; v: number; two: boolean; box: BoxWindow }[] = [];
    majorBoxes.forEach((b, p) => {
      const two = hasFullSecond(b, settings.fretCount);
      out.push({ p, v: 0, two, box: b });
      if (two) out.push({ p, v: 1, two, box: boxVariant(b, 1) });
    });
    return out.sort((a, b) => a.box.min - b.box.min || a.p - b.p);
  }, [majorBoxes, settings.fretCount]);
  const lowEIdx = useMemo(() => {
    const f0 = pcOf(keyPc - TUNING[5]);
    let best = 0;
    let bestGap = Infinity;
    posSteps.forEach(({ box: b }, i) => {
      [f0, f0 + 12, f0 + 24].forEach((f) => {
        const has = b.cells ? b.cells.has(cellKey(5, f)) : b.min <= f && f <= b.max;
        if (has && f - b.min < bestGap) {
          best = i;
          bestGap = f - b.min;
        }
      });
    });
    return best;
  }, [posSteps, keyPc]);
  useEffect(() => setPosStep(null), [keyPc]);
  const pIdx = Math.max(0, Math.min(posStep ?? lowEIdx, posSteps.length - 1));
  const step = posSteps[pIdx];
  const lo = step ? step.box.min : 0;
  const hi = step ? step.box.max : 4;
  const maxFret = Math.min(settings.fretCount, 17);

  // The voicings of the whole progression (they depend on each other: each chord as close as possible to the previous).
  const pairs = useMemo(() => twoStringVoicings(chords, (lo + hi) / 2, maxFret), [chords, lo, hi, maxFret]);
  const voicings = useMemo<GuideNote[][]>(() => {
    if (voice === "two") return pairs;
    if (voice === "line") return lineNotes(chords, lo, hi);
    return chords.map((ch) => positionNotes(ch, lo, hi));
  }, [voice, pairs, chords, lo, hi, maxFret]);
  const curNotes = voicings[Math.min(at, n - 1)] ?? [];
  const nextNotes = voicings[(at + 1) % n] ?? [];

  const marks = useMemo(() => {
    const m = new Map<string, ChordMark>();
    const prevPcs = new Set([prevChord.third, prevChord.seventh]);
    const here = cellsOf(curNotes);
    nextNotes.forEach((x) => {
      const k = cellKey(x.string, x.fret);
      if (!here.has(k)) m.set(k, { kind: "ghost", degree: x.role, label: "" });
    });
    curNotes.forEach((x) => {
      const pc = pcOf(x.midi);
      const label = show === "note" ? nameOf(pc) : x.role === "root" ? "1" : x.role === "third" ? cur.thirdLabel : cur.seventhLabel;
      m.set(cellKey(x.string, x.fret), { kind: "played", degree: x.role, label, ring: x.role !== "root" && !prevPcs.has(pc) });
    });
    return m;
  }, [curNotes, nextNotes, prevChord, cur, show, nameOf]);
  const windowRange = useMemo<BoxWindow>(() => {
    if (voice === "position" || voice === "line" || !curNotes.length) return { min: lo, max: hi };
    const frets = curNotes.map((x) => x.fret);
    return { min: Math.min(...frets), max: Math.max(...frets) };
  }, [voice, curNotes, lo, hi]);
  const moves = useMemo(() => movesOf(prevChord, cur), [prevChord, cur]);

  // ---------- sound: synth pad (bass + the 3rd and the 7th on D-G), synthesized ahead for the whole progression ----------
  const pad = useRef<PadPlayback | null>(null);
  const poll = useRef<ReturnType<typeof setInterval> | null>(null);
  const token = useRef(0);
  const [preparing, setPreparing] = useState(false);
  // The groove: « Nappe » (the pad, default) or Rock / Jazz, the guitar playing the 3rd and the 7th (on D-G).
  const [groove, setGroove] = usePref<GrooveValue>("guides", "groove", { style: settings.startGroove, guitar: true }, okGroove);
  const g = useGroove();
  const stop = () => {
    g.stop();
    token.current += 1;
    pad.current?.stop();
    pad.current = null;
    if (poll.current) clearInterval(poll.current);
    poll.current = null;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setPreparing(false);
    setPlaying(false);
    setCount(null);
  };
  useEffect(
    () => () => {
      token.current += 1;
      pad.current?.stop();
      if (poll.current) clearInterval(poll.current);
      timers.current.forEach(clearTimeout);
    },
    [],
  );
  useEffect(stop, [keyPc, progId, bars, tempo, pIdx, groove, metronome]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setAt(0);
    setBar(0);
  }, [progId]);

  const startRun = async (from: number, first = true) => {
    const my = ++token.current;
    const beat = 60000 / tempo;
    const seg = bars * 4 * beat;
    const part = chords.slice(from);
    const voices = pairs.slice(from);
    const durationMs = part.length * seg;
    const follow = (posMs: () => number) => {
      if (poll.current) clearInterval(poll.current);
      poll.current = setInterval(() => {
        const raw = posMs();
        if (raw < preMs) {
          setCount((Math.floor(raw / beat) % 4) + 1); // the count-in
          return;
        }
        if (preMs) setCount(null);
        const t = raw - preMs;
        const i = Math.min(part.length - 1, Math.floor(t / seg));
        setAt(from + i);
        setBar(Math.min(bars - 1, Math.floor((t - i * seg) / (4 * beat))));
      }, 100);
    };
    const onEnd = () => {
      if (my !== token.current) return;
      if (!loop) return stop();
      startRun(0, false);
    };
    setPreparing(true);
    await new Promise((r) => setTimeout(r, 30));
    if (my !== token.current) return;
    const pads = synthPads(
      part.map((ch, i) => ({ bass: 36 + ch.root, notes: voices[i].map((x) => x.midi), ms: seg })),
      settings.volume * 1.3, // two voices only: a little louder
    );
    if (metronome) addMetronome(pads, PAD_RATE, beat, settings.volume);
    // The count-in (Réglages › Exercices), in the sound: first pass only — the loop then starts on the chords.
    const { mix, preMs } = first ? withCountIn(pads, PAD_RATE, beat, settings.countIn, settings.volume) : { mix: pads, preMs: 0 };
    const nativeLoop = loop && from === 0 && !preMs;
    const p = await playPads(mix, nativeLoop, onEnd);
    if (my !== token.current) {
      p?.stop();
      return;
    }
    setPreparing(false);
    if (!p) return stop();
    pad.current?.stop();
    pad.current = p;
    follow(() => (nativeLoop ? p.positionMs() % durationMs : p.positionMs()));

  };
  const play = () => {
    if (playing) return stop();
    resumeWebAudio();
    setPlaying(true);
    if (groove.style !== "none") {
      const steps = chords.length % 2 ? [...chords.keys(), chords.length - 1] : [...chords.keys()];
      g.start(
        steps.map((i) => {
          const c = chords[i];
          return { root: c.root, tones: [pcOf(c.third - c.root), c.quality === "ø" ? 6 : 7, pcOf(c.seventh - c.root)], beats: bars * 4, comp: pairs[i].map((x) => x.midi) };
        }),
        0,
        { style: groove.style, guitar: groove.guitar, tempo, loop, volume: settings.volume, metronome, countIn: settings.countIn },
        (k) => setAt(steps[k]),
        () => setPlaying(false),
        setCount,
      );
      return;
    }
    startRun(Math.min(at, n - 1));
  };
  const pick = (i: number) => {
    stop();
    setAt(i);
    setBar(0);
  };
  const onNotePress = (midi: number) => {
    resumeWebAudio();
    playNote(midi, settings.volume);
  };

  // ---------- pieces ----------
  const roleName = (r: "third" | "seventh") => (r === "third" ? tr("3ce") : tr("7e"));
  const voiceMeta = VOICES.find((v) => v.id === voice)!;
  const keyLabel = prog.minor ? tr("{k} · en {m}", { k: nameOf(keyPc), m: `${nameOf(pcOf(keyPc + 9))}m` }) : nameOf(keyPc);
  const keyPill = <Pill testID="pill-key" label={keyLabel} accent onPress={() => setKeyOpen(true)} />;
  const progPill = <Pill testID="pill-guides-prog" label={tr(prog.name)} onPress={() => setSheet("prog")} />;
  const settingsPill = <Pill testID="pill-guides-settings" label={`${tr(voiceMeta.name)} · ${tr("{n} mes.", { n: bars })}`} onPress={() => setSheet("settings")} />;
  const playBtn = (small: boolean) => (
    <Pressable testID="guides-play" onPress={play} style={({ pressed }) => [styles.playRound, small && styles.playSmall, pressed && styles.pressed]} accessibilityLabel={playing ? tr("Arrêter") : tr("Écouter")}>
      {playing ? <Stop size={small ? 18 : 20} color={colors.onBrandPrimary} weight="fill" /> : <Play size={small ? 18 : 20} color={colors.onBrandPrimary} weight="fill" />}
    </Pressable>
  );
  const current = (
    <View style={styles.curRow}>
      <Text style={styles.curChord} numberOfLines={1}>
        {nameOfChord(cur)}
      </Text>
      <Text style={styles.curGuides}>
        <Text style={{ color: colors.degree3rd }}>
          {tr("3ce")} {nameOf(cur.third)}
        </Text>
        {"   "}
        <Text style={{ color: colors.degree7th }}>
          {tr("7e")} {nameOf(cur.seventh)}
        </Text>
      </Text>
    </View>
  );
  const fretboard = (scale: number, rowH: number) => (
    <View>
      <Fretboard
        fretScale={scale}
        rowH={rowH}
        degreeMap={NO_DEGREES}
        visibleLayers={NO_LAYERS}
        labelMode="degree"
        showNeutral={false}
        nameOf={nameOf}
        onNotePress={onNotePress}
        windowRange={windowRange}
        marks={marks}
      />
      {step ? (
        <NeckArrows
          label={step.two ? `Pos. ${step.p + 1} · ${step.v + 1}/2` : `Pos. ${step.p + 1}`}
          onPrev={() => setPosStep(Math.max(0, pIdx - 1))}
          onNext={() => setPosStep(Math.min(posSteps.length - 1, pIdx + 1))}
          hasPrev={pIdx > 0}
          hasNext={pIdx < posSteps.length - 1}
          testID="guides-position-arrows"
        />
      ) : null}
    </View>
  );
  const movesBox = (
    <View style={styles.explain} testID="guides-moves">
      {moves.map((mv, i) => {
        const p = { a: nameOf(mv.from), r: roleName(mv.fromRole), p: nameOfChord(prevChord), b: nameOf(mv.to), r2: roleName(mv.toRole), c: nameOfChord(cur) };
        return (
          <Text key={i} style={styles.explainLine}>
            <Text style={[styles.tag, mv.semis !== 0 && styles.tagMoved]}>{moveTag(mv.semis)} </Text>
            {mv.semis === 0 ? tr("{a} ({r} de {p}) reste : c’est la {r2} de {c}.", p) : tr("{a} ({r} de {p}) → {b}, la {r2} de {c}.", p)}
          </Text>
        );
      })}
    </View>
  );
  const chip = (ch: GuideChord, i: number, w: number | undefined, compact: boolean) => {
    const on = i === at;
    return (
      <Pressable
        key={i}
        testID={`guides-step-${i}`}
        onPress={() => pick(i)}
        style={({ pressed }) => [compact ? styles.stepRow : styles.step, w !== undefined ? { width: w } : { flex: 1 }, on && styles.stepOn, pressed && styles.pressed]}
      >
        <Text style={styles.stepChord} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
          {nameOfChord(ch)}
        </Text>
        <Text style={styles.stepNotes} numberOfLines={1}>
          <Text style={{ color: colors.degree3rd }}>{nameOf(ch.third)}</Text>·<Text style={{ color: colors.degree7th }}>{nameOf(ch.seventh)}</Text>
        </Text>
        {compact ? null : (
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: i < at ? "100%" : on ? `${((bar + 1) / bars) * 100}%` : "0%" }]} />
          </View>
        )}
      </Pressable>
    );
  };
  /** The chords: one row up to 6, else rows of 6 (portrait) / 3 columns (landscape), in pixels (iOS). */
  const timeline = (avail: number, column: boolean) => {
    const per = column ? (n > 6 ? 3 : 1) : Math.min(n, 6);
    const w = Math.floor((avail - (per - 1) * 4) / per);
    return <View style={styles.timeline}>{chords.map((ch, i) => chip(ch, i, n > 6 || column ? w : undefined, column))}</View>;
  };
  const sheets = (
    <>
      <KeyWheel visible={keyOpen} rootPc={keyPc} nameOf={nameOf} onClose={() => setKeyOpen(false)} onChange={setKeyPc} />
      <Sheet visible={sheet === "prog"} onClose={() => setSheet(null)} title={tr("Progression d’accords")} testID="guides-prog-sheet">
        {CADENCES.map((g) => (
          <View key={g.id}>
            <SectionLabel>{tr(g.name)}</SectionLabel>
            <ChipRow>
              {g.items.map((c) => (
                <Chip key={c.id} testID={`guides-prog-${c.id}`} label={tr(c.name)} selected={progId === c.id} onPress={() => { setProgId(c.id); setSheet(null); }} />
              ))}
            </ChipRow>
          </View>
        ))}
        <Text style={styles.hint}>{chords.map(nameOfChord).join(" – ")}</Text>
      </Sheet>
      <Sheet visible={sheet === "settings"} onClose={() => setSheet(null)} title={tr("Réglages de l’exercice")} testID="guides-settings">
        <SectionLabel>{tr("Voix")}</SectionLabel>
        <ChipRow testID="guides-voice">
          {VOICES.map((v) => (
            <Chip key={v.id} testID={`guides-voice-${v.id}`} label={tr(v.name)} selected={voice === v.id} onPress={() => setVoice(v.id)} />
          ))}
        </ChipRow>
        <Text style={styles.hint}>{tr(voiceMeta.hint)}</Text>
        <SectionLabel>{tr("Mesures par accord")}</SectionLabel>
        <ChipRow testID="guides-bars">
          {GUIDE_BARS.map((b) => (
            <Chip key={b} testID={`guides-bars-${b}`} label={String(b)} selected={bars === b} onPress={() => setBars(b)} />
          ))}
        </ChipRow>
        <SectionLabel>{tr("Sur le manche")}</SectionLabel>
        <ChipRow testID="guides-show">
          <Chip testID="guides-show-degree" label={tr("Degrés (3, ♭7…)")} selected={show === "degree"} onPress={() => setShow("degree")} />
          <Chip testID="guides-show-note" label={tr("Noms des notes")} selected={show === "note"} onPress={() => setShow("note")} />
        </ChipRow>
        <Text style={styles.hint}>{tr("La 3ce et la 7e en couleur ; la voix qui vient de bouger est entourée en turquoise, les notes de l’accord suivant en anneaux.")}</Text>
      </Sheet>
    </>
  );
  const back = (
    <Pressable testID="guides-back" onPress={onBack} style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]} accessibilityLabel={tr("S’exercer")} hitSlop={6}>
      <CaretLeft size={20} color={colors.onSurface} weight="bold" />
    </Pressable>
  );
  const transport = (
    <View style={styles.transport}>
      <Pressable testID="guides-loop" onPress={() => setLoop(!loop)} style={[styles.smallBtn, loop && styles.smallBtnOn]} accessibilityLabel={tr("Boucle")}>
        <Repeat size={18} color={loop ? colors.brandPrimary : colors.onSurfaceTertiary} weight="bold" />
      </Pressable>
      <PlayTempo
        testID="guides-tempo"
        compact={landscape}
        bpm={tempo}
        onBpm={setTempo}
        loop={loop}
        onLoop={setLoop}
        metronome={metronome}
        onMetronome={setMetronome}
        count={count}
        sub={preparing || g.preparing ? tr("Préparation…") : groove.style !== "none" ? grooveLabel(groove) : tr("Basse + 3ce et 7e")}
      />
    </View>
  );

  // ---------- landscape: the neck and the settings on the left, the chords and what moves on the right ----------
  if (landscape) {
    const availW = width - insets.left - insets.right - 2 * spacing.lg;
    const sideW = Math.round(Math.max(230, availW * 0.3));
    const leftW = availW - sideW - spacing.md;
    return (
      <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID="guides-screen">
        <StudioBackground />
        <View style={[styles.header, styles.headerLand, { paddingTop: insets.top + spacing.xs, paddingRight: LANDSCAPE_NAV_W + spacing.md }]}>
          {back}
          <Text style={[styles.title, styles.titleLand]} numberOfLines={1}>
            {tr("Les notes guides")}
          </Text>
          <View style={{ flex: 1 }} />
          {transport}
          {playBtn(true)}
        </View>
        <View style={[styles.body, { paddingBottom: insets.bottom + spacing.sm }]}>
          <View style={{ width: leftW, gap: spacing.sm }}>
            {current}
            {fretboard(fitScale(leftW, 12), 26)}
            <View style={styles.sidePills}>
              {keyPill}
              {progPill}
              {settingsPill}
              <GroovePicker value={groove} onChange={setGroove} noneName="Nappe" testID="guides-groove" />
            </View>
          </View>
          <ScrollView style={{ width: sideW }} contentContainerStyle={{ gap: spacing.sm }} showsVerticalScrollIndicator={false}>
            {timeline(sideW, true)}
            {movesBox}
          </ScrollView>
        </View>
        {sheets}
      </View>
    );
  }

  // ---------- portrait ----------
  const contentW = width - insets.left - insets.right - 2 * spacing.lg;
  return (
    <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID="guides-screen">
      <StudioBackground />
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        {back}
        <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          {tr("Les notes guides")}
        </Text>
      </View>
      <PillRow testID="guides-pills">
        {keyPill}
        {progPill}
        {settingsPill}
        <GroovePicker value={groove} onChange={setGroove} noneName="Nappe" testID="guides-groove" />
      </PillRow>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {timeline(contentW, false)}
        {current}
        <View style={styles.bleed}>{fretboard(1, 30)}</View>
        {movesBox}
      </ScrollView>
      <View style={[styles.bottom, { paddingBottom: (usesNativeTabs ? insets.bottom : 0) + spacing.sm }]}>
        <View style={styles.playbar}>
          {transport}
          <View style={{ flex: 1 }} />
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
  backBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  title: { flex: 1, fontFamily: fonts.display, fontSize: 21, fontWeight: "700", color: c.onSurface },
  titleLand: { flex: 0, flexShrink: 1, fontSize: 16 },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.lg, gap: spacing.sm },
  bleed: { marginHorizontal: -spacing.lg },
  body: { flex: 1, flexDirection: "row", gap: spacing.md, paddingHorizontal: spacing.lg, paddingTop: spacing.xs },
  timeline: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
  sidePills: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  step: { minWidth: 0, height: 58, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary, alignItems: "center", justifyContent: "center", gap: 2, paddingHorizontal: 2 },
  stepRow: { height: 34, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 6, gap: 4 },
  stepOn: { borderColor: c.brandPrimary, borderWidth: 2, backgroundColor: "#2A2215" },
  stepChord: { flexShrink: 1, fontFamily: fonts.text, fontSize: 12, fontWeight: "700", color: c.onSurface },
  stepNotes: { fontFamily: fonts.text, fontSize: 10.5, fontWeight: "700", color: c.onSurfaceTertiary },
  progressTrack: { width: "70%", height: 3, borderRadius: 2, backgroundColor: c.surfaceTertiary, overflow: "hidden" },
  progressFill: { height: 3, backgroundColor: c.brandPrimary },
  curRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: spacing.sm },
  curChord: { flexShrink: 1, fontFamily: fonts.display, fontSize: 24, fontWeight: "700", color: c.onSurface },
  curGuides: { fontFamily: fonts.text, fontSize: 13, fontWeight: "700" },
  explain: { gap: 4, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary },
  explainLine: { fontFamily: fonts.text, fontSize: 13, lineHeight: 19, color: c.onSurfaceSecondary },
  tag: { fontWeight: "700", color: c.onSurfaceTertiary },
  tagMoved: { color: TURQUOISE },
  hint: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary, lineHeight: 17, paddingHorizontal: spacing.lg },
  bottom: { paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  playbar: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.sm, borderRadius: 28, borderWidth: 1, borderColor: c.border, backgroundColor: "rgba(28,30,36,0.80)" },
  transport: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  smallBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "transparent" },
  smallBtnOn: { borderColor: c.brandPrimary },
  tempoBox: { paddingHorizontal: spacing.sm },
  tempoText: { fontFamily: fonts.display, fontSize: 15, fontWeight: "700", color: c.onSurface },
  tempoSub: { fontFamily: fonts.text, fontSize: 11, color: c.onSurfaceTertiary },
  playRound: { width: 48, height: 48, borderRadius: 24, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center" },
  playSmall: { width: 40, height: 40, borderRadius: 20 },
  pressed: { opacity: 0.85 },
}));
