import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SCALE_LEAD_MS, anticFor, anticipating as isAnticipating, beatsLeftFromGroove, chordAt, chordBeats, chordTiming, grooveSteps } from "@/src/music/improTiming";
import { barsOf, grooveForBars, groovesForBars, homeKey, improFamilyGroups, improProgById, improProgIn, improProgKey, isOneMode, oneModeGroups } from "@/src/music/improProgs";
import { STRING_SETS, stringView, type StringCount } from "@/src/music/strings";
import { useStringsLabel } from "@/src/components/useStringsLabel";
import { FAMILIES, progressionKeyLabel, type Family, type Progression } from "@/src/music/progressions";
import { usePause } from "@/src/components/usePause";
import { TEMPO_MAX, TEMPO_MIN } from "@/src/components/PlayTempo";
import { clampTempo, useSharedGroove, useSharedLoop, useSharedMetronome, useSharedTempo } from "@/src/playPrefs";
import { landEdges, useLandRowH } from "@/src/components/landEdges";
import { Animated, Easing, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowsIn, ArrowsOut, CaretDown, CaretLeft } from "phosphor-react-native";
import { StudioBackground } from "@/src/components/StudioBackground";
import { usesNativeTabs } from "@/src/navigation";
import { heardPosition } from "@/src/audio/loop";
import { barAt, barState, evenBars, gridBars, gridRows, portraitRowH, repeatBars, stripWindow } from "@/src/music/improGrid";
import type { ScrollViewRef } from "@/src/types/refs";

import { useKeepAwakeWhile } from "@/src/keepAwake";
import { Chip, ChipRow, SectionLabel } from "@/src/components/Chip";
import { Fretboard, fitScale, type ChordMark } from "@/src/components/Fretboard";
import { KeyWheel } from "@/src/components/KeyWheel";
import { NeckArrows } from "@/src/components/NeckArrows";
import { Pill } from "@/src/components/Pill";
import { Sheet } from "@/src/components/Sheet";
import { PlayBar, SheetButton } from "@/src/components/ExerciseFrame";
import { playNote } from "@/src/audio/sampler";
import { RATE as PAD_RATE, preparePads, synthPads, type PadPlayback } from "@/src/audio/pad";
import { bossaStrokes, phraseStrokes } from "@/src/audio/phrasing";
import { COMPINGS, compVoicings, compingHits, compingOf, type CompingId } from "@/src/audio/comping";
import { useGroove } from "@/src/audio/groove";
import { handOver, type BarGrid } from "@/src/audio/handover";
import { IDEA_H, IdeaButton, IdeaCard } from "@/src/components/IdeaCard";
import { ideaById, ideasFor, nextIdea, type IdeaContext } from "@/src/music/ideas";
import { RotateHint } from "@/src/components/RotateHint";
import { addMetronome, withCountIn } from "@/src/audio/backing";
import { grooveLabel, type GrooveValue } from "@/src/components/GroovePicker";
import { isSong, okTweaks, songSettings, tweakSong, SONG_DEFAULTS, type SongTweaks } from "@/src/music/songs";
import { resumeWebAudio } from "@/src/audio/webAudio";
import { guideChords, twoStringVoicings } from "@/src/music/guides";
import {
  ANTICIPATIONS,
  IMPRO_BARS,
  labelOver,
  thirdIsSharp,
  improCells,
  improFrames,
  improChords,
  modesFor,
  scaleIn,
  type ImproChord,
  type ImproScaleMode,
  type ImproTargets,
} from "@/src/music/impro";
import { boxVariant, cellKey, hasFullSecond, noteName, pcOf, scaleBoxes, SCALES, TUNING, type BoxWindow, type DegreeKey } from "@/src/music/theory";
import { useSettings, useKeyNames, useChordSym } from "@/src/settings";
import { stepIdea } from "@/src/path/session";
import { SHARED, usePref, okPc, oneOf } from "@/src/prefs";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { useTheory } from "@/src/help/useTheory";
import { tr } from "@/src/i18n";

const MAJOR = SCALES.find((f) => f.id === "major")!;
const NO_DEGREES = new Map();
const NO_LAYERS = new Set<DegreeKey>();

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

  const [sharedKey, setSharedKey] = usePref<number>(SHARED, "key", 0, okPc);
  const [keyOpen, setKeyOpen] = useState(false);
  const [legacyProg] = usePref("impro", "prog", "251"); // before FS-87: one choice for all
  const [progId, setProgId] = usePref("impro", improProgKey(family), legacyProg);
  const prog = improProgIn(family, progId);
  // FS-96: a song (Grilles) has its own key, tempo and rhythm, and keeps what is changed in it; the others share them.
  const [songTweaks, setSongTweaks] = usePref<Record<string, SongTweaks>>("impro", "songs", {}, (m) => !!m && typeof m === "object" && Object.values(m).every(okTweaks));
  const song = isSong(prog.id) ? songSettings(prog.id, songTweaks[prog.id] ?? {}) : null;
  const tweak = (change: SongTweaks) => setSongTweaks({ ...songTweaks, [prog.id]: tweakSong(prog.id, songTweaks[prog.id] ?? {}, change) });
  const keyPc = song ? song.key : sharedKey;
  const setKeyPc = (k: number) => (song ? tweak({ key: k }) : setSharedKey(k));
  // « Un mode, un accord » (FS-103): the chord held, the 7 modes on the same tonic; the neck and the names follow the
  // major key that has the mode's notes (C dorian: B♭).
  const held = isOneMode(prog.id);
  const [sharedLoop, setLoop] = useSharedLoop(); // 1.121: shared
  const loop = sharedLoop || held; // a held chord goes on until it is stopped
  const loopNow = useRef(loop); // the loop switched on while it plays: known at the end of the pass
  loopNow.current = loop;
  const homePc = homeKey(prog, keyPc);
  const nameOf = useKeyNames(homePc);
  const famName = FAMILIES.find((f) => f.id === family)!.name;
  const win = useWindowDimensions();
  const landscapeNow = win.width > win.height;
  const [modePref, setMode] = usePref<ImproScaleMode>("impro", "scale", "chord", oneOf<ImproScaleMode>(["chord", "parent", "penta", "minor"]));
  const [targets, setTargets] = usePref<ImproTargets>("impro", "targets", "arp", oneOf<ImproTargets>(["arp", "guides"]));
  const [antic, setAntic] = usePref<number>("impro", "antic", 1, (n) => (ANTICIPATIONS as readonly number[]).includes(n));
  const [bars, setBars] = usePref<number>("impro", "bars", 2, (n) => IMPRO_BARS.includes(n));
  const show = settings.labelMode; // Affichage (« Aa ») or Réglages
  const [sheet, setSheet] = useState<"prog" | "settings" | null>(null);
  const [at, setAt] = useState(0);
  const [left, setLeft] = useState(99); // the beats left in the chord heard (this one included)
  const [playing, setPlaying] = useState(false);
  // Pause: stopped on a chord, Play goes on from the start of that chord, after a bar of clicks; Stop: back to the start.
  const pz = usePause(() => stop(), () => setAt(0)); // shared with the other playback screens
  const paused = pz.paused;
  const [passage, setPassage] = useState(true); // paused: the next chord shown with this one (the way across)
  useKeepAwakeWhile(playing);
  const [appGroove, setAppGroove] = useSharedGroove();
  const [tempoPref, setSharedTempo] = useSharedTempo(); // 1.121: shared
  const tempo = clampTempo(song ? song.tempo : tempoPref, TEMPO_MIN, TEMPO_MAX);
  const setTempo = (bpm: number) => (song ? tweak({ tempo: bpm }) : setSharedTempo(bpm));
  // A song: its rhythm (the guitar on or off stays the app's choice).
  const sharedGroove = useMemo(() => (song ? { ...appGroove, style: song.groove } : appGroove), [appGroove, song?.groove]); // eslint-disable-line react-hooks/exhaustive-deps
  const setGroove = (v: GrooveValue) => {
    if (!song) return setAppGroove(v);
    if (v.guitar !== appGroove.guitar) setAppGroove({ ...appGroove, guitar: v.guitar });
    tweak({ groove: v.style });
  };
  const [metronome, setMetronome] = useSharedMetronome();
  const [comping, setComping] = usePref<CompingId>("impro", "comping", "phrase", oneOf<CompingId>(COMPINGS.map((c) => c.id))); // FS-101: the jazz guitar
  const [count, setCount] = useState<number | null>(null);
  const [posStep, setPosStep] = useState<number | null>(null);

  const chords = useMemo(() => improChords(prog, keyPc), [prog, keyPc]);
  const n = chords.length;
  // Each chord's length in bars of the grid: 1, or ½ in the blues (FS-86). There, no Waltz (a Waltz chosen elsewhere: Jazz).
  const lens = useMemo(() => evenBars(barsOf(prog)), [prog]); // FS-106: the 4th bar of a II V I is shown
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
  const majorBoxes = useMemo(() => scaleBoxes(homePc, MAJOR, true), [homePc, settings.fretCount]);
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
  // « Cordes jouées » (FS-103): all of them in a position, or one or two along the whole neck — the arrows then change string.
  // Two choices kept apart: one string over « Un mode, un accord » must not hide the scale of every other progression.
  const heldStrings = usePref<0 | StringCount>("impro", "strings", 0, oneOf<0 | StringCount>([0, 1, 2]));
  const progStrings = usePref<0 | StringCount>("impro", "stringsProg", 0, oneOf<0 | StringCount>([0, 1, 2]));
  const [stringCount, setStringCount] = held ? heldStrings : progStrings;
  const [stringSet, setStringSet] = usePref<number>("impro", "stringSet", 4, (v) => Number.isInteger(v) && v >= 0 && v < 6); // the B string
  const stringSets = stringCount ? STRING_SETS[stringCount] : null;
  const setI = stringSets ? Math.min(stringSet, stringSets.length - 1) : 0;
  const strings = stringSets?.[setI];
  const stringsLabel = useStringsLabel();
  const whole = !!strings || (allNeck && landscapeNow);
  // Each chord in the position of its own scale nearest to the key's (1.133); the neck's window holds them all.
  const pos = useMemo(
    () => (step ? improFrames(chords, mode, step.box, settings.fretCount) : null),
    [chords, mode, step, settings.fretCount],
  );
  const lo = whole ? 0 : pos ? pos.all.min : 0;
  const hi = whole ? settings.fretCount : pos ? pos.all.max : 4;
  const windowRange = useMemo<BoxWindow | null>(
    () => (strings ? stringView(chords[0].root, strings, settings.fretCount) : whole ? null : { min: lo, max: hi }),
    [strings, chords[0].root, settings.fretCount, whole, lo, hi], // eslint-disable-line react-hooks/exhaustive-deps
  );

  // The anticipation: the last `antic` beats of the chord, while it plays (not at the very end without loop).
  // A grid is played as written, a held chord never changes: « Mesures par accord » is for the others.
  const barsEff = family === "grid" ? 1 : held ? 4 : bars;
  const beatsPer = barsEff * 4;
  // The beats of a chord as heard (a waltz: bars of 3) and the anticipation: improTiming.ts (tested).
  const { barBeats, anticBeats: anticChoice } = chordTiming(barsEff, groove.style, antic);
  const heards = useMemo(() => chordBeats(lens, barsEff, barBeats), [lens, barsEff, barBeats]); // each chord's beats as heard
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
        strings,
        curFrame: whole || !pos ? undefined : pos.frames[Math.min(at, n - 1)],
        nextFrame: whole || !pos || !shownNext ? undefined : pos.frames[nextIdx],
      }),
    [cur, shownNext, mode, targets, lo, hi, whole, strings, pos, at, n, nextIdx],
  );
  const thirdName = useCallback((c: ImproChord) => (thirdIsSharp(c) ? noteName(c.third, settings.notation, "sharp") : nameOf(c.third)), [settings.notation, nameOf]);
  const marks = useMemo(() => {
    const m = new Map<string, ChordMark>();
    cells.forEach((c) => {
      const over = c.incoming && shownNext ? shownNext : cur;
      // The mode's note under its own name (♯4, not ♯11) over the mode's tonic chord.
      const ownName = c.colour && !c.role && !c.incoming && cur.root === cur.scale.root;
      const label = show === "note" ? (c.chordThird ? thirdName(cur) : c.incoming && mode === "minor" && c.pc === over.third ? thirdName(over) : nameOf(c.pc)) : ownName ? cur.colour!.label : labelOver(over, c.pc, mode);
      const k = cellKey(c.string, c.fret);
      if (c.role) m.set(k, { kind: "played", degree: c.role, label, next: !!c.nextRole, tonic: c.tonic, colour: c.colour || c.chordThird });
      else if (c.inScale) m.set(k, { kind: "scale", degree: "root", label, next: !!c.nextRole, fade: c.leaving, avoid: c.avoid, tonic: c.tonic, colour: c.colour || c.chordThird });
      else m.set(k, { kind: "incoming", degree: c.nextRole ?? "root", label, next: !!c.nextRole });
    });
    return m;
  }, [cells, cur, shownNext, show, nameOf, thirdName, mode]);

  // ---------- sound: groove (Rock / Jazz, the guitar on the 3rd and the 7th) or pad (bass + 3rd + 7th) ----------
  const maxFret = Math.min(settings.fretCount, 17);
  const voicesOf = (p: Progression) => {
    const guide = guideChords(p, keyPc);
    return { guide, comps: twoStringVoicings(guide, 7, maxFret), jazz: compVoicings(improChords(p, keyPc), maxFret), chords: improChords(p, keyPc) };
  };
  const voices = useMemo(() => voicesOf(prog), [prog, keyPc, maxFret]); // eslint-disable-line react-hooks/exhaustive-deps
  const pad = useRef<PadPlayback | null>(null);
  const bar = useRef<BarGrid>({ preMs: 0, barMs: 1 }); // the bars of the pad heard
  const poll = useRef<ReturnType<typeof setInterval> | null>(null);
  // « Un mode, un accord »: another mode picked while it plays waits for the end of the bar — the rhythm goes on.
  const [pending, setPendingId] = useState<string | null>(null);
  const pendingRef = useRef<string | null>(null);
  const setPending = (id: string | null) => {
    pendingRef.current = id;
    setPendingId(id);
  };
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
    if (pendingRef.current) setProgId(pendingRef.current); // stopped before the change: the mode picked is the one shown
    setPending(null);
  };
  useEffect(
    () => () => {
      token.current += 1;
      pad.current?.stop();
      if (poll.current) clearInterval(poll.current);
    },
    [],
  );
  const tookOver = useRef(false); // the mode has just changed on the bar line: its sound plays already
  useEffect(() => {
    if (tookOver.current) return void (tookOver.current = false);
    stop();
    pz.clear();
  }, [keyPc, prog.id, barsEff, tempo, groove, metronome, comping]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setAt(0), [prog.id]);

  /** `onTakeOver`: it takes over from the pad heard at the end of its bar (called then). */
  const startPad = async (from: number, count: number, { guide, comps, jazz, chords } = voices, onTakeOver?: () => void) => {
    const my = ++token.current;
    const beatMs = 60000 / tempo;
    const old = onTakeOver ? pad.current : null;
    if (!old) setPreparing(true);
    await new Promise((r) => setTimeout(r, 30));
    if (my !== token.current) return;
    // The pads of the chords from `f` to the end.
    const padsFrom = (f: number) => {
      const padBeats = lens.slice(f).map((l) => l * beatsPer); // the pad is in 4/4
      const comp = comps.slice(f);
      const pads = synthPads(
        guide.slice(f).map((ch, i) => ({ bass: 36 + ch.root, notes: comp[i].map((x) => x.midi), ms: padBeats[i] * beatMs })),
        settings.volume * 1.3,
      );
      if (metronome) addMetronome(pads, PAD_RATE, beatMs, settings.volume);
      return pads;
    };
    const { mix: firstMix, preMs } = count ? withCountIn(padsFrom(from), PAD_RATE, beatMs, count, settings.volume) : { mix: padsFrom(from), preMs: 0 };
    // FS-97: the count-in — and a start in the middle of the grid — heard once, then the whole grid loops with no gap.
    const whole = loop && from > 0 ? padsFrom(0) : null;
    let mix = firstMix;
    if (whole) {
      mix = new Float32Array(firstMix.length + whole.length);
      mix.set(firstMix);
      mix.set(whole, firstMix.length);
    }
    const introMs = whole ? (firstMix.length / PAD_RATE) * 1000 : preMs;
    const ready = await preparePads(
      mix,
      loop,
      () => {
        if (my !== token.current) return;
        if (!loop) return loopNow.current ? startNow.current(0, true) : stop();
        startPad(0, 0, { guide, comps, jazz, chords }); // only when the phone could not load the loop's second player
      },
      PAD_RATE,
      loop ? introMs : 0,
    );
    const delay = ready && old ? await handOver(old, bar.current, ready.leadMs, () => my === token.current) : 0;
    if (my !== token.current || delay === null) return ready?.cancel();
    const p = ready?.begin(delay);
    setPreparing(false);
    if (!p) return stop();
    if (old) {
      old.stop(delay, 350); // a crossfade
      setCount(null);
    } else pad.current?.stop();
    pad.current = p;
    bar.current = { preMs, barMs: 4 * beatMs };
    onTakeOver?.();
    if (poll.current) clearInterval(poll.current);
    poll.current = setInterval(() => {
      const raw = p.positionMs(); // the intro counted once, then the time in the loop
      if (raw < preMs) {
        setCount((Math.floor(raw / beatMs) % 4) + 1);
        return;
      }
      if (preMs) setCount(null);
      // The chord about to be heard: its scale is shown just before the change (SCALE_LEAD_MS).
      const all = lens.map((l) => l * beatsPer);
      const h = heardPosition(raw, { preMs, introMs, beatMs, partFrom: from });
      const { i, beat: into } = chordAt(h.beat, all, h.from, SCALE_LEAD_MS / beatMs, loop);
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
    start(Math.min(at, n - 1), pz.resume(), undefined, Math.max(1, settings.countIn)); // always a bar of clicks at least, after a pause too
  };
  /**
   * The sound from chord `from`; `resume`: at once, without the count-in. `to`: another mode (one chord too) that takes
   * over at the end of the bar heard; the screen follows then.
   */
  const start = (from: number, resume: boolean, to?: Progression, count = 0) => {
    const { guide, comps, jazz, chords } = to ? voicesOf(to) : voices;
    const onTakeOver = to
      ? () => {
          tookOver.current = to.id !== prog.id;
          setPending(null);
          setProgId(to.id);
        }
      : undefined;
    resumeWebAudio();
    setPlaying(true);
    if (groove.style !== "none") {
      const steps = grooveSteps(n, lens); // an even number of bars for the groove's phrases
      const swing = groove.style === "jazz"; // FS-101: the jazz guitar has its own voicings and rhythms
      const beats = steps.map((i) => lens[i] * beatsPer);
      const hits = swing ? compingHits(comping, beats) : null;
      const phrased = !groove.guitar ? null : swing && comping === "phrase" ? phraseStrokes : groove.style === "bossa" ? bossaStrokes : null;
      const strokes = phrased?.(steps.map((i) => chords[i]), beats) ?? null;
      g.start(
        steps.map((i, k) => {
          const c = guide[i];
          return { root: c.root, tones: [pcOf(c.third - c.root), c.quality === "ø" || c.quality === "°7" ? 6 : 7, pcOf(c.seventh - c.root)], beats: lens[i] * beatsPer, comp: swing ? jazz[i] : comps[i].map((x) => x.midi), hits: hits?.[k], strokes: strokes?.[k] };
        }),
        from,
        { style: groove.style, guitar: groove.guitar, tempo, loop, volume: settings.volume, metronome, countIn: count, leadMs: SCALE_LEAD_MS, onTakeOver, guitarLevel: swing ? compingOf(comping).level : undefined },
        (k, b) => {
          setAt(steps[k]);
          setLeft(beatsLeftFromGroove(k, b, steps, n, heards));
        },
        () => (loopNow.current ? startNow.current(0, true) : setPlaying(false)),
        setCount,
      );
      return;
    }
    startPad(from, count, { guide, comps, jazz, chords }, onTakeOver);
  };
  const startNow = useRef(start); // the current one, for the end of a pass started earlier
  startNow.current = start;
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
  const keyLabel = progressionKeyLabel(prog, keyPc, nameOf, tr);
  const keyPill = <Pill testID="pill-key" label={keyLabel} accent onPress={() => setKeyOpen(true)} />;
  const progPill = <Pill testID="pill-impro-prog" label={tr(prog.name)} onPress={() => setSheet("prog")} />;
  const modeLabel = (m: ImproScaleMode) => (m === "penta" ? tr("Penta") : m === "parent" ? tr("Gamme parente") : m === "minor" ? tr("En mineur") : prog.modal ? tr(prog.modal.name) : tr("Par accord"));
  // Its settings (targets, bars…): the round sliders button of the scale exercises, no label — the pills keep their room (FS-87).
  const settingsPill = <SheetButton onPress={() => setSheet("settings")} testID="pill-impro-settings" />;
  // « En mineur »: the minor to think over the chord (« pense Gm »), none over a °7.
  const thoughtOf = (c: ImproChord) => (mode === "minor" && c.minor ? `${nameOf(c.minor.root)}${sym("m")}` : null);
  const scaleName = (c: ImproChord) => (thoughtOf(c) ? tr("pense {c}", { c: thoughtOf(c)! }) : `${nameOf(scaleOf(c).root)} ${tr(scaleOf(c).name)}`);
  const minorTheory = useTheory("minorway");

  // ---------- expert mode (FS-87 → grids): full screen, the neck and the grid, nothing else ----------
  const insets = useSafeAreaInsets();
  const gbars = useMemo(() => gridBars(lens), [lens]);
  const repeats = useMemo(() => repeatBars(gbars, prog.steps, prog.sections), [gbars, prog]); // « % »
  const nBars = gbars.length;
  const curBar = barAt(gbars, curI, Math.max(0, heards[curI] - left), barsEff * barBeats);
  const [gridFull, setGridFull] = useState(false);
  // FS-100: its button, and nothing else, leaves the grid and the play bar alone on the screen (portrait).
  const focus = gridFull && !landscapeNow && !held;
  // « Une idée » (FS-103): a playing instruction, kept until another one is asked for or it is closed.
  const ideaCtx: IdeaContext = { strings: stringCount, modal: !!prog.modal && mode === "chord" };
  const [ideas, setIdeas] = useState<string[]>(() => [stepIdea()].filter((x) => x !== undefined)); // the one a step of Mon parcours asks for
  const [ideaOn, setIdeaOn] = useState(ideas.length > 0);
  const idea = ideaOn ? ideaById(ideas[ideas.length - 1]) : undefined;
  const ideaShown = idea && ideasFor(ideaCtx).includes(idea) ? idea : undefined; // one that no longer fits (strings changed) goes
  const drawIdea = () => {
    setIdeas(nextIdea(ideaCtx, ideas));
    setIdeaOn(true);
  };
  const ideaCard = (compact: boolean) => (ideaShown ? <IdeaCard text={ideaShown.text} compact={compact} onAnother={drawIdea} onClose={() => setIdeaOn(false)} /> : null);
  const landRowH = useLandRowH(STRIP_H + spacing.sm + 16 + (ideaShown ? IDEA_H + spacing.xs : 0)); // the strip of bars under the neck
  const gridRef = useRef<ScrollViewRef>(null);
  const rowH = (focus ? BAR_H_BIG : BAR_H) + 4;
  // Landscape: the strip slides one bar to the left at each change — the eye follows the movement (a picked chord too).
  const slide = useRef(new Animated.Value(0)).current;
  const shownBar = useRef(curBar);
  useEffect(() => {
    if (shownBar.current === curBar) return;
    shownBar.current = curBar;
    slide.setValue(STRIP_W + 4);
    Animated.timing(slide, { toValue: 0, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [curBar, slide]);
  useEffect(() => {
    // The line heard stays in view: one line above it shown.
    gridRef.current?.scrollTo({ y: Math.max(0, (Math.floor(curBar / 4) - 1) * rowH), animated: true });
  }, [curBar, rowH]);

  const fretboard = (scale: number, rh: number) => (
    <View testID="impro-neck">
      <Fretboard
        fretScale={scale}
        rowH={rh}
        degreeMap={NO_DEGREES}
        visibleLayers={NO_LAYERS}
        labelMode="degree"
        showNeutral={false}
        nameOf={nameOf}
        onNotePress={onNotePress}
        windowRange={windowRange}
        marks={marks}
      />
      {stringSets && strings ? (
        <NeckArrows
          label={stringsLabel(strings)}
          onPrev={() => setStringSet(setI - 1)}
          onNext={() => setStringSet(setI + 1)}
          hasPrev={setI > 0}
          hasNext={setI < stringSets.length - 1}
          testID="impro-string-arrows"
        />
      ) : step ? (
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
  /** One bar of the grid: its chord (two in a half-bar change, « % » when it goes on); a chord picked: Play starts there. */
  const barCell = (b: number, big: boolean, width?: number) => {
    const bar = gbars[b];
    const st = barState(b, curBar, nBars, loop);
    const sec = prog.sections?.find(([, at]) => at === b)?.[0];
    return (
      <View
        key={b}
        testID={`impro-bar-${b}`}
        style={[styles.bar, big && styles.barBig, width !== undefined && { width, flex: undefined, flexGrow: 0, flexShrink: 0, flexBasis: width }, st === "cur" && styles.barCur, st === "next" && styles.barNext, st === "next" && anticipating && styles.barNextOn]}
      >
        {width !== undefined && sec ? <Text style={[styles.stripSec, st === "cur" && styles.onCur]}>{sec}</Text> : null}
        {bar.chords.map((ci, k) => {
          const heard = st === "cur" && (bar.chords.length === 1 || ci === curI);
          return (
            <Pressable
              key={ci}
              testID={bar.cont ? undefined : `impro-step-${ci}`}
              onPress={() => pick(ci)}
              style={({ pressed }) => [styles.barChord, k > 0 && (st === "cur" ? styles.barSplitCur : styles.barSplit), pressed && styles.pressed]}
            >
              <Text
                style={[styles.barText, big && bar.chords.length === 1 && styles.barTextBig, st === "cur" && (heard ? styles.onCur : styles.onCurDim), st === "next" && styles.barTextNext, st === "past" && styles.barTextPast]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.6}
              >
                {repeats.has(b) && width === undefined ? "%" : chordName(chords[ci])}
              </Text>
            </Pressable>
          );
        })}
      </View>
    );
  };
  const grid = (big: boolean) => (
    <ScrollView ref={gridRef} testID="impro-grid" style={styles.grid} contentContainerStyle={styles.gridBody} showsVerticalScrollIndicator={false}>
      {gridRows(nBars, 4, prog.sections).map((r, k) => (
        <View key={k} style={styles.gridRow}>
          <Text testID={r.sec ? `impro-sec-${r.sec}` : undefined} style={[styles.sec, big && styles.secBig]}>
            {r.sec ?? ""}
          </Text>
          {r.bars.map((b) => barCell(b, big))}
          {Array.from({ length: 4 - r.bars.length }, (_, i) => (
            <View key={`e${i}`} style={styles.barEmpty} />
          ))}
        </View>
      ))}
    </ScrollView>
  );
  // A held chord has no grid: the 7 modes in its place, one touch away — the tonic stays, the notes change.
  const pickMode = (id: string) => {
    if (id === (pending ?? prog.id)) return;
    if (!playing) return setProgId(id);
    setPending(id);
    start(0, true, improProgById(id));
  };
  const modeChips = (g: ReturnType<typeof oneModeGroups>[number]) =>
    g.items.map((p) => <Chip key={p.id} testID={`impro-mode-${p.id}`} label={tr(p.name)} selected={p.id === prog.id} next={p.id === pending} onPress={() => pickMode(p.id)} />);
  const modePicker = (
    <View testID="impro-modes" style={styles.modes}>
      {oneModeGroups().map((g) => (
        <View key={g.kind}>
          <SectionLabel>{tr(g.kind === "major" ? "Majeurs" : "Mineurs")}</SectionLabel>
          <View style={styles.modeRow}>{modeChips(g)}</View>
        </View>
      ))}
      {ideaShown ? null : (
        <View style={styles.ideaRow}>
          <IdeaButton onPress={drawIdea} />
        </View>
      )}
      <Text style={styles.hint}>{pending ? tr("{m} à la prochaine mesure", { m: tr(improProgById(pending).name) }) : tr("La tonique ne change pas : écoute la note qui bouge.")}</Text>
    </View>
  );
  // The chord heard, big, its scale; what comes next (amber while it is announced).
  const nowLine = (compact: boolean) => (
    <View style={[styles.now, compact && styles.nowCompact]}>
      <Text testID="impro-current" style={styles.nowLine} numberOfLines={1}>
        <Text style={[styles.nowChord, compact && styles.nowChordSmall]}>{chordName(cur)}</Text>
        <Text testID="impro-scale-name" style={[styles.nowScale, thoughtOf(cur) !== null && styles.nowThought]}>{"  "}{scaleName(cur)}</Text>
        {thoughtOf(cur) ? (
          <Text testID="impro-third" style={styles.nowColour}>
            {"  "}
            {compact ? thirdName(cur) : `${tr("3ce")} · ${thirdName(cur)}`}
          </Text>
        ) : null}
        {cur.colour && scaleOf(cur).pcs.includes(cur.colour.pc) ? (
          <Text testID="impro-colour" style={styles.nowColour}>
            {"  "}
            {cur.colour.label} · {nameOf(cur.colour.pc)}
          </Text>
        ) : null}
      </Text>
      {n > 1 ? (
        <Text testID="impro-next" style={[styles.nowNext, anticipating && styles.nowNextOn]} numberOfLines={1}>
          {tr("puis")} <Text style={styles.nowNextChord}>{chordName(next)}</Text>
          {thoughtOf(next) && !compact ? ` (${thoughtOf(next)})` : ""}
        </Text>
      ) : null}
    </View>
  );
  const transport = {
    tempo,
    onTempo: setTempo,
    loop,
    onLoop: held ? undefined : setLoop,
    metronome,
    onMetronome: setMetronome,
    count,
    preparing: !!(preparing || g.preparing),
    sub: preparing || g.preparing ? tr("Préparation…") : groove.style !== "none" ? grooveLabel(groove) : tr("Basse + 3ce et 7e"),
    groove,
    onGroove: setGroove,
    comping: { value: comping, onChange: setComping },
    grooveOnly,
    noneName: "Nappe",
    minCount: 1,
    playing,
    onPlay: play,
    pause: { paused, onStop: pz.stopAll },
    testID: "impro",
  };
  const header = (land: boolean) => (
    <View style={[styles.header, { paddingTop: insets.top + (land ? spacing.xs : spacing.sm) }]}>
      <Pressable testID="impro-back" onPress={onBack} style={({ pressed }) => [styles.back, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={tr("Improviser")} hitSlop={6}>
        <CaretLeft size={18} color={colors.onSurface} weight="bold" />
      </Pressable>
      {land ? nowLine(true) : null}
      {land ? progPill : <Pressable testID="pill-impro-prog" onPress={() => setSheet("prog")} style={({ pressed }) => [styles.titleBtn, pressed && styles.pressed]} accessibilityRole="button">
        <Text style={styles.title} numberOfLines={1}>
          {tr(prog.name)}
        </Text>
        <CaretDown size={14} color={colors.onSurfaceTertiary} weight="bold" />
      </Pressable>}
      {keyPill}
      {land ? <IdeaButton round on={!!ideaShown} onPress={ideaShown ? () => setIdeaOn(false) : drawIdea} /> : null}
      {settingsPill}
      {land ? <PlayBar landscape {...transport} /> : null}
    </View>
  );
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
                    if (held && isOneMode(c.id)) pickMode(c.id);
                    else setProgId(c.id);
                    setSheet(null);
                  }}
                />
              ))}
            </ChipRow>
          </View>
        ))}
      </Sheet>
      <Sheet visible={sheet === "settings"} onClose={() => setSheet(null)} title={tr("Réglages")} testID="impro-settings">
        {/* The scale shown (it was a row of tabs under the neck): switched while it plays. */}
        <SectionLabel>{tr("Gamme")}</SectionLabel>
        <ChipRow testID="impro-scale">
          {modes.map((m) => (
            <Chip key={m} testID={`impro-scale-${m}`} label={modeLabel(m)} selected={mode === m} onPress={() => setMode(m)} />
          ))}
        </ChipRow>
        {mode === "minor" ? (
          <>
            <Text testID="impro-minor-help" style={styles.songLine}>
              {tr("Une seule couleur mineure pour plusieurs accords. En couleur : 1, ♭3 et 5 du mineur à penser. En violet : la tierce de l’accord, où atterrir.")}
            </Text>
            <ChipRow>
              <Chip
                testID="impro-minor-theory"
                label={tr("Comprendre « En mineur »")}
                selected={false}
                onPress={() => minorTheory.onTitle?.()}
              />
            </ChipRow>
            {/* Inside the sheet: iOS does not open a window while another one is closing. */}
            {minorTheory.page}
          </>
        ) : null}
        <SectionLabel>{tr("Cordes jouées")}</SectionLabel>
        <ChipRow testID="impro-strings">
          <Chip testID="impro-strings-0" label={tr("Toutes")} selected={stringCount === 0} onPress={() => setStringCount(0)} />
          <Chip testID="impro-strings-2" label={tr("2 cordes")} selected={stringCount === 2} onPress={() => setStringCount(2)} />
          <Chip testID="impro-strings-1" label={tr("1 corde")} selected={stringCount === 1} onPress={() => setStringCount(1)} />
        </ChipRow>
        {mode === "minor" ? null : (
          <>
            <SectionLabel>{tr("Notes cibles")}</SectionLabel>
            <ChipRow testID="impro-targets">
              <Chip testID="impro-targets-arp" label={tr("Arpège 1 – 3 – 5 – 7")} selected={targets === "arp"} onPress={() => setTargets("arp")} />
              <Chip testID="impro-targets-guides" label={tr("Notes guides 3 – 7")} selected={targets === "guides"} onPress={() => setTargets("guides")} />
            </ChipRow>
          </>
        )}
        {held ? null : (
          <>
            <SectionLabel>{tr("Anticipation du changement")}</SectionLabel>
            <ChipRow testID="impro-antic">
              {ANTICIPATIONS.map((a) => (
                <Chip key={a} testID={`impro-antic-${a}`} label={a === 0 ? tr("Non") : a === 4 ? tr("1 mesure") : tr("{n} temps", { n: a })} selected={antic === a} onPress={() => setAntic(a)} />
              ))}
            </ChipRow>
          </>
        )}
        {song ? (
          // FS-96: the song's own settings — what was changed in it is kept; this button brings back the record's ones.
          <>
            <SectionLabel>{tr("Ce morceau")}</SectionLabel>
            <Text style={styles.songLine} testID="impro-song-defaults">
              {tr("D’origine : {k} · ♩ {t} · {g}", { k: progressionKeyLabel(prog, SONG_DEFAULTS[prog.id].key, nameOf, tr), t: SONG_DEFAULTS[prog.id].tempo, g: grooveLabel({ style: SONG_DEFAULTS[prog.id].groove, guitar: true }) })}
            </Text>
            <ChipRow>
              <Chip
                testID="impro-song-reset"
                label={song.custom ? tr("Revenir aux réglages du morceau") : tr("Réglages du morceau")}
                selected={!song.custom}
                onPress={() => setSongTweaks({ ...songTweaks, [prog.id]: {} })}
              />
            </ChipRow>
          </>
        ) : null}
        {family === "grid" || held ? null : (
          // A grid is played as written: one bar is one bar.
          <>
            <SectionLabel>{tr("Mesures par accord")}</SectionLabel>
            <ChipRow testID="impro-bars">
              {IMPRO_BARS.map((b) => (
                <Chip key={b} testID={`impro-bars-${b}`} label={String(b)} selected={bars === b} onPress={() => setBars(b)} />
              ))}
            </ChipRow>
          </>
        )}
      </Sheet>
    </>
  );

  if (landscapeNow) {
    const { availW, bodyMargin } = landEdges(win.width, insets);
    const per = Math.max(4, Math.floor((availW - STRIP_CUR_W + STRIP_W) / (STRIP_W + 4)));
    return (
      <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID="impro-screen">
        <StudioBackground />
        {header(true)}
        <View style={[styles.landBody, { paddingBottom: insets.bottom + spacing.xs, ...bodyMargin }]}>
          {fretboard(fitScale(availW, whole ? Math.min(15, settings.fretCount) : 12), landRowH)}
          {held ? (
            <ChipRow testID="impro-modes">{oneModeGroups().flatMap(modeChips)}</ChipRow>
          ) : (
            <View testID="impro-strip" style={styles.strip}>
              {/* One bar more on the left, out of view: it is the one that slides away. */}
              <Animated.View style={[styles.stripRow, { marginLeft: -(STRIP_W + 4), transform: [{ translateX: slide }] }]}>
                {(() => {
                  const win2 = stripWindow(nBars, curBar, 2, per, loop);
                  // The hidden one: the bar before the strip (an empty cell at the very start, or when the strip holds the whole grid).
                  const prev = nBars > per ? (loop ? (win2[0] - 1 + nBars) % nBars : win2[0] - 1) : -1;
                  return [
                    prev >= 0 ? barCell(prev, false, STRIP_W) : <View key="pad" style={{ width: STRIP_W }} />,
                    ...win2.map((b) => barCell(b, false, b === curBar ? STRIP_CUR_W : STRIP_W)),
                  ];
                })()}
              </Animated.View>
            </View>
          )}
          {ideaCard(true)}
        </View>
        {sheets}
      </View>
    );
  }
  return (
    <View style={styles.screen} testID="impro-screen">
      <StudioBackground />
      {focus ? <View style={{ height: insets.top + spacing.sm }} /> : header(false)}
      {focus ? null : nowLine(false)}
      {focus ? null : fretboard(1, portraitRowH(win.height, insets.top + insets.bottom, Math.ceil(nBars / 4)))}
      {strings ? <RotateHint /> : null}
      {held ? (
        <ScrollView style={styles.grid} showsVerticalScrollIndicator={false}>
          {modePicker}
        </ScrollView>
      ) : (
        <>
          <View style={styles.gridHead}>
            <Text style={[styles.gridTitle, focus && styles.gridTitleFocus]} numberOfLines={1}>{focus ? `${tr(prog.name)} · ${keyLabel}` : tr("Grille · {n} mesures", { n: nBars })}</Text>
            {ideaShown || focus ? null : <IdeaButton onPress={drawIdea} />}
            <Pressable
              testID="impro-grid-full"
              onPress={() => setGridFull(!gridFull)}
              style={({ pressed }) => [styles.fullBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={focus ? tr("Revenir au manche") : tr("Grille en plein écran")}
              hitSlop={6}
            >
              {focus ? <ArrowsIn size={16} color={colors.onSurface} weight="bold" /> : <ArrowsOut size={16} color={colors.onSurface} weight="bold" />}
            </Pressable>
          </View>
          {grid(focus)}
        </>
      )}
      {ideaCard(false)}
      <View style={{ paddingBottom: usesNativeTabs ? 0 : insets.bottom }}>
        <PlayBar landscape={false} {...transport} />
      </View>
      {sheets}
    </View>
  );
}

const BAR_H = 40;
const BAR_H_BIG = 68;
const STRIP_H = 46;
const STRIP_W = 66;
const STRIP_CUR_W = 96;

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.surface },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.md, paddingBottom: spacing.xs },
  back: { width: 36, height: 36, borderRadius: radius.sm, backgroundColor: c.surfaceSecondary, alignItems: "center", justifyContent: "center" },
  titleBtn: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 4 },
  title: { flexShrink: 1, fontFamily: fonts.display, fontSize: 16, fontWeight: "700", color: c.onSurface },
  now: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xs, flexDirection: "row", alignItems: "baseline", gap: spacing.sm },
  nowCompact: { flex: 1, minWidth: 0, paddingHorizontal: 0, paddingBottom: 0 },
  nowLine: { flex: 1, minWidth: 0 },
  nowChord: { fontFamily: fonts.display, fontSize: 28, fontWeight: "700", color: c.brandText },
  nowChordSmall: { fontSize: 22 },
  nowScale: { fontFamily: fonts.text, fontSize: 13, fontWeight: "500", color: c.onSurfaceSecondary },
  nowThought: { fontWeight: "700", color: c.onSurface },
  nowColour: { fontFamily: fonts.text, fontSize: 13, fontWeight: "700", color: c.violet },
  nowNext: { fontFamily: fonts.text, fontSize: 13, color: c.onSurfaceTertiary },
  nowNextOn: { color: c.nextText },
  nowNextChord: { fontWeight: "700" },
  gridHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: 4 },
  gridTitle: { flex: 1, fontFamily: fonts.text, fontSize: 11, fontWeight: "700", letterSpacing: 0.8, textTransform: "uppercase", color: c.onSurfaceTertiary },
  gridTitleFocus: { fontSize: 14, letterSpacing: 0, textTransform: "none", color: c.onSurfaceSecondary },
  fullBtn: { width: 32, height: 32, borderRadius: radius.sm, backgroundColor: c.surfaceSecondary, alignItems: "center", justifyContent: "center" },
  grid: { flex: 1 },
  gridBody: { paddingHorizontal: spacing.sm, paddingBottom: spacing.sm, gap: 4 },
  gridRow: { flexDirection: "row", gap: 4, alignItems: "stretch" },
  sec: { width: 16, paddingTop: 10, fontFamily: fonts.text, fontSize: 11, fontWeight: "800", color: c.brandText },
  secBig: { width: 18, paddingTop: 22, fontSize: 13 },
  bar: { flex: 1, minWidth: 0, height: BAR_H, borderRadius: radius.sm, backgroundColor: c.surfaceSecondary, flexDirection: "row", alignItems: "center", paddingHorizontal: 2 },
  barBig: { height: BAR_H_BIG },
  barEmpty: { flex: 1 },
  barCur: { backgroundColor: c.brandPrimary },
  barNext: { borderWidth: 1.5, borderStyle: "dashed", borderColor: c.border },
  barNextOn: { borderColor: c.next, borderWidth: 2 },
  barChord: { flex: 1, minWidth: 0, alignSelf: "stretch", alignItems: "center", justifyContent: "center", paddingHorizontal: 2 },
  barSplit: { borderLeftWidth: 1, borderLeftColor: c.border },
  barSplitCur: { borderLeftWidth: 1, borderLeftColor: c.onBrandPrimary },
  barText: { fontFamily: fonts.text, fontSize: 15, fontWeight: "700", color: c.onSurface },
  barTextBig: { fontSize: 20 },
  barTextNext: { color: c.nextText },
  barTextPast: { color: c.onSurfaceTertiary },
  onCur: { color: c.onBrandPrimary },
  onCurDim: { color: c.onBrandPrimary, opacity: 0.55 },
  landBody: { flex: 1, paddingHorizontal: spacing.lg, gap: spacing.xs, justifyContent: "space-between" },
  strip: { height: STRIP_H, overflow: "hidden" },
  stripRow: { flexDirection: "row", gap: 4, height: STRIP_H },
  stripSec: { position: "absolute", top: 1, left: 4, fontFamily: fonts.text, fontSize: 9, fontWeight: "800", color: c.brandText },
  modes: { gap: spacing.sm, paddingTop: spacing.sm, paddingBottom: spacing.md },
  modeRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, paddingHorizontal: spacing.lg },
  ideaRow: { flexDirection: "row", paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  hint: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary, lineHeight: 17, paddingHorizontal: spacing.lg },
  songLine: { fontFamily: fonts.text, fontSize: 13, color: c.onSurfaceSecondary, paddingHorizontal: spacing.lg, paddingBottom: spacing.xs },
  pressed: { opacity: 0.85 },
}));
