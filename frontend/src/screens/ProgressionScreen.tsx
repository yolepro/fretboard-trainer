import React, { useEffect, useMemo, useRef, useState } from "react";
import { usePause } from "@/src/components/usePause";
import { TEMPO_MAX, TEMPO_MIN } from "@/src/components/PlayTempo";
import { clampTempo, useSharedGroove, useSharedLoop, useSharedMetronome, useSharedTempo } from "@/src/playPrefs";
import { useLandRowH } from "@/src/components/landEdges";
import { Pressable, Text, View, useWindowDimensions } from "react-native";

import { useKeepAwakeWhile } from "@/src/keepAwake";
import { ChordScore, fitCount, windowOf } from "@/src/components/ChordScore";
import { Fretboard, fitScale, type ChordMark } from "@/src/components/Fretboard";
import { KeyWheel } from "@/src/components/KeyWheel";
import { Pill } from "@/src/components/Pill";
import { Sheet } from "@/src/components/Sheet";
import { ExerciseFrame, InfoNote } from "@/src/components/ExerciseFrame";
import { initAudio, playChordNotes, playClick, playNote, preloadNotes, stopChordNotes } from "@/src/audio/sampler";
import { startCountIn } from "@/src/audio/countIn";
import { chordOnce } from "@/src/audio/chordPlay";
import { resumeWebAudio, webAudioScheduling } from "@/src/audio/webAudio";
import { tonesOf, useGroove } from "@/src/audio/groove";
import { grooveLabel } from "@/src/components/GroovePicker";
import {
  ALL_PROGRESSIONS,
  progressionById,
  PROGRESSION_GROUPS,
  CHORD_STYLES,
  progressionChords,
  chordNum,
  progressionVoicings,
  type Chord,
  type ChordStyle,
  type ChordVoicing,
} from "@/src/music/progressions";
import type { Played, Voicing } from "@/src/music/chordShapes";
import { TUNING, cellKey, degreeKeyFromNum, pcOf, type BoxWindow, type DegreeKey, type IntervalDef } from "@/src/music/theory";
import { useSettings, useKeyNames, useChordSym } from "@/src/settings";
import { SHARED, usePref, okPc, oneOf } from "@/src/prefs";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { tr } from "@/src/i18n";

const NO_DEGREES = new Map<number, IntervalDef>();
const NO_LAYERS = new Set<DegreeKey>();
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
export function ProgressionScreen({ onBack }: { onBack: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { settings } = useSettings();
  const sym = useChordSym(); // ∆7 / ø or maj7 / m7♭5 (M2)
  const { width, height } = useWindowDimensions();

  const [keyPc, setKeyPc] = usePref<number>(SHARED, "key", 7, okPc); // G
  const nameOf = useKeyNames(keyPc); // the notes spelled in the key (M1)
  const [cadId, setCadId] = usePref("progressions", "cadence", "pop4");
  const [style, setStyle] = usePref<ChordStyle>("progressions", "style", "simple", oneOf<ChordStyle>(["simple", "triads", "four"]));
  const [idx, setIdx] = useState(0);
  // Pause (1.131): stopped on a chord, Play goes on from it at once; Stop: back to the first chord.
  const pz = usePause(() => stop(), () => setIdx(0));
  const [tempoPref, setTempo] = useSharedTempo(); // 1.121: shared
  const tempo = clampTempo(tempoPref, TEMPO_MIN, TEMPO_MAX);
  const [loop, setLoop] = useSharedLoop(); // 1.121: shared
  const [metronome, setMetronome] = useSharedMetronome();
  const [count, setCount] = useState<number | null>(null); // the count-in beat
  const metroRef = useRef(metronome);
  metroRef.current = metronome;
  // The groove (rhythm pattern): Rock for the Pop & rock / minor progressions, Jazz for the jazz ones — changeable.
  const [groove, setGroove] = useSharedGroove();
  const g = useGroove();
  const [playing, setPlaying] = useState(false);
  useKeepAwakeWhile(playing); // FS-52: the screen stays on while it plays
  const [keyOpen, setKeyOpen] = useState(false);
  const [sheet, setSheet] = useState<"cadence" | "style" | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const cad = ALL_PROGRESSIONS.find((c) => c.id === cadId) ?? ALL_PROGRESSIONS[0];
  const position = 0;
  const chords = useMemo(() => progressionChords(cad, keyPc, style), [cad, keyPc, style]);
  // A chord per step; 4-note chords are chosen for the whole progression (the voices move as little as possible).
  const voicings = useMemo(() => progressionVoicings(chords, style, keyPc, position), [chords, style, keyPc]);
  const at = Math.min(idx, chords.length - 1);
  const nameOfChord = (ch: Chord) => `${nameOf(ch.root)}${sym(ch.quality)}`;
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

  const stop = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    stopChordNotes();
    g.stop();
    setPlaying(false);
    setCount(null);
  };
  useEffect(() => {
    stop();
    pz.clear();
  }, [cadId, keyPc, style, settings.chordStyle, groove, tempo, metronome]); // eslint-disable-line react-hooks/exhaustive-deps
  // Choosing another progression picks its groove (Jazz for the jazz ones, Rock for the others) — not when the screen
  // opens: the groove of the last visit, or Jazz (Réglages), stays.
  const cadMounted = useRef(false);
  useEffect(() => {
    if (!cadMounted.current) {
      cadMounted.current = true;
      return;
    }
    const jazz = !!progressionById(cadId).jazz;
    setGroove((v) => (v.style === "rock" || v.style === "jazz" ? { ...v, style: jazz ? "jazz" : "rock" } : v)); // Bossa, Funk (or none): kept
  }, [cadId]);

  /** One bar per chord (4 beats), played as set in Réglages › Accords : façon de jouer. */
  const play = () => {
    if (playing) return pz.pause(); // the chord stays: Play goes on from it
    const resume = pz.resume(); // resumed: no count-in
    resumeWebAudio();
    initAudio();
    const from = Math.min(idx, chords.length - 1);
    if (groove.style !== "none") {
      // The groove: 1 bar per chord, bass and drums (and the guitar), looped.
      setPlaying(true);
      g.start(
        chords.map((ch, i) => ({ root: ch.root, tones: tonesOf(ch.root, ch.pcs), beats: 4, comp: voicings[i].notes.map((n) => TUNING[n.string] + n.fret) })),
        from,
        { style: groove.style, guitar: groove.guitar, tempo, loop, volume: settings.volume, metronome, countIn: resume ? 0 : settings.countIn },
        setIdx,
        () => setPlaying(false),
        setCount,
      );
      return;
    }
    const beat = 60000 / tempo;
    // From chord `start` to the end (a pause goes on from its chord; the loop then starts again from the first one).
    const run = (start: number) => {
      const seq: { midi: number; at: number }[] = [];
      // Each chord once, as set in Réglages › Accords : façon de jouer (arpeggio, strum, or both), at the tempo.
      const starts: number[] = [];
      let total = 0;
      voicings.slice(start).forEach((vo) => {
        const midis = vo.notes.map((n) => TUNING[n.string] + n.fret);
        const one = chordOnce(midis, settings.chordStyle, total, beat);
        starts.push(total);
        seq.push(...one.hits);
        total = one.next;
      });
      const bars = Math.ceil(total / (4 * beat) - 1e-6);
      const passMs = Math.max(total, bars * 4 * beat); // whole bars: the metronome and the loop stay on the beat
      playChordNotes(seq, settings.volume * 0.85);
      // The metronome (E2): every beat, the 1 accented — on the audio clock on the web, as the chord notes.
      const t0 = Date.now() + 30;
      for (let k = 0; k * beat < passMs - 1; k++) {
        if (webAudioScheduling) {
          if (metroRef.current) playClick(k % 4, settings.volume, t0 + k * beat);
        } else timers.current.push(setTimeout(() => metroRef.current && playClick(k % 4, settings.volume), k * beat));
      }
      starts.forEach((t, i) => timers.current.push(setTimeout(() => setIdx(start + i), t)));
      timers.current.push(setTimeout(() => (loopRef.current ? run(0) : pz.stopAll()), metroRef.current ? passMs : total));
    };
    setPlaying(true);
    if (resume) run(from);
    else startCountIn(settings.countIn, tempo, settings.volume, setCount, () => run(from), timers.current);
  };
  const loopRef = useRef(loop);
  loopRef.current = loop;

  const onNotePress = (midi: number) => {
    resumeWebAudio();
    playNote(midi, settings.volume);
  };


  // ---------- pieces ----------
  const pills = (
    <>
      <Pill testID="pill-key" label={keyLabel} accent onPress={() => setKeyOpen(true)} />
      <Pill testID="pill-cadence" label={tr(cad.name)} onPress={() => setSheet("cadence")} />
      <Pill testID="pill-style" label={tr(styleDef.name)} onPress={() => setSheet("style")} />
    </>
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
  const landRowH = useLandRowH(2 * 20 + 2 * spacing.sm); // landscape: the neck takes the height left, over the two lines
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
  const romanLine = (
    <Text style={styles.muted}>
      {cad.roman}
      <InfoNote> · {tr(styleDef.meta)}</InfoNote>
    </Text>
  );
  const sheets = (
    <>
        <KeyWheel visible={keyOpen} rootPc={keyPc} nameOf={nameOf} onClose={() => setKeyOpen(false)} onChange={setKeyPc} />
        <Sheet visible={sheet === "cadence"} onClose={() => setSheet(null)} title={tr("Progression d’accords")} testID="cadence-sheet">
          <View style={styles.sheetBody}>
            {PROGRESSION_GROUPS.map((g) => (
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
                      <Text style={styles.rowChords}>{progressionChords(c, keyPc, style).map(nameOfChord).join(" – ")}</Text>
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
                  <Text style={styles.rowChords}>{progressionChords(cad, keyPc, s.id).map(nameOfChord).join(" – ")}</Text>
                  <Text style={styles.rowMeta}>{tr(s.meta)}</Text>
                </Pressable>
              );
            })}
          </View>
        </Sheet>
    </>
  );

  // Landscape (FS-40): the neck on the left, the chords and the score on its right.
  return (
    <ExerciseFrame
      testID="cadence"
      theoryId="cadences"
      title={tr(cad.name)}
      onBack={onBack}
      backLabel={tr("Explorer")}
      info
      transport={{
        tempo,
        onTempo: setTempo,
        loop,
        onLoop: setLoop,
        metronome,
        onMetronome: setMetronome,
        count,
        preparing: !!(g.preparing),
        sub: g.preparing ? tr("Préparation…") : groove.style !== "none" ? grooveLabel(groove) : tr("Tempo"),
        groove,
        onGroove: setGroove,
        playing,
        pause: { paused: pz.paused, onStop: pz.stopAll },
        onPlay: play,
        testID: "cadence",
      }}
      pills={pills}
      portrait={(contentW) => (
        <>
          {romanLine}
          {chordChips()}
          <View style={styles.bleed}>{fretboard(1, 34)}</View>
          {chordInfo}
          {score(Math.min(contentW, 600))}
        </>
      )}
      landscape={(leftW, sideW) => ({
        left: (
          <>
            {fretboard(fitScale(leftW, 15), landRowH)}
            {chordInfo}
            {romanLine}
          </>
        ),
        side: (
          <>
            {chordChips(sideW)}
            {score(sideW)}
          </>
        ),
      })}
      sheets={sheets}
    />
  );
}

const useStyles = makeStyles((c) => ({
  chipsCol: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
  chordRow: { height: 36, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.sm },
  chordNameRow: { fontSize: 15 },
  muted: { fontFamily: fonts.text, fontSize: 13, color: c.onSurfaceTertiary, lineHeight: 18 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chordChip: { flexGrow: 1, minWidth: 54, height: 54, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary, alignItems: "center", justifyContent: "center" },
  chordChipOn: { borderColor: c.brandPrimary, backgroundColor: c.brandTertiary },
  chordName: { fontFamily: fonts.display, fontSize: 17, fontWeight: "700", color: c.onSurface },
  chordNameOn: { color: c.brandText },
  chordRoman: { fontFamily: fonts.text, fontSize: 11, color: c.onSurfaceTertiary },
  bleed: { marginHorizontal: -spacing.lg },
  sectionTitle: { fontFamily: fonts.text, fontSize: 11, letterSpacing: 1.2, textTransform: "uppercase", fontWeight: "600", color: c.onSurfaceTertiary },
  sheetBody: { paddingHorizontal: spacing.lg, gap: spacing.md },
  row: { padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary, gap: 2 },
  rowOn: { borderColor: c.brandPrimary, backgroundColor: c.brandTertiary },
  rowHead: { flexDirection: "row", justifyContent: "space-between", gap: spacing.sm },
  rowName: { fontFamily: fonts.text, fontSize: 14, fontWeight: "700", color: c.onSurface },
  rowRight: { fontFamily: fonts.display, fontSize: 12, color: c.onSurfaceTertiary },
  rowChords: { fontFamily: fonts.display, fontSize: 13, fontWeight: "600", color: c.brandText },
  rowMeta: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary },
  pressed: { opacity: 0.85 },
}));
