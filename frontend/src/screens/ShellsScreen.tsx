import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CaretLeft, Metronome, Play, Repeat, Stop } from "phosphor-react-native";

import { useKeepAwakeWhile } from "@/src/keepAwake";
import { LANDSCAPE_NAV_W } from "@/src/components/AppTabBar";
import { Chip, ChipRow, SectionLabel } from "@/src/components/Chip";
import { Fretboard, fitScale, type ChordMark } from "@/src/components/Fretboard";
import { KeyWheel } from "@/src/components/KeyWheel";
import { Pill, PillRow } from "@/src/components/Pill";
import { Sheet } from "@/src/components/Sheet";
import { StudioBackground } from "@/src/components/StudioBackground";
import { initAudio, playChordNotes, playClick, playNote, preloadClicks, preloadNotes, stopChordNotes } from "@/src/audio/sampler";
import { resumeWebAudio, webAudioScheduling } from "@/src/audio/webAudio";
import { startCountIn } from "@/src/audio/countIn";
import { PlayTempo } from "@/src/components/PlayTempo";
import { CADENCES } from "@/src/music/cadences";
import { guideChords, guideProgById, moveTag, movesOf, type GuideChord } from "@/src/music/guides";
import { BASSES, RHYTHMS, progressionShells, rhythmPlan, twelveKeys, type Bass, type ShellRhythm } from "@/src/music/shells";
import { renderSwing } from "@/src/audio/backing";
import { grooveHits } from "@/src/audio/groove";
import { GroovePicker, grooveLabel, type GrooveValue } from "@/src/components/GroovePicker";
import { playPads, type PadPlayback } from "@/src/audio/pad";
import { cellKey, pcOf, type BoxWindow, type DegreeKey } from "@/src/music/theory";
import { usesNativeTabs } from "@/src/navigation";
import { useSettings, useKeyNames, useChordSym } from "@/src/settings";
import { SHARED, usePref, okGroove, okPc, okTempo, oneOf } from "@/src/prefs";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { tr } from "@/src/i18n";

const TEMPOS = [60, 70, 80, 90, 100, 120];
const BARS = [1, 2, 4];
const NO_DEGREES = new Map();
const NO_LAYERS = new Set<DegreeKey>();
const TURQUOISE = "#2DD4BF";
const STRUM_MS = 18; // the strings of a strum, low to high
const TWELVE = "251x12"; // « II–V–I dans les 12 tonalités »: fixed shells (shells.ts, TWELVE_KEYS)
const TWELVE_NAME = "II–V–I dans les 12 tonalités";

/**
 * S’exercer › Arpèges › Shell voicings (FS-53): a chord progression played with shells (root + 3rd + 7th). The bass
 * goes from the low E to the A so that the hand stays in one area; the voice that just moved is ringed, the next chord
 * shown as rings. Played on the guitar samples in a Charleston rhythm (or one attack per bar), in a loop.
 */
export function ShellsScreen({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { colors } = useTheme();
  const { settings, update } = useSettings();
  const sym = useChordSym(); // ∆7 / ø or maj7 / m7♭5 (M2)
  const { width, height } = useWindowDimensions();
  const landscape = width > height;

  const [keyPc, setKeyPc] = usePref(SHARED, "key", 0, okPc); // C
  const [keyOpen, setKeyOpen] = useState(false);
  const [progId, setProgId] = usePref("shells", "prog", "251");
  const [startBass, setStartBass] = usePref<Bass>("shells", "bass", 5, oneOf<Bass>([6, 5]));
  const [rhythm, setRhythm] = usePref<ShellRhythm>("shells", "rhythm", "charleston", oneOf<ShellRhythm>(["charleston", "whole", "doubled"]));
  const [bars, setBars] = usePref("shells", "bars", 1, (n) => n >= 1 && n <= 4);
  // Notes or degrees: the app's one setting (Réglages › Manche › Étiquettes), changed here for every screen (E3).
  const show = settings.labelMode;
  const setShow = (v: "degree" | "note") => update({ labelMode: v });
  const [sheet, setSheet] = useState<"prog" | "settings" | null>(null);
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  useKeepAwakeWhile(playing);
  const [loop, setLoop] = usePref("shells", "loop", true);
  const [tempo, setTempo] = usePref("shells", "tempo", settings.startTempo, okTempo);
  // The groove (shared rhythm patterns): Jazz by default (the guitar in the chosen comping rhythm), Rock (its own strum),
  // or none (the guitar alone, with the metronome); with or without the guitar.
  const [groove, setGroove] = usePref<GrooveValue>("shells", "groove", { style: settings.startGroove, guitar: true }, okGroove);
  const backing = groove.style;
  const [metronome, setMetronome] = usePref("shells", "metronome", settings.startMetronome); // the swing backing keeps the time
  const metroRef = useRef(metronome);
  metroRef.current = metronome;
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const loopRef = useRef(loop);
  loopRef.current = loop;

  const twelve = progId === TWELVE;
  const prog = guideProgById(twelve ? "251" : progId);
  const twelveData = useMemo(() => twelveKeys(), []);
  // « II–V–I sur 2 mesures » (doubled): only for the II–V–I (3 chords, or the 12 keys).
  const doubledOk = twelve || prog.steps.length === 3;
  const doubled = rhythm === "doubled" && doubledOk;
  const rhythmEff: ShellRhythm = rhythm === "doubled" && !doubledOk ? "charleston" : rhythm;
  // An odd number of chords gets one more bar (the last chord again): the Charleston phrases go by 2 bars. Doubled:
  // the 3 chords as they are (2 + 2 + 4 beats); the 12 keys: II, V, I (without the second bar of I).
  const chords = useMemo(() => {
    if (twelve) return doubled ? twelveData.chords.filter((_, i) => i % 4 !== 3) : twelveData.chords;
    const c = guideChords(prog, keyPc);
    return c.length % 2 && !doubled ? [...c, c[c.length - 1]] : c;
  }, [twelve, twelveData, prog, keyPc, doubled]);
  const group = twelve ? (doubled ? 3 : 4) : 0; // the 12 keys: chords per key
  const keyOfChord = (i: number) => twelveData.keys[Math.floor(i / group) * 4];
  const n = chords.length;
  const i0 = Math.min(at, n - 1);
  const cur = chords[i0];
  const prevChord = chords[(i0 - 1 + n) % n];
  // The notes spelled in the key being played (M1) — the 12 keys: the key of the current II–V–I.
  const nameOf = useKeyNames(twelve ? keyOfChord(i0) : keyPc);
  const shells = useMemo(
    () =>
      twelve
        ? doubled
          ? twelveData.shells.filter((_, i) => i % 4 !== 3)
          : twelveData.shells
        : progressionShells(chords, startBass, Math.min(settings.fretCount, 15)),
    [twelve, twelveData, chords, startBass, settings.fretCount, doubled],
  );
  const shell = shells[i0];
  const nextShell = shells[(i0 + 1) % n];
  const nameOfChord = (ch: GuideChord) => `${nameOf(ch.root)}${sym(ch.quality)}`;

  const marks = useMemo(() => {
    const m = new Map<string, ChordMark>();
    const prevPcs = new Set([prevChord.third, prevChord.seventh]);
    const here = new Set(shell.notes.map((x) => cellKey(x.string, x.fret)));
    nextShell.notes.forEach((x) => {
      const k = cellKey(x.string, x.fret);
      if (!here.has(k)) m.set(k, { kind: "ghost", degree: x.role, label: "" });
    });
    shell.muted.forEach((s) => m.set(cellKey(s, 0), { kind: "muted", degree: "root", label: "×" }));
    shell.notes.forEach((x) => {
      const pc = pcOf(x.midi);
      const guide = x.role === "third" || x.role === "seventh";
      m.set(cellKey(x.string, x.fret), { kind: "played", degree: x.role, label: show === "note" ? nameOf(pc) : x.label, ring: guide && !prevPcs.has(pc) });
    });
    return m;
  }, [shell, nextShell, prevChord, show, nameOf]);
  const windowRange: BoxWindow = { min: shell.min, max: shell.max, cells: new Set(shell.notes.map((x) => cellKey(x.string, x.fret))) };
  const moves = useMemo(() => movesOf(prevChord, cur), [prevChord, cur]);

  // ---------- sound: the guitar, strummed in the chosen rhythm ----------
  useEffect(() => {
    preloadNotes(Array.from({ length: 30 }, (_, i) => 40 + i));
    preloadClicks();
    return () => {
      timers.current.forEach(clearTimeout);
      stopChordNotes();
    };
  }, []);
  const pad = useRef<PadPlayback | null>(null);
  const poll = useRef<ReturnType<typeof setInterval> | null>(null);
  const token = useRef(0);
  const [preparing, setPreparing] = useState(false);
  const [count, setCount] = useState<number | null>(null); // the count-in beat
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
    setCount(null);
  };
  useEffect(
    () => () => {
      token.current += 1;
      pad.current?.stop();
      if (poll.current) clearInterval(poll.current);
    },
    [],
  );
  useEffect(stop, [keyPc, progId, startBass, rhythm, bars, tempo, groove]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (backing !== "none") stop(); // the metronome is mixed into the backing: changing it restarts
  }, [metronome]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setAt(0), [progId, doubled]);

  /**
   * With the swing backing: bass, drums, metronome and (iOS / Android) the guitar mixed ahead into one sound; the screen
   * follows the player's clock. On the web the guitar is played live alongside.
   */
  const runSwing = async (from: number, first = true) => {
    const my = ++token.current;
    const beat = 60000 / tempo;
    const barMs = 4 * beat;
    const plan = rhythmPlan(n, rhythmEff, bars, true);
    const part = chords.slice(from).map((c, k) => ({
      root: c.root,
      tones: [pcOf(c.third - c.root), c.quality === "ø" ? 6 : 7, pcOf(c.seventh - c.root)],
      beats: plan[from + k].beats,
      hits: backing === "rock" ? grooveHits("rock", plan[from + k].beats) : plan[from + k].hits,
      comp: groove.guitar ? shells[from + k].notes.map((x) => x.midi).sort((a, b) => a - b) : null,
    }));
    const startsBeat: number[] = [];
    let total = 0;
    part.forEach((c) => {
      startsBeat.push(total);
      total += c.beats;
    });
    setPreparing(true);
    await new Promise((r) => setTimeout(r, 30));
    if (my !== token.current) return;
    // The count-in (Réglages › Exercices), mixed into the sound: first pass only — the loop then starts on the chords.
    const r = renderSwing({ style: backing === "rock" ? "rock" : "swing", chords: part, tempo, metronome, volume: settings.volume, countIn: first ? settings.countIn : 0 });
    const pre = r.countInMs;
    const nativeLoop = loop && from === 0 && !pre;
    const durationMs = Math.ceil(total / 4) * barMs;
    const p = await playPads(r.mix, nativeLoop, () => {
      if (my !== token.current) return;
      if (!loopRef.current) return stop();
      runSwing(0, false);
    }, r.rate);
    if (my !== token.current) {
      p?.stop();
      return;
    }
    setPreparing(false);
    if (!p) return stop();
    pad.current?.stop();
    pad.current = p;
    if (!r.guitarMixed && groove.guitar) {
      // Web: the guitar live, on the same grid (each pass is restarted by the backing's end).
      const seq: { midi: number; at: number }[] = [];
      part.forEach((c, k) => c.hits.forEach(([a]) => (c.comp ?? []).forEach((m, s) => seq.push({ midi: m, at: pre + (startsBeat[k] + a) * beat + s * STRUM_MS }))));
      playChordNotes(seq, settings.volume * 0.85);
    }
    if (poll.current) clearInterval(poll.current);
    poll.current = setInterval(() => {
      const pos = p.positionMs();
      if (pos < pre) {
        setCount((Math.floor(pos / beat) % 4) + 1);
        return;
      }
      if (pre) setCount(null);
      const b = (nativeLoop ? pos % durationMs : pos - pre) / beat;
      let k = 0;
      while (k + 1 < startsBeat.length && startsBeat[k + 1] <= b) k++;
      setAt(from + k);
    }, 100);
  };

  const run = (from: number) => {
    const beat = 60000 / tempo;
    const bar = 4 * beat;
    const seq: { midi: number; at: number }[] = [];
    const starts: number[] = [];
    let t = 0;
    const plan = rhythmPlan(n, rhythmEff, bars, false);
    for (let i = from; i < n; i++) {
      starts.push(t);
      const midis = shells[i].notes.map((x) => x.midi).sort((a, b) => a - b);
      plan[i].hits.forEach(([a]) => midis.forEach((m, k) => seq.push({ midi: m, at: t + a * beat + k * STRUM_MS })));
      t += plan[i].beats * beat;
    }
    t = Math.ceil(t / bar) * bar; // whole bars: the loop stays on the beat
    playChordNotes(seq, settings.volume * 0.85);
    // The metronome: every beat (the 1 accented). Each beat of the bar has its own click player (playClick(0…3)):
    // with a single one, a click still ringing swallowed the next beats and only the Charleston-like ones were heard.
    const t0 = Date.now() + 30; // as the chord notes
    for (let k = 0; k * beat < t - 1; k++) {
      if (webAudioScheduling) {
        if (metroRef.current) playClick(k % 4, settings.volume * 0.7, t0 + k * beat);
      } else timers.current.push(setTimeout(() => metroRef.current && playClick(k % 4, settings.volume * 0.7), k * beat));
    }
    starts.forEach((s, k) => timers.current.push(setTimeout(() => setAt(from + k), s)));
    timers.current.push(setTimeout(() => (loopRef.current ? run(0) : setPlaying(false)), t));
  };
  const play = () => {
    if (playing) return stop();
    resumeWebAudio();
    initAudio();
    setPlaying(true);
    if (backing !== "none") runSwing(i0);
    else startCountIn(settings.countIn, tempo, settings.volume, setCount, () => run(i0), timers.current);
  };
  const pick = (i: number) => {
    stop();
    setAt(i);
    resumeWebAudio();
    initAudio();
    playChordNotes(shells[i].notes.map((x, k) => ({ midi: x.midi, at: k * STRUM_MS })), settings.volume * 0.85);
  };
  const onNotePress = (midi: number) => {
    resumeWebAudio();
    playNote(midi, settings.volume);
  };

  // ---------- pieces ----------
  const roleName = (r: "third" | "seventh") => (r === "third" ? tr("3ce") : tr("7e"));
  const rhythmMeta = RHYTHMS.find((r) => r.id === rhythmEff)!;
  const keyLabel = prog.minor ? tr("{k} · en {m}", { k: nameOf(keyPc), m: `${nameOf(pcOf(keyPc + 9))}m` }) : nameOf(keyPc);
  // The 12 keys: the key is the one of the II–V–I being played (no key to choose).
  const keyPill = twelve ? (
    <Pill testID="pill-key" label={tr("Tonalité {n}/12 : {k}", { n: Math.floor(i0 / group) + 1, k: nameOf(keyOfChord(i0)) })} accent onPress={() => setSheet("prog")} />
  ) : (
    <Pill testID="pill-key" label={keyLabel} accent onPress={() => setKeyOpen(true)} />
  );
  const progPill = <Pill testID="pill-shells-prog" label={twelve ? tr(TWELVE_NAME) : tr(prog.name)} onPress={() => setSheet("prog")} />;
  const settingsPill = <Pill testID="pill-shells-settings" label={doubled ? tr(rhythmMeta.name) : `${tr(rhythmMeta.name)} · ${tr("{n} mes.", { n: bars })}`} onPress={() => setSheet("settings")} />;
  const back = (
    <Pressable testID="shells-ex-back" onPress={onBack} style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]} accessibilityLabel={tr("S’exercer")} hitSlop={6}>
      <CaretLeft size={20} color={colors.onSurface} weight="bold" />
    </Pressable>
  );
  const playBtn = (small: boolean) => (
    <Pressable testID="shells-ex-play" onPress={play} style={({ pressed }) => [styles.playRound, small && styles.playSmall, pressed && styles.pressed]} accessibilityLabel={playing ? tr("Arrêter") : tr("Écouter")}>
      {playing ? <Stop size={small ? 18 : 20} color={colors.onBrandPrimary} weight="fill" /> : <Play size={small ? 18 : 20} color={colors.onBrandPrimary} weight="fill" />}
    </Pressable>
  );
  const transport = (
    <View style={styles.transport}>
      <Pressable testID="shells-ex-loop" onPress={() => setLoop(!loop)} style={[styles.smallBtn, loop && styles.smallBtnOn]} accessibilityLabel={tr("Boucle")}>
        <Repeat size={18} color={loop ? colors.brandPrimary : colors.onSurfaceTertiary} weight="bold" />
      </Pressable>
      <Pressable testID="shells-ex-metronome" onPress={() => setMetronome(!metronome)} style={[styles.smallBtn, metronome && styles.smallBtnOn]} accessibilityLabel={tr("Métronome")} accessibilityState={{ selected: metronome }}>
        <Metronome size={18} color={metronome ? colors.brandPrimary : colors.onSurfaceTertiary} weight="bold" />
      </Pressable>
      <PlayTempo
        testID="shells-ex-tempo"
        compact={landscape}
        bpm={tempo}
        onBpm={setTempo}
        loop={loop}
        onLoop={setLoop}
        metronome={metronome}
        onMetronome={setMetronome}
        count={count}
        sub={preparing ? tr("Préparation…") : backing !== "none" ? grooveLabel(groove) : tr(rhythmMeta.name)}
      />
    </View>
  );
  const current = (
    <View style={styles.curRow}>
      <Text style={styles.curChord} numberOfLines={1}>
        {nameOfChord(cur)}
      </Text>
      <Text style={styles.curSub}>{shell.bass === 6 ? tr("Basse sur Mi") : tr("Basse sur La")} · {tr("case {n}", { n: shell.rootFret })}</Text>
    </View>
  );
  const fretboard = (scale: number, rowH: number) => (
    <Fretboard fretScale={scale} rowH={rowH} degreeMap={NO_DEGREES} visibleLayers={NO_LAYERS} labelMode="degree" showNeutral={false} nameOf={nameOf} onNotePress={onNotePress} windowRange={windowRange} marks={marks} />
  );
  const movesBox = (
    <View style={styles.explain} testID="shells-moves">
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
  const chip = (ch: GuideChord, i: number, w: number | undefined, compact: boolean) => (
    <Pressable key={i} testID={`shells-step-${i}`} onPress={() => pick(i)} style={({ pressed }) => [compact ? styles.stepRow : styles.step, w !== undefined ? { width: w } : { flex: 1 }, i === i0 && styles.stepOn, pressed && styles.pressed]}>
      <Text style={styles.stepChord} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {nameOfChord(ch)}
      </Text>
      <Text style={styles.stepSub}>{shells[i].bass === 6 ? "Mi" : "La"}</Text>
    </Pressable>
  );
  const timeline = (avail: number, column: boolean) => {
    const per = column ? (n >= 4 ? 2 : 1) : Math.min(n, 6);
    const w = Math.floor((avail - (per - 1) * 4) / per);
    if (twelve) {
      // The 12 keys: only the II–V–I being played.
      const g = Math.floor(i0 / group) * group;
      const per = column ? 2 : group;
      const w4 = Math.floor((avail - (per - 1) * 4) / per);
      return <View style={styles.timeline}>{Array.from({ length: group }, (_, k) => g + k).map((i) => chip(chords[i], i, w4, column))}</View>;
    }
    return <View style={styles.timeline}>{chords.map((ch, i) => chip(ch, i, n > 6 || column ? w : undefined, column))}</View>;
  };
  const sheets = (
    <>
      <KeyWheel visible={keyOpen} rootPc={keyPc} nameOf={nameOf} onClose={() => setKeyOpen(false)} onChange={setKeyPc} />
      <Sheet visible={sheet === "prog"} onClose={() => setSheet(null)} title={tr("Progression d’accords")} testID="shells-prog-sheet">
        {CADENCES.map((g) => (
          <View key={g.id}>
            <SectionLabel>{tr(g.name)}</SectionLabel>
            <ChipRow>
              {g.items.map((c) => (
                <Chip key={c.id} testID={`shells-prog-${c.id}`} label={tr(c.name)} selected={progId === c.id} onPress={() => { setProgId(c.id); setSheet(null); }} />
              ))}
            </ChipRow>
          </View>
        ))}
        <SectionLabel>{tr("Les 12 tonalités")}</SectionLabel>
        <ChipRow>
          <Chip testID="shells-prog-twelve" label={tr(TWELVE_NAME)} selected={twelve} onPress={() => { setProgId(TWELVE); setSheet(null); }} />
        </ChipRow>
        <Text style={styles.hint}>
          {twelve
            ? tr("Cycle des quartes : C, F, B♭, E♭, A♭, D♭, G♭, B, E, A, D, G. Deux schémas qui alternent, sans grand déplacement : II sur Mi, V sur La, I sur Mi 2 cases plus bas, puis l’inverse.")
            : chords.map(nameOfChord).join(" – ")}
        </Text>
      </Sheet>
      <Sheet visible={sheet === "settings"} onClose={() => setSheet(null)} title={tr("Réglages de l’exercice")} testID="shells-settings">
        <SectionLabel>{tr("Rythme")}</SectionLabel>
        <ChipRow testID="shells-rhythm">
          {RHYTHMS.filter((r) => r.id !== "doubled" || doubledOk).map((r) => (
            <Chip key={r.id} testID={`shells-rhythm-${r.id}`} label={tr(r.name)} selected={rhythmEff === r.id} onPress={() => setRhythm(r.id)} />
          ))}
        </ChipRow>
        <Text style={styles.hint}>{tr(rhythmMeta.hint)}</Text>
        {twelve ? null : (
          <>
            <SectionLabel>{tr("Premier accord")}</SectionLabel>
            <ChipRow testID="shells-start">
              {BASSES.map((b) => (
                <Chip key={b.id} testID={`shells-start-${b.id}`} label={tr(b.name)} selected={startBass === b.id} onPress={() => setStartBass(b.id)} />
              ))}
            </ChipRow>
            <Text style={styles.hint}>{tr("Ensuite la basse passe de Mi à La pour que la main reste au même endroit.")}</Text>
          </>
        )}
        {doubled ? null : (
          <>
            <SectionLabel>{tr("Mesures par accord")}</SectionLabel>
            <ChipRow testID="shells-bars">
              {BARS.map((b) => (
                <Chip key={b} testID={`shells-bars-${b}`} label={String(b)} selected={bars === b} onPress={() => setBars(b)} />
              ))}
            </ChipRow>
          </>
        )}
        <SectionLabel>{tr("Sur le manche")}</SectionLabel>
        <ChipRow testID="shells-show">
          <Chip testID="shells-show-degree" label={tr("Degrés (3, ♭7…)")} selected={show === "degree"} onPress={() => setShow("degree")} />
          <Chip testID="shells-show-note" label={tr("Noms des notes")} selected={show === "note"} onPress={() => setShow("note")} />
        </ChipRow>
      </Sheet>
    </>
  );

  if (landscape) {
    const availW = width - insets.left - insets.right - 2 * spacing.lg;
    const sideW = Math.round(Math.max(230, availW * 0.3));
    const leftW = availW - sideW - spacing.md;
    return (
      <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID="shells-ex-screen">
        <StudioBackground />
        <View style={[styles.header, styles.headerLand, { paddingTop: insets.top + spacing.xs, paddingRight: LANDSCAPE_NAV_W + spacing.md }]}>
          {back}
          <Text style={[styles.title, styles.titleLand]} numberOfLines={1}>
            {tr("Shell voicings")}
          </Text>
          <View style={{ flex: 1 }} />
          {transport}
          {playBtn(true)}
        </View>
        <View style={[styles.body, { paddingBottom: insets.bottom + spacing.sm }]}>
          <View style={{ width: leftW, gap: spacing.sm }}>
            {current}
            {fretboard(fitScale(leftW, 15), 26)}
            <View style={styles.sidePills}>
              {keyPill}
              {progPill}
              {settingsPill}
              <GroovePicker value={groove} onChange={setGroove} noneName="Guitare seule" testID="shells-groove" />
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

  const contentW = width - insets.left - insets.right - 2 * spacing.lg;
  return (
    <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID="shells-ex-screen">
      <StudioBackground />
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        {back}
        <Text style={styles.title} numberOfLines={1}>
          {tr("Shell voicings")}
        </Text>
      </View>
      <PillRow testID="shells-pills">
        {keyPill}
        {progPill}
        {settingsPill}
        <GroovePicker value={groove} onChange={setGroove} noneName="Guitare seule" testID="shells-groove" />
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
  step: { minWidth: 0, height: 52, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary, alignItems: "center", justifyContent: "center", gap: 2, paddingHorizontal: 2 },
  stepRow: { height: 34, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 6, gap: 4 },
  stepOn: { borderColor: c.brandPrimary, borderWidth: 2, backgroundColor: "#2A2215" },
  stepChord: { flexShrink: 1, fontFamily: fonts.text, fontSize: 12, fontWeight: "700", color: c.onSurface },
  stepSub: { fontFamily: fonts.text, fontSize: 10.5, fontWeight: "600", color: c.onSurfaceTertiary },
  curRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: spacing.sm },
  curChord: { flexShrink: 1, fontFamily: fonts.display, fontSize: 24, fontWeight: "700", color: c.onSurface },
  curSub: { fontFamily: fonts.text, fontSize: 12, fontWeight: "600", color: c.onSurfaceTertiary },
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
