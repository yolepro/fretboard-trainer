import React, { useEffect, useMemo, useRef, useState } from "react";
import { SCALE_LEAD_MS, anticFor, anticipating as isAnticipating, beatsLeftFromGroove, chordAt, chordBeats, chordTiming, grooveSteps, progressWidth } from "@/src/music/improTiming";
import { barsOf, grooveForBars, groovesForBars, improFamilyGroups, improProgIn, improProgKey } from "@/src/music/improProgs";
import { FAMILIES, type Family } from "@/src/music/progressions";
import { usePause } from "@/src/components/usePause";
import { TEMPO_MAX, TEMPO_MIN } from "@/src/components/PlayTempo";
import { clampTempo, useSharedGroove, useSharedLoop, useSharedMetronome, useSharedTempo } from "@/src/playPrefs";
import { useLandRowH } from "@/src/components/landEdges";
import { Pressable, Text, View, useWindowDimensions } from "react-native";

import { useKeepAwakeWhile } from "@/src/keepAwake";
import { Chip, ChipRow, SectionLabel } from "@/src/components/Chip";
import { Fretboard, fitScale, type ChordMark } from "@/src/components/Fretboard";
import { KeyWheel } from "@/src/components/KeyWheel";
import { NeckArrows } from "@/src/components/NeckArrows";
import { Pill } from "@/src/components/Pill";
import { Sheet } from "@/src/components/Sheet";
import { ExerciseFrame } from "@/src/components/ExerciseFrame";
import { playNote } from "@/src/audio/sampler";
import { RATE as PAD_RATE, playPads, synthPads, type PadPlayback } from "@/src/audio/pad";
import { useGroove } from "@/src/audio/groove";
import { addMetronome, withCountIn } from "@/src/audio/backing";
import { grooveLabel } from "@/src/components/GroovePicker";
import { resumeWebAudio } from "@/src/audio/webAudio";
import { guideChords, twoStringVoicings } from "@/src/music/guides";
import {
  ANTICIPATIONS,
  IMPRO_BARS,
  degreeOver,
  improCells,
  improFrames,
  improChords,
  scaleChange,
  avoidNotes,
  modesFor,
  scaleIn,
  targetsIn,
  type ImproChord,
  type ImproScaleMode,
  type ImproTargets,
} from "@/src/music/impro";
import { boxVariant, cellKey, hasFullSecond, pcOf, scaleBoxes, SCALES, TUNING, type BoxWindow, type DegreeKey } from "@/src/music/theory";
import { useSettings, useKeyNames, useChordSym } from "@/src/settings";
import { SHARED, usePref, okPc, oneOf } from "@/src/prefs";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { tr } from "@/src/i18n";

const MAJOR = SCALES.find((f) => f.id === "major")!;
const NO_DEGREES = new Map();
const NO_LAYERS = new Set<DegreeKey>();
const ROLE_COLOR: Record<string, "degreeRoot" | "degree3rd" | "degree5th" | "degree7th"> = { root: "degreeRoot", third: "degree3rd", fifth: "degree5th", seventh: "degree7th" };

/**
 * Improviser › a family › its progression (FS-43, FS-87): the chords of a progression in a loop (groove or pad), the
 * scale in one position on the neck, the targets of the chord heard in colour; a few beats before the change, the next
 * chord's targets ringed in amber, the notes that come in (dashed) and the ones that go (faded).
 */
/** `family` (FS-87): the Improviser family it was opened from — its progressions only, its own choice kept. */
export function ImproScreen({ family, onBack }: { family: Family; onBack: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { settings } = useSettings();
  const sym = useChordSym();

  const [keyPc, setKeyPc] = usePref<number>(SHARED, "key", 0, okPc);
  const nameOf = useKeyNames(keyPc);
  const [keyOpen, setKeyOpen] = useState(false);
  const [legacyProg] = usePref("impro", "prog", "251"); // before FS-87: one choice for all
  const [progId, setProgId] = usePref("impro", improProgKey(family), legacyProg);
  const famName = FAMILIES.find((f) => f.id === family)!.name;
  const win = useWindowDimensions();
  const landscapeNow = win.width > win.height;
  const [modePref, setMode] = usePref<ImproScaleMode>("impro", "scale", "chord", oneOf<ImproScaleMode>(["chord", "parent", "penta"]));
  const [targets, setTargets] = usePref<ImproTargets>("impro", "targets", "arp", oneOf<ImproTargets>(["arp", "guides"]));
  const [antic, setAntic] = usePref<number>("impro", "antic", 1, (n) => (ANTICIPATIONS as readonly number[]).includes(n));
  const [bars, setBars] = usePref<number>("impro", "bars", 2, (n) => IMPRO_BARS.includes(n));
  const show = settings.labelMode; // Affichage (« Aa ») or Réglages
  const [sheet, setSheet] = useState<"prog" | "settings" | null>(null);
  const [at, setAt] = useState(0);
  const [left, setLeft] = useState(99); // the beats left in the chord heard (this one included)
  const [playing, setPlaying] = useState(false);
  // Pause: stopped on a chord, Play goes on from the start of that chord at once (no count-in); Stop: back to the start.
  const pz = usePause(() => stop(), () => setAt(0)); // shared with the other playback screens
  const paused = pz.paused;
  const [passage, setPassage] = useState(true); // paused: the next chord shown with this one (the way across)
  useKeepAwakeWhile(playing);
  const [loop, setLoop] = useSharedLoop(); // 1.121: shared
  const [sharedGroove, setGroove] = useSharedGroove();
  const [tempoPref, setTempo] = useSharedTempo(); // 1.121: shared
  const tempo = clampTempo(tempoPref, TEMPO_MIN, TEMPO_MAX);
  const [metronome, setMetronome] = useSharedMetronome();
  const [count, setCount] = useState<number | null>(null);
  const [posStep, setPosStep] = useState<number | null>(null);

  const prog = improProgIn(family, progId);
  const chords = useMemo(() => improChords(prog, keyPc), [prog, keyPc]);
  const n = chords.length;
  // Each chord's length in bars of the grid: 1, or ½ in the blues (FS-86). There, no Waltz (a Waltz chosen elsewhere: Jazz).
  const lens = useMemo(() => barsOf(prog), [prog]);
  const grooveOnly = useMemo(() => groovesForBars(lens), [lens]);
  const groove = useMemo(() => {
    const style = grooveForBars(sharedGroove.style, lens);
    return style === sharedGroove.style ? sharedGroove : { ...sharedGroove, style };
  }, [sharedGroove, lens]);
  // The scale choice this progression offers (a modal one: its mode or the pentatonics; the others: by chord or parent).
  const modes = modesFor(prog);
  const mode: ImproScaleMode = modes.includes(modePref) ? modePref : "chord";
  const cur = chords[Math.min(at, n - 1)];
  const nextIdx = (at + 1) % n;
  const next = chords[nextIdx];
  const chordName = (c: ImproChord) => `${nameOf(c.root)}${sym(c.quality)}`;

  // The position: the major key's (as in Les notes guides), the same for every chord — the hand stays put.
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
    // The position with the progression's first chord root on the low E string.
    const f0 = pcOf(chords[0].root - TUNING[5]);
    let best = 0;
    let bestGap = Infinity;
    posSteps.forEach(({ box: b }, i) => {
      [f0, f0 + 12].forEach((f) => {
        if (b.min <= f && f <= b.max && f - b.min < bestGap) {
          best = i;
          bestGap = f - b.min;
        }
      });
    });
    return best;
  }, [posSteps, chords]);
  useEffect(() => setPosStep(null), [keyPc, prog.id]);
  const pIdx = Math.max(0, Math.min(posStep ?? lowEIdx, posSteps.length - 1));
  const step = posSteps[pIdx];
  // Landscape: « Tout le manche » shows the scale and the targets over the whole neck (as in Les gammes).
  const [allNeck, setAllNeck] = usePref<boolean>("impro", "allNeck", false, (v) => typeof v === "boolean");
  const whole = allNeck && landscapeNow;
  // Each chord in the position of its own scale nearest to the key's (1.133); the neck's window holds them all.
  const pos = useMemo(
    () => (step ? improFrames(chords, mode, step.box, settings.fretCount) : null),
    [chords, mode, step, settings.fretCount],
  );
  const lo = whole ? 0 : pos ? pos.all.min : 0;
  const hi = whole ? settings.fretCount : pos ? pos.all.max : 4;
  const windowRange = useMemo<BoxWindow | null>(() => (whole ? null : { min: lo, max: hi }), [whole, lo, hi]);

  // The anticipation: the last `antic` beats of the chord, while it plays (not at the very end without loop).
  const beatsPer = bars * 4;
  // The beats of a chord as heard (a waltz: bars of 3) and the anticipation: improTiming.ts (tested).
  const { barBeats, anticBeats: anticChoice } = chordTiming(bars, groove.style, antic);
  const heards = useMemo(() => chordBeats(lens, bars, barBeats), [lens, bars, barBeats]); // each chord's beats as heard
  const curI = Math.min(at, n - 1);
  const anticBeats = anticFor(anticChoice, heards[curI], lens[curI]); // a half-bar chord: announced 1 beat before
  // Paused, the screen stays as it was (the anticipation included); « Passage » shows the next chord with this one.
  const anticipating = isAnticipating({ playing, paused, counting: count !== null, anticBeats, left, loop, at, n });
  const passageOn = paused && passage && n > 1;
  const shownNext = anticipating || passageOn ? next : null;

  const cells = useMemo(
    () =>
      improCells(cur, shownNext, {
        mode,
        targets,
        lo,
        hi,
        wholeNeck: whole,
        curFrame: whole || !pos ? undefined : pos.frames[Math.min(at, n - 1)],
        nextFrame: whole || !pos || !shownNext ? undefined : pos.frames[nextIdx],
      }),
    [cur, shownNext, mode, targets, lo, hi, whole, pos, at, n, nextIdx],
  );
  const marks = useMemo(() => {
    const m = new Map<string, ChordMark>();
    cells.forEach((c) => {
      const over = c.incoming && shownNext ? shownNext : cur;
      const label = show === "note" ? nameOf(c.pc) : degreeOver(over, c.pc);
      const k = cellKey(c.string, c.fret);
      if (c.role) m.set(k, { kind: "played", degree: c.role, label, next: !!c.nextRole, tonic: c.tonic });
      else if (c.inScale) m.set(k, { kind: "scale", degree: "root", label, next: !!c.nextRole, fade: c.leaving, avoid: c.avoid, tonic: c.tonic });
      else m.set(k, { kind: "incoming", degree: c.nextRole ?? "root", label, next: !!c.nextRole });
    });
    return m;
  }, [cells, cur, shownNext, show, nameOf]);

  // ---------- sound: groove (Rock / Jazz, the guitar on the 3rd and the 7th) or pad (bass + 3rd + 7th) ----------
  const guide = useMemo(() => guideChords(prog, keyPc), [prog, keyPc]);
  const maxFret = Math.min(settings.fretCount, 17);
  const comps = useMemo(() => twoStringVoicings(guide, 7, maxFret), [guide, maxFret]);
  const pad = useRef<PadPlayback | null>(null);
  const poll = useRef<ReturnType<typeof setInterval> | null>(null);
  const token = useRef(0);
  const [preparing, setPreparing] = useState(false);
  const g = useGroove();
  const stop = () => {
    g.stop();
    token.current += 1;
    pad.current?.stop();
    pad.current = null;
    if (poll.current) clearInterval(poll.current);
    poll.current = null;
    setPreparing(false);
    setPlaying(false);
    setCount(null);
    setLeft(99);
  };
  useEffect(
    () => () => {
      token.current += 1;
      pad.current?.stop();
      if (poll.current) clearInterval(poll.current);
    },
    [],
  );
  useEffect(() => {
    stop();
    pz.clear();
  }, [keyPc, prog.id, bars, tempo, groove, metronome]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setAt(0), [prog.id]);

  const startPad = async (from: number, first = true, noCount = false) => {
    const my = ++token.current;
    const beatMs = 60000 / tempo;
    const padBeats = lens.slice(from).map((l) => l * beatsPer); // the pad is in 4/4
    const part = guide.slice(from);
    const voices = comps.slice(from);
    const durationMs = padBeats.reduce((t, b) => t + b, 0) * beatMs;
    setPreparing(true);
    await new Promise((r) => setTimeout(r, 30));
    if (my !== token.current) return;
    const pads = synthPads(
      part.map((ch, i) => ({ bass: 36 + ch.root, notes: voices[i].map((x) => x.midi), ms: padBeats[i] * beatMs })),
      settings.volume * 1.3,
    );
    if (metronome) addMetronome(pads, PAD_RATE, beatMs, settings.volume);
    const { mix, preMs } = first && !noCount ? withCountIn(pads, PAD_RATE, beatMs, settings.countIn, settings.volume) : { mix: pads, preMs: 0 };
    // The count-in heard once, then the passes chained with no gap (playPads' intro).
    const nativeLoop = loop && from === 0;
    const p = await playPads(
      mix,
      nativeLoop,
      () => {
        if (my !== token.current) return;
        if (!loop) return stop();
        startPad(0, false);
      },
      PAD_RATE,
      nativeLoop ? preMs : 0,
    );
    if (my !== token.current) {
      p?.stop();
      return;
    }
    setPreparing(false);
    if (!p) return stop();
    pad.current?.stop();
    pad.current = p;
    if (poll.current) clearInterval(poll.current);
    poll.current = setInterval(() => {
      const raw = nativeLoop && !preMs ? p.positionMs() % durationMs : p.positionMs(); // after an intro, it is counted once
      if (raw < preMs) {
        setCount((Math.floor(raw / beatMs) % 4) + 1);
        return;
      }
      if (preMs) setCount(null);
      // The chord about to be heard: its scale is shown just before the change (SCALE_LEAD_MS).
      const all = lens.map((l) => l * beatsPer);
      const { i, beat: into } = chordAt((raw - preMs) / beatMs, all, from, SCALE_LEAD_MS / beatMs, loop);
      setAt(i);
      setLeft(all[i] - into);
    }, 100);
  };
  const play = () => {
    if (playing) {
      const keep = left; // the screen stays as it was: the anticipation too
      pz.pause(); // the chord stays: Play goes on from it
      setLeft(keep);
      return;
    }
    const resume = pz.resume();
    resumeWebAudio();
    setPlaying(true);
    if (groove.style !== "none") {
      const steps = grooveSteps(n, lens); // an even number of bars for the groove's phrases
      const from = Math.min(at, n - 1);
      g.start(
        steps.map((i) => {
          const c = guide[i];
          return { root: c.root, tones: [pcOf(c.third - c.root), c.quality === "ø" ? 6 : 7, pcOf(c.seventh - c.root)], beats: lens[i] * beatsPer, comp: comps[i].map((x) => x.midi) };
        }),
        from,
        { style: groove.style, guitar: groove.guitar, tempo, loop, volume: settings.volume, metronome, countIn: resume ? 0 : settings.countIn, leadMs: SCALE_LEAD_MS },
        (k, b) => {
          setAt(steps[k]);
          setLeft(beatsLeftFromGroove(k, b, steps, n, heards));
        },
        () => setPlaying(false),
        setCount,
      );
      return;
    }
    startPad(Math.min(at, n - 1), true, resume);
  };
  // A chord picked in the timeline: shown alone (its scale), Play starts from it. The way to the next chord
  // (« Passage ») is only for a real pause.
  const pick = (i: number) => {
    stop();
    setAt(i);
    pz.clear();
  };
  const onNotePress = (midi: number) => {
    resumeWebAudio();
    playNote(midi, settings.volume);
  };

  // ---------- pieces ----------
  const scaleOf = (c: ImproChord) => scaleIn(c, mode);
  // A modal vamp: the mode it is in (« A éolien »); otherwise the key (and its relative minor).
  const keyLabel = prog.modal
    ? `${nameOf(pcOf(keyPc + prog.modal.tonic))} ${tr(prog.modal.name).toLowerCase()}`
    : prog.minor
      ? tr("{k} · en {m}", { k: nameOf(keyPc), m: `${nameOf(pcOf(keyPc + 9))}m` })
      : nameOf(keyPc);
  const keyPill = <Pill testID="pill-key" label={keyLabel} accent onPress={() => setKeyOpen(true)} />;
  const progPill = <Pill testID="pill-impro-prog" label={tr(prog.name)} onPress={() => setSheet("prog")} />;
  const modeLabel = (m: ImproScaleMode) => (m === "penta" ? tr("Penta") : m === "parent" ? tr("Gamme parente") : prog.modal ? tr(prog.modal.name) : tr("Par accord"));
  const settingsLabel = [targets === "arp" ? tr("Arpège") : tr("Notes guides"), tr("{n} mes.", { n: bars })].join(" · ");
  const settingsPill = <Pill testID="pill-impro-settings" label={settingsLabel} onPress={() => setSheet("settings")} />;
  const targetText = (c: ImproChord) => {
    const t = targetsIn(c, targets, mode);
    if (!t.size) return <Text style={styles.small}>{tr("aucune dans la penta")}</Text>;
    return [...t.entries()].map(([pc, role]) => (
      <Text key={pc} style={{ color: colors[ROLE_COLOR[role]] }}>
        {nameOf(pc)} <Text style={styles.small}>({degreeOver(c, pc)})</Text>
        {"  "}
      </Text>
    ));
  };
  const avoid = [...avoidNotes(cur, cur.scale.pcs)];
  // The block under the neck (above it, nothing: the neck gets the room): the scale tabs — switched while it plays —,
  // the chord now with its targets (and the notes to avoid), then what comes next. The legend is in the Théorie page.
  const change = n > 1 ? scaleChange(cur, next, mode) : { gone: [], come: [] };
  const curTargets = targetsIn(cur, targets, mode);
  const nextTargets = [...targetsIn(next, targets, mode).keys()];
  const passages = [...curTargets.keys()].map((from) => {
    let to = from;
    let d = 99;
    nextTargets.forEach((pc) => {
      const dd = Math.min(pcOf(pc - from), pcOf(from - pc));
      if (dd < d) {
        d = dd;
        to = pc;
      }
    });
    return { from, to, d };
  }).filter((x) => x.d < 99);
  const block = (
    <View style={[styles.explain, anticipating && styles.explainOn]} testID="impro-block">
      <View style={styles.tabs} testID="impro-scale">
        {modes.map((m) => (
          <Pressable key={m} testID={`impro-scale-${m}`} onPress={() => setMode(m)} style={[styles.tab, mode === m && styles.tabOn]} accessibilityState={{ selected: mode === m }}>
            <Text style={[styles.tabText, mode === m && styles.tabTextOn]} numberOfLines={1}>
              {modeLabel(m)}
            </Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.explainLine} testID="impro-current">
        <Text style={styles.strong}>{chordName(cur)}</Text> · {nameOf(scaleOf(cur).root)} {tr(scaleOf(cur).name)}
      </Text>
      <Text style={styles.explainLine}>
        <Text style={styles.small}>{tr("Cibles")} : </Text>
        {targetText(cur)}
      </Text>
      {mode === "chord" ? (
        // Always there in « Par accord » (« aucune » when none): the block does not jump from chord to chord.
        <Text style={styles.explainLine}>
          <Text style={styles.small}>{tr("À éviter")} : </Text>
          {avoid.length ? <Text style={styles.avoid}>{avoid.map((pc) => `${nameOf(pc)} (${degreeOver(cur, pc)})`).join("  ")}</Text> : <Text style={styles.small}>{tr("aucune")}</Text>}
        </Text>
      ) : null}
      {paused && n > 1 ? (
        <Pressable testID="impro-passage" onPress={() => setPassage(!passage)} style={[styles.passageBtn, passage && styles.passageBtnOn]} accessibilityState={{ selected: passage }}>
          <Text style={[styles.tabText, passage && styles.tabTextOn]}>{tr("Passage vers {c}", { c: chordName(next) })}</Text>
        </Pressable>
      ) : null}
      {passageOn ? (
        // Each target of this chord and the nearest target of the next: the way across, a half step or a step.
        <Text style={styles.explainLine} testID="impro-passage-lines">
          <Text style={styles.small}>{tr("Passages")} : </Text>
          {passages.map(({ from, to, d }) => (
            <Text key={from}>
              <Text style={{ color: colors[ROLE_COLOR[curTargets.get(from)!]] }}>{nameOf(from)}</Text>
              {d === 0 ? " = " : " → "}
              <Text style={{ color: colors.nextText }}>{nameOf(to)}</Text>
              <Text style={styles.small}> ({d === 0 ? tr("reste") : d === 1 ? tr("½ ton") : d === 2 ? tr("1 ton") : tr("{n} demi-tons", { n: d })})</Text>
              {"   "}
            </Text>
          ))}
        </Text>
      ) : null}
      {n > 1 ? (
        <>
          <View style={styles.sep} />
          <Text style={styles.explainLine} testID="impro-next">
            <Text style={[styles.tag, anticipating && { color: colors.nextText }]}>{tr("Ensuite")} : </Text>
            <Text style={styles.strong}>{chordName(next)}</Text> · {nameOf(scaleOf(next).root)} {tr(scaleOf(next).name)}
          </Text>
          <Text style={styles.explainLine}>
            <Text style={styles.small}>{tr("Cibles")} : </Text>
            {targetText(next)}
          </Text>
          <Text style={styles.explainLine}>
            {change.gone.length || change.come.length
              ? tr("La gamme change : {a} → {b}", { a: change.gone.map(nameOf).join(", "), b: change.come.map(nameOf).join(", ") })
              : tr("Mêmes notes : seules les cibles changent.")}
          </Text>
        </>
      ) : null}
    </View>
  );
  const landRowH = useLandRowH(); // landscape: the neck takes the height left (1.116.4)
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
          all={landscapeNow ? { on: allNeck, onToggle: () => setAllNeck(!allNeck) } : undefined}
          label={step.two ? `Pos. ${step.p + 1} · ${step.v + 1}/2` : `Pos. ${step.p + 1}`}
          onPrev={() => setPosStep(Math.max(0, pIdx - 1))}
          onNext={() => setPosStep(Math.min(posSteps.length - 1, pIdx + 1))}
          hasPrev={pIdx > 0}
          hasNext={pIdx < posSteps.length - 1}
          testID="impro-position-arrows"
        />
      ) : null}
    </View>
  );
  const chip = (c: ImproChord, i: number, w: number | undefined, compact: boolean) => {
    const on = i === at;
    const soon = anticipating && i === nextIdx;
    return (
      <Pressable
        key={i}
        testID={`impro-step-${i}`}
        onPress={() => pick(i)}
        style={({ pressed }) => [compact ? styles.stepRow : styles.step, w !== undefined ? { width: w } : { flex: 1 }, on && styles.stepOn, soon && styles.stepSoon, pressed && styles.pressed]}
      >
        <Text style={styles.stepChord} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
          {chordName(c)}
        </Text>
        <Text style={styles.stepNotes} numberOfLines={1}>
          {tr(scaleOf(c).name)}
        </Text>
        {compact ? null : (
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: progressWidth(i, at, on, left, heards[i]) as `${number}%` }]} />
          </View>
        )}
      </Pressable>
    );
  };
  const timeline = (avail: number, column: boolean) => {
    if (grooveOnly) {
      // A grid whose chords change mid-bar (the blues, FS-86): bars of the same width, 4 a line (2 in the side column);
      // a half-bar chord takes half a bar.
      const per = column ? 2 : 4;
      const w = Math.floor((avail - (per - 1) * 4) / per);
      return <View style={styles.timeline}>{chords.map((c, i) => chip(c, i, Math.floor(lens[i] * (w + 4) - 4), column))}</View>;
    }
    const per = column ? (n > 6 ? 3 : 1) : Math.min(n, 6);
    const w = Math.floor((avail - (per - 1) * 4) / per);
    return <View style={styles.timeline}>{chords.map((c, i) => chip(c, i, n > 6 || column ? w : undefined, column))}</View>;
  };
  const sheets = (
    <>
      <KeyWheel visible={keyOpen} rootPc={keyPc} nameOf={nameOf} onClose={() => setKeyOpen(false)} onChange={setKeyPc} />
      <Sheet visible={sheet === "prog"} onClose={() => setSheet(null)} title={tr(famName)} testID="impro-prog-sheet">
        {improFamilyGroups(family).map((grp) => (
          <View key={grp.id}>
            <SectionLabel>{tr(grp.name)}</SectionLabel>
            <ChipRow>
              {grp.items.map((c) => (
                <Chip
                  key={c.id}
                  testID={`impro-prog-${c.id}`}
                  label={tr(c.name)}
                  selected={prog.id === c.id}
                  onPress={() => {
                    setProgId(c.id);
                    setSheet(null);
                  }}
                />
              ))}
            </ChipRow>
          </View>
        ))}
        <Text style={styles.hint}>{chords.map(chordName).join(" – ")}</Text>
      </Sheet>
      <Sheet visible={sheet === "settings"} onClose={() => setSheet(null)} title={tr("Réglages de l’exercice")} testID="impro-settings">
        <SectionLabel>{tr("Notes cibles")}</SectionLabel>
        <ChipRow testID="impro-targets">
          <Chip testID="impro-targets-arp" label={tr("Arpège 1 – 3 – 5 – 7")} selected={targets === "arp"} onPress={() => setTargets("arp")} />
          <Chip testID="impro-targets-guides" label={tr("Notes guides 3 – 7")} selected={targets === "guides"} onPress={() => setTargets("guides")} />
        </ChipRow>
        <SectionLabel>{tr("Anticipation du changement")}</SectionLabel>
        <ChipRow testID="impro-antic">
          {ANTICIPATIONS.map((a) => (
            <Chip key={a} testID={`impro-antic-${a}`} label={a === 0 ? tr("Non") : a === 4 ? tr("1 mesure") : tr("{n} temps", { n: a })} selected={antic === a} onPress={() => setAntic(a)} />
          ))}
        </ChipRow>
        <SectionLabel>{tr("Mesures par accord")}</SectionLabel>
        <ChipRow testID="impro-bars">
          {IMPRO_BARS.map((b) => (
            <Chip key={b} testID={`impro-bars-${b}`} label={String(b)} selected={bars === b} onPress={() => setBars(b)} />
          ))}
        </ChipRow>
      </Sheet>
    </>
  );
  return (
    <ExerciseFrame
      testID="impro"
      theoryId="impro"
      title={tr(famName)}
      landTitle={tr("Improviser")}
      onBack={onBack}
      backLabel={tr("Improviser")}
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
        grooveOnly,
        noneName: "Nappe",
        playing,
        onPlay: play,
        pause: { paused, onStop: pz.stopAll },
        testID: "impro",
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
          <View style={styles.bleed}>{fretboard(1, 30)}</View>
          {block}
        </>
      )}
      landscape={(leftW, sideW) => ({
        left: (
          <>
            {fretboard(fitScale(leftW, whole ? Math.min(15, settings.fretCount) : 12), landRowH) /* whole neck: 16 frets in view (0–15), the rest by sliding the neck (1.124) */}
          </>
        ),
        side: (
          <>
            {timeline(sideW, true)}
            {block}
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
  stepSoon: { borderColor: c.next, borderWidth: 2, borderStyle: "dashed" },
  stepChord: { flexShrink: 1, fontFamily: fonts.text, fontSize: 12, fontWeight: "700", color: c.onSurface },
  stepNotes: { flexShrink: 1, fontFamily: fonts.text, fontSize: 10, fontWeight: "600", color: c.onSurfaceTertiary },
  progressTrack: { width: "70%", height: 3, borderRadius: 2, backgroundColor: c.surfaceTertiary, overflow: "hidden" },
  progressFill: { height: 3, backgroundColor: c.brandPrimary },
  tabs: { flexDirection: "row", gap: 4, padding: 3, borderRadius: radius.md, backgroundColor: c.surfaceTertiary, marginBottom: 2 },
  tab: { flex: 1, paddingVertical: 6, paddingHorizontal: 8, borderRadius: radius.sm, alignItems: "center" },
  tabOn: { backgroundColor: c.tabOn },
  tabText: { fontFamily: fonts.text, fontSize: 13, fontWeight: "700", color: c.onSurfaceSecondary },
  tabTextOn: { color: c.onTabOn },
  passageBtn: { alignSelf: "flex-start", paddingVertical: 5, paddingHorizontal: 10, borderRadius: radius.pill, borderWidth: 1, borderColor: c.border },
  passageBtnOn: { backgroundColor: c.tabOn, borderColor: c.tabOn },
  sep: { height: 1, backgroundColor: c.border, marginVertical: 2 },
  small: { fontSize: 11, fontWeight: "500", color: c.onSurfaceTertiary },
  strong: { fontWeight: "700", color: c.onSurface },
  explain: { gap: 4, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary },
  explainOn: { borderColor: c.next },
  explainLine: { fontFamily: fonts.text, fontSize: 13, lineHeight: 19, color: c.onSurfaceSecondary },
  tag: { fontWeight: "700", color: c.onSurfaceTertiary },
  hint: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary, lineHeight: 17, paddingHorizontal: spacing.lg },
  avoid: { color: c.avoidText },
  pressed: { opacity: 0.85 },
}));
