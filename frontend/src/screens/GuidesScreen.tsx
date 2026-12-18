import React, { useEffect, useMemo, useRef, useState } from "react";
import { usePause } from "@/src/components/usePause";
import { TEMPO_MAX, TEMPO_MIN } from "@/src/components/PlayTempo";
import { clampTempo, useSharedGroove, useSharedLoop, useSharedMetronome, useSharedTempo } from "@/src/playPrefs";
import { useLandRowH } from "@/src/components/landEdges";
import { Pressable, Text, View } from "react-native";

import { useKeepAwakeWhile } from "@/src/keepAwake";
import { Chip, ChipRow, SectionLabel } from "@/src/components/Chip";
import { Fretboard, fitScale, type ChordMark } from "@/src/components/Fretboard";
import { KeyWheel } from "@/src/components/KeyWheel";
import { NeckArrows } from "@/src/components/NeckArrows";
import { Pill } from "@/src/components/Pill";
import { Sheet } from "@/src/components/Sheet";
import { ExerciseFrame, SheetButton, InfoNote } from "@/src/components/ExerciseFrame";
import { playNote } from "@/src/audio/sampler";
import { RATE as PAD_RATE, playPads, synthPads, type PadPlayback } from "@/src/audio/pad";
import { useGroove } from "@/src/audio/groove";
import { addMetronome, withCountIn } from "@/src/audio/backing";
import { grooveLabel } from "@/src/components/GroovePicker";
import { resumeWebAudio } from "@/src/audio/webAudio";
import { PROGRESSION_GROUPS, progressionKeyLabel } from "@/src/music/progressions";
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
  twoStringZones,
  type GuideChord,
  type GuideNote,
  type Voice,
} from "@/src/music/guides";
import { boxVariant, cellKey, hasFullSecond, pcOf, scaleBoxes, SCALES, TUNING, type BoxWindow, type DegreeKey } from "@/src/music/theory";
import { useSettings, useKeyNames, useChordSym } from "@/src/settings";
import { SHARED, usePref, okPc, oneOf } from "@/src/prefs";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { tr } from "@/src/i18n";

const TEMPOS = [60, 70, 80, 90, 100, 120];
const MAJOR = SCALES.find((f) => f.id === "major")!;
const NO_DEGREES = new Map();
const NO_LAYERS = new Set<DegreeKey>();

/**
 * S’exercer › Arpèges › Les notes guides (FS-13, mockups 53 to 55): only the 3rd and the 7th of each chord of a chord
 * progression; each voice stays (=) or slides by a half step (↓½, ringed), the next chord's guide tones as rings.
 * A synth pad plays the bass and the two guide tones, in a loop.
 */
export function GuidesScreen({ onBack }: { onBack: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { settings } = useSettings();
  const sym = useChordSym(); // ∆7 / ø or maj7 / m7♭5 (M2)

  const [keyPc, setKeyPc] = usePref<number>(SHARED, "key", 0, okPc); // C
  const nameOf = useKeyNames(keyPc); // the notes spelled in the key (M1)
  const [keyOpen, setKeyOpen] = useState(false);
  const [progId, setProgId] = usePref("guides", "prog", "251");
  const [voice, setVoice] = usePref<Voice>("guides", "voice", "position", oneOf<Voice>(["two", "position", "line"]));
  const [bars, setBars] = usePref<number>("guides", "bars", 2, (n) => n >= 1 && n <= 4);
  // Notes or degrees: the app's one setting (Réglages › Manche › Étiquettes), changed here for every screen (E3).
  const show = settings.labelMode; // Affichage (« Aa ») or Réglages
  const [sheet, setSheet] = useState<"prog" | "settings" | null>(null);
  const [at, setAt] = useState(0);
  const [bar, setBar] = useState(0);
  // Pause (1.131): stopped on a chord, Play goes on from it at once; Stop: back to the first chord.
  const pz = usePause(() => stop(), () => {
    setAt(0);
    setBar(0);
  });
  const [playing, setPlaying] = useState(false);
  useKeepAwakeWhile(playing); // FS-52
  const [loop, setLoop] = useSharedLoop(); // 1.121: shared
  const [tempoPref, setTempo] = useSharedTempo(); // 1.121: shared
  const tempo = clampTempo(tempoPref, TEMPO_MIN, TEMPO_MAX);
  const [metronome, setMetronome] = useSharedMetronome();
  const [count, setCount] = useState<number | null>(null); // the count-in beat
  const [posStep, setPosStep] = useState<number | null>(null); // null: the position with the tonic on the low E
  const [zoneStep, setZoneStep] = useState<number | null>(null); // Sur 2 cordes: null = the zone nearest the position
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

  // Sur 2 cordes (1.134.1): the zones of the neck whose voicings really differ — the scale positions overlap, and on two
  // strings neighbouring positions gave the same voicings. The arrows move from zone to zone; at first, the zone nearest
  // the position.
  const zones = useMemo(() => twoStringZones(chords, maxFret), [chords, maxFret]);
  useEffect(() => setZoneStep(null), [chords]);
  const nearZone = useMemo(() => {
    let best = 0;
    zones.forEach((z, i) => Math.abs(z.centre - (lo + hi) / 2) < Math.abs(zones[best].centre - (lo + hi) / 2) && (best = i));
    return best;
  }, [zones, lo, hi]);
  const zIdx = Math.max(0, Math.min(zoneStep ?? nearZone, zones.length - 1));
  const zone = zones[zIdx];
  const pairs = useMemo(() => zone?.voicings ?? chords.map(() => []), [zone, chords]);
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
  const [groove, setGroove] = useSharedGroove();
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
  useEffect(() => {
    stop();
    pz.clear();
  }, [keyPc, progId, bars, tempo, pIdx, zIdx, groove, metronome]); // eslint-disable-line react-hooks/exhaustive-deps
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
      if (!loop) return pz.stopAll(); // the end: the next Play starts from the first chord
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
    // The count-in heard once, then the passes chained with no gap (playPads' intro).
    const nativeLoop = loop && from === 0;
    const p = await playPads(mix, nativeLoop, onEnd, PAD_RATE, nativeLoop ? preMs : 0);
    if (my !== token.current) {
      p?.stop();
      return;
    }
    setPreparing(false);
    if (!p) return stop();
    pad.current?.stop();
    pad.current = p;
    follow(() => (nativeLoop && !preMs ? p.positionMs() % durationMs : p.positionMs())); // after an intro, it is counted once

  };
  const play = () => {
    if (playing) return pz.pause(); // the chord stays: Play goes on from it
    const resume = pz.resume();
    resumeWebAudio();
    setPlaying(true);
    const from = Math.min(at, n - 1);
    if (groove.style !== "none") {
      const steps = chords.length % 2 ? [...chords.keys(), chords.length - 1] : [...chords.keys()];
      g.start(
        steps.map((i) => {
          const c = chords[i];
          return { root: c.root, tones: [pcOf(c.third - c.root), c.quality === "ø" ? 6 : 7, pcOf(c.seventh - c.root)], beats: bars * 4, comp: pairs[i].map((x) => x.midi) };
        }),
        from,
        { style: groove.style, guitar: groove.guitar, tempo, loop, volume: settings.volume, metronome, countIn: resume ? 0 : settings.countIn },
        (k) => setAt(steps[k]),
        () => setPlaying(false),
        setCount,
      );
      return;
    }
    startRun(from, !resume);
  };
  const pick = (i: number) => {
    stop();
    pz.clear();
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
  const keyLabel = progressionKeyLabel(prog, keyPc, nameOf, tr); // « C », « C · en Am », « A dorien »
  const keyPill = <Pill testID="pill-key" label={keyLabel} accent onPress={() => setKeyOpen(true)} />;
  const progPill = <Pill testID="pill-guides-prog" label={tr(prog.name)} onPress={() => setSheet("prog")} />;
  // Its settings: the round sliders button of the scale exercises, no label (as in Improviser).
  const settingsPill = <SheetButton onPress={() => setSheet("settings")} testID="pill-guides-settings" />;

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
  const landRowH = useLandRowH(30 + spacing.sm); // landscape: the neck takes the height left, under the chord line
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
      {voice === "two" && zone ? (
        <NeckArrows
          label={tr("Zone {i}/{n} · cases {a}–{b}", { i: zIdx + 1, n: zones.length, a: zone.min, b: zone.max })}
          onPrev={() => setZoneStep(Math.max(0, zIdx - 1))}
          onNext={() => setZoneStep(Math.min(zones.length - 1, zIdx + 1))}
          hasPrev={zIdx > 0}
          hasNext={zIdx < zones.length - 1}
          testID="guides-position-arrows"
        />
      ) : step ? (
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
      <InfoNote testID="guides-legend">{tr("La 3ce et la 7e en couleur ; la voix qui vient de bouger est entourée en turquoise, les notes de l’accord suivant en anneaux.")}</InfoNote>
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
        {PROGRESSION_GROUPS.map((g) => (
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
      <Sheet visible={sheet === "settings"} onClose={() => setSheet(null)} title={tr("Réglages")} testID="guides-settings">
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
      </Sheet>
    </>
  );
  return (
    <ExerciseFrame
      testID="guides"
      theoryId="guides"
      title={tr("Les notes guides")}
      onBack={onBack}
      backLabel={tr("S’exercer")}
      info
      transport={{
        tempo,
        onTempo: setTempo,
        loop,
        onLoop: setLoop,
        metronome,
        onMetronome: setMetronome,
        count,
        preparing: !!(preparing || g.preparing),
        sub: preparing || g.preparing ? tr("Préparation…") : groove.style !== "none" ? grooveLabel(groove) : tr("Basse + 3ce et 7e"),
        groove,
        onGroove: setGroove,
        noneName: "Nappe",
        playing,
        pause: { paused: pz.paused, onStop: pz.stopAll },
        onPlay: play,
        testID: "guides",
      }}
      pills={
        <>
          {keyPill}
          {progPill}
          {settingsPill}
        </>
      }
      portrait={(contentW) => (
        <>
          {timeline(contentW, false)}
          {current}
          <View style={styles.bleed}>{fretboard(1, 30)}</View>
          {movesBox}
        </>
      )}
      landscape={(leftW, sideW) => ({
        left: (
          <>
            {current}
            {fretboard(fitScale(leftW, 12), landRowH)}
          </>
        ),
        side: (
          <>
            {timeline(sideW, true)}
            {movesBox}
          </>
        ),
      })}
      sheets={sheets}
    />
  );
}

const useStyles = makeStyles((c) => ({
  bleed: { marginHorizontal: -spacing.lg },
  timeline: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
  step: { minWidth: 0, height: 58, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary, alignItems: "center", justifyContent: "center", gap: 2, paddingHorizontal: 2 },
  stepRow: { height: 34, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 6, gap: 4 },
  stepOn: { borderColor: c.brandPrimary, borderWidth: 2, backgroundColor: c.amberTint },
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
  tagMoved: { color: c.teal },
  hint: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary, lineHeight: 17, paddingHorizontal: spacing.lg },
  pressed: { opacity: 0.85 },
}));
