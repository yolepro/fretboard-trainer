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
import { guideChords, guideProgById, twoStringVoicings } from "@/src/music/guides";
import {
  ANTICIPATIONS,
  IMPRO_BARS,
  degreeOver,
  improCells,
  improChords,
  scaleChange,
  avoidNotes,
  modesShareParent,
  targetsOf,
  type ImproChord,
  type ImproScaleMode,
  type ImproTargets,
} from "@/src/music/impro";
import { boxVariant, cellKey, hasFullSecond, pcOf, scaleBoxes, SCALES, TUNING, type BoxWindow, type DegreeKey } from "@/src/music/theory";
import { usesNativeTabs } from "@/src/navigation";
import { useSettings, useKeyNames, useChordSym } from "@/src/settings";
import { SHARED, usePref, okGroove, okPc, okTempo, oneOf } from "@/src/prefs";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { tr } from "@/src/i18n";

const MAJOR = SCALES.find((f) => f.id === "major")!;
const NO_DEGREES = new Map();
const NO_LAYERS = new Set<DegreeKey>();
const AMBER = "#FFB020";
const ROLE_COLOR: Record<string, "degreeRoot" | "degree3rd" | "degree5th" | "degree7th"> = { root: "degreeRoot", third: "degree3rd", fifth: "degree5th", seventh: "degree7th" };

/**
 * S’exercer › Harmonie jazz › Impro sur une cadence (FS-43): the chords of a progression in a loop (groove or pad), the
 * scale in one position on the neck, the targets of the chord heard in colour; a few beats before the change, the next
 * chord's targets ringed in amber, the notes that come in (dashed) and the ones that go (faded).
 */
export function ImproScreen({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { colors } = useTheme();
  const { settings, update } = useSettings();
  const sym = useChordSym();
  const { width, height } = useWindowDimensions();
  const landscape = width > height;

  const [keyPc, setKeyPc] = usePref<number>(SHARED, "key", 0, okPc);
  const nameOf = useKeyNames(keyPc);
  const [keyOpen, setKeyOpen] = useState(false);
  const [progId, setProgId] = usePref("impro", "prog", "251");
  const [mode, setMode] = usePref<ImproScaleMode>("impro", "scale", "chord", oneOf<ImproScaleMode>(["chord", "parent"]));
  const [targets, setTargets] = usePref<ImproTargets>("impro", "targets", "arp", oneOf<ImproTargets>(["arp", "guides"]));
  const [antic, setAntic] = usePref<number>("impro", "antic", 1, (n) => (ANTICIPATIONS as readonly number[]).includes(n));
  const [bars, setBars] = usePref<number>("impro", "bars", 2, (n) => IMPRO_BARS.includes(n));
  const show = settings.labelMode;
  const setShow = (v: "degree" | "note") => update({ labelMode: v });
  const [sheet, setSheet] = useState<"prog" | "settings" | null>(null);
  const [at, setAt] = useState(0);
  const [left, setLeft] = useState(99); // the beats left in the chord heard (this one included)
  const [playing, setPlaying] = useState(false);
  useKeepAwakeWhile(playing);
  const [loop, setLoop] = usePref("impro", "loop", true);
  const [tempo, setTempo] = usePref("impro", "tempo", settings.startTempo, okTempo);
  const [metronome, setMetronome] = usePref("impro", "metronome", settings.startMetronome);
  const [count, setCount] = useState<number | null>(null);
  const [posStep, setPosStep] = useState<number | null>(null);

  const prog = guideProgById(progId);
  const chords = useMemo(() => improChords(prog, keyPc), [prog, keyPc]);
  const n = chords.length;
  const shared = useMemo(() => modesShareParent(chords), [chords]);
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
  useEffect(() => setPosStep(null), [keyPc, progId]);
  const pIdx = Math.max(0, Math.min(posStep ?? lowEIdx, posSteps.length - 1));
  const step = posSteps[pIdx];
  const lo = step ? step.box.min : 0;
  const hi = step ? step.box.max : 4;
  const windowRange = useMemo<BoxWindow>(() => ({ min: lo, max: hi }), [lo, hi]);

  // The anticipation: the last `antic` beats of the chord, while it plays (not at the very end without loop).
  const beatsPer = bars * 4;
  const anticipating = playing && count === null && antic > 0 && left <= antic && (loop || at < n - 1) && n > 1;
  const shownNext = anticipating ? next : null;

  const cells = useMemo(() => improCells(cur, shownNext, { mode, targets, lo, hi }), [cur, shownNext, mode, targets, lo, hi]);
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
  const [groove, setGroove] = usePref<GrooveValue>("impro", "groove", { style: settings.startGroove, guitar: true }, okGroove);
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
  useEffect(stop, [keyPc, progId, bars, tempo, groove, metronome]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setAt(0), [progId]);

  const startPad = async (from: number, first = true) => {
    const my = ++token.current;
    const beatMs = 60000 / tempo;
    const seg = beatsPer * beatMs;
    const part = guide.slice(from);
    const voices = comps.slice(from);
    const durationMs = part.length * seg;
    setPreparing(true);
    await new Promise((r) => setTimeout(r, 30));
    if (my !== token.current) return;
    const pads = synthPads(
      part.map((ch, i) => ({ bass: 36 + ch.root, notes: voices[i].map((x) => x.midi), ms: seg })),
      settings.volume * 1.3,
    );
    if (metronome) addMetronome(pads, PAD_RATE, beatMs, settings.volume);
    const { mix, preMs } = first ? withCountIn(pads, PAD_RATE, beatMs, settings.countIn, settings.volume) : { mix: pads, preMs: 0 };
    const nativeLoop = loop && from === 0 && !preMs;
    const p = await playPads(mix, nativeLoop, () => {
      if (my !== token.current) return;
      if (!loop) return stop();
      startPad(0, false);
    });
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
      const raw = nativeLoop ? p.positionMs() % durationMs : p.positionMs();
      if (raw < preMs) {
        setCount((Math.floor(raw / beatMs) % 4) + 1);
        return;
      }
      if (preMs) setCount(null);
      const t = raw - preMs;
      const i = Math.min(part.length - 1, Math.floor(t / seg));
      setAt(from + i);
      setLeft(beatsPer - Math.floor((t - i * seg) / beatMs));
    }, 100);
  };
  const play = () => {
    if (playing) return stop();
    resumeWebAudio();
    setPlaying(true);
    if (groove.style !== "none") {
      const steps = n % 2 ? [...guide.keys(), n - 1] : [...guide.keys()]; // an even number of chords for the groove's phrases
      const from = Math.min(at, n - 1);
      g.start(
        steps.map((i) => {
          const c = guide[i];
          return { root: c.root, tones: [pcOf(c.third - c.root), c.quality === "ø" ? 6 : 7, pcOf(c.seventh - c.root)], beats: beatsPer, comp: comps[i].map((x) => x.midi) };
        }),
        from,
        { style: groove.style, guitar: groove.guitar, tempo, loop, volume: settings.volume, metronome, countIn: settings.countIn },
        (k, b) => {
          setAt(steps[k]);
          // The doubled last chord (odd progressions) is one chord twice as long: the first copy has its beats and the second's left.
          const firstCopy = steps.length !== n && k === steps.length - 2; // k: the index in `steps` (from included)
          setLeft(b === undefined ? 99 : beatsPer - b + (firstCopy ? beatsPer : 0));
        },
        () => setPlaying(false),
        setCount,
      );
      return;
    }
    startPad(Math.min(at, n - 1));
  };
  const pick = (i: number) => {
    stop();
    setAt(i);
  };
  const onNotePress = (midi: number) => {
    resumeWebAudio();
    playNote(midi, settings.volume);
  };

  // ---------- pieces ----------
  const scaleOf = (c: ImproChord) => (mode === "chord" ? c.scale : c.parent);
  const keyLabel = prog.minor ? tr("{k} · en {m}", { k: nameOf(keyPc), m: `${nameOf(pcOf(keyPc + 9))}m` }) : nameOf(keyPc);
  const keyPill = <Pill testID="pill-key" label={keyLabel} accent onPress={() => setKeyOpen(true)} />;
  const progPill = <Pill testID="pill-impro-prog" label={tr(prog.name)} onPress={() => setSheet("prog")} />;
  const settingsLabel = [mode === "chord" ? tr("Gamme par accord") : tr("Gamme parente"), targets === "arp" ? tr("Arpège") : tr("Notes guides"), tr("{n} mes.", { n: bars })].join(" · ");
  const settingsPill = <Pill testID="pill-impro-settings" label={settingsLabel} onPress={() => setSheet("settings")} />;
  const playBtn = (small: boolean) => (
    <Pressable testID="impro-play" onPress={play} style={({ pressed }) => [styles.playRound, small && styles.playSmall, pressed && styles.pressed]} accessibilityLabel={playing ? tr("Arrêter") : tr("Écouter")}>
      {playing ? <Stop size={small ? 18 : 20} color={colors.onBrandPrimary} weight="fill" /> : <Play size={small ? 18 : 20} color={colors.onBrandPrimary} weight="fill" />}
    </Pressable>
  );
  const targetText = (c: ImproChord) => {
    const t = targetsOf(c, targets);
    return [...t.entries()].map(([pc, role]) => (
      <Text key={pc} style={{ color: colors[ROLE_COLOR[role]] }}>
        {nameOf(pc)} <Text style={styles.small}>({degreeOver(c, pc)})</Text>
        {"  "}
      </Text>
    ));
  };
  const avoid = [...avoidNotes(cur, cur.scale.pcs)];
  const current = (
    <View style={styles.curBox} testID="impro-current">
      <View style={styles.curRow}>
        <Text style={styles.curChord} numberOfLines={1}>
          {chordName(cur)}
        </Text>
        <Text style={styles.curScale} numberOfLines={1}>
          {nameOf(scaleOf(cur).root)} {tr(scaleOf(cur).name)}
        </Text>
      </View>
      <Text style={styles.curTargets}>
        <Text style={styles.small}>{tr("Cibles")} : </Text>
        {targetText(cur)}
      </Text>
      {mode === "chord" && avoid.length ? (
        <Text style={styles.curTargets}>
          <Text style={styles.small}>{tr("À éviter")} : </Text>
          <Text style={styles.avoid}>{avoid.map((pc) => `${nameOf(pc)} (${degreeOver(cur, pc)})`).join("  ")}</Text>
        </Text>
      ) : null}
      <Text style={styles.hintInline}>
        {mode === "chord"
          ? tr("Cerclée de blanc : la note de départ du mode. En rouge : les notes à éviter (un demi-ton au-dessus d’une note de l’accord) — à jouer en passage, pas en appui.")
          : tr("Cerclée de blanc : la tonique de la gamme parente.")}
      </Text>
    </View>
  );
  const change = n > 1 ? scaleChange(cur, next, mode) : { gone: [], come: [] };
  const nextBox =
    n > 1 ? (
      <View style={[styles.explain, anticipating && styles.explainOn]} testID="impro-next">
        <Text style={styles.explainLine}>
          <Text style={[styles.tag, anticipating && { color: AMBER }]}>{tr("Ensuite")} : </Text>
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
        {antic > 0 ? (
          <Text style={styles.hintInline}>
            {tr("{n} temps avant le changement : les cibles suivantes cerclées en orange, les notes qui arrivent en pointillés, celles qui partent estompées.", { n: antic })}
          </Text>
        ) : null}
      </View>
    ) : null;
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
            <View style={[styles.progressFill, { width: i < at ? "100%" : on && left <= beatsPer ? `${((beatsPer - left + 1) / beatsPer) * 100}%` : "0%" }]} />
          </View>
        )}
      </Pressable>
    );
  };
  const timeline = (avail: number, column: boolean) => {
    const per = column ? (n > 6 ? 3 : 1) : Math.min(n, 6);
    const w = Math.floor((avail - (per - 1) * 4) / per);
    return <View style={styles.timeline}>{chords.map((c, i) => chip(c, i, n > 6 || column ? w : undefined, column))}</View>;
  };
  const sheets = (
    <>
      <KeyWheel visible={keyOpen} rootPc={keyPc} nameOf={nameOf} onClose={() => setKeyOpen(false)} onChange={setKeyPc} />
      <Sheet visible={sheet === "prog"} onClose={() => setSheet(null)} title={tr("Progression d’accords")} testID="impro-prog-sheet">
        {CADENCES.map((grp) => (
          <View key={grp.id}>
            <SectionLabel>{tr(grp.name)}</SectionLabel>
            <ChipRow>
              {grp.items.map((c) => (
                <Chip
                  key={c.id}
                  testID={`impro-prog-${c.id}`}
                  label={tr(c.name)}
                  selected={progId === c.id}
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
        <SectionLabel>{tr("Gamme")}</SectionLabel>
        <ChipRow testID="impro-scale">
          <Chip testID="impro-scale-chord" label={tr("Par accord")} selected={mode === "chord"} onPress={() => setMode("chord")} />
          <Chip testID="impro-scale-parent" label={tr("Gamme parente")} selected={mode === "parent"} onPress={() => setMode("parent")} />
        </ChipRow>
        <Text style={styles.hint}>
          {mode === "chord"
            ? tr("Le mode de chaque accord : dorien sur le II, mixolydien sur le V, ionien sur le I… En mineur, le V prend le mixolydien ♭9 ♭13.")
            : tr("Une seule gamme pour toute la progression : {s}.", { s: `${nameOf(cur.parent.root)} ${tr(cur.parent.name)}` })}
        </Text>
        {shared ? (
          <Text style={[styles.hint, styles.hintStrong]} testID="impro-shared">
            {tr("Sur cette progression, les modes partagent les notes de la gamme parente ({s}) : « Par accord » change la note de départ (cerclée) et les notes à éviter, pas les notes affichées.", { s: `${nameOf(cur.parent.root)} ${tr(cur.parent.name)}` })}
          </Text>
        ) : null}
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
        <SectionLabel>{tr("Sur le manche")}</SectionLabel>
        <ChipRow testID="impro-show">
          <Chip testID="impro-show-degree" label={tr("Degrés (3, ♭7…)")} selected={show === "degree"} onPress={() => setShow("degree")} />
          <Chip testID="impro-show-note" label={tr("Noms des notes")} selected={show === "note"} onPress={() => setShow("note")} />
        </ChipRow>
        <Text style={styles.hint}>{tr("Les cibles en couleur, les autres notes de la gamme en gris avec leur nom sur l’accord (9, 11, 13…).")}</Text>
      </Sheet>
    </>
  );
  const back = (
    <Pressable testID="impro-back" onPress={onBack} style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]} accessibilityLabel={tr("S’exercer")} hitSlop={6}>
      <CaretLeft size={20} color={colors.onSurface} weight="bold" />
    </Pressable>
  );
  const transport = (
    <View style={styles.transport}>
      <Pressable testID="impro-loop" onPress={() => setLoop(!loop)} style={[styles.smallBtn, loop && styles.smallBtnOn]} accessibilityLabel={tr("Boucle")}>
        <Repeat size={18} color={loop ? colors.brandPrimary : colors.onSurfaceTertiary} weight="bold" />
      </Pressable>
      <PlayTempo
        testID="impro-tempo"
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
      <GroovePicker value={groove} onChange={setGroove} noneName="Nappe" testID="impro-groove" variant={landscape ? "compact" : "button"} />
    </View>
  );
  const title = tr("Impro sur une cadence");

  if (landscape) {
    const availW = width - insets.left - insets.right - 2 * spacing.lg;
    const sideW = Math.round(Math.max(230, availW * 0.3));
    const leftW = availW - sideW - spacing.md;
    return (
      <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID="impro-screen">
        <StudioBackground />
        <View style={[styles.header, styles.headerLand, { paddingTop: insets.top + spacing.xs, paddingRight: LANDSCAPE_NAV_W + spacing.md }]}>
          {back}
          <Text style={[styles.title, styles.titleLand]} numberOfLines={1}>
            {title}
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
            </View>
          </View>
          <ScrollView style={{ width: sideW }} contentContainerStyle={{ gap: spacing.sm }} showsVerticalScrollIndicator={false}>
            {timeline(sideW, true)}
            {nextBox}
          </ScrollView>
        </View>
        {sheets}
      </View>
    );
  }

  const contentW = width - insets.left - insets.right - 2 * spacing.lg;
  return (
    <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID="impro-screen">
      <StudioBackground />
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        {back}
        <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          {title}
        </Text>
      </View>
      <PillRow testID="impro-pills">
        {keyPill}
        {progPill}
        {settingsPill}
      </PillRow>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {timeline(contentW, false)}
        {current}
        <View style={styles.bleed}>{fretboard(1, 30)}</View>
        {nextBox}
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
  titleLand: { flexGrow: 0, flexShrink: 1, flexBasis: "auto", fontSize: 16 },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.lg, gap: spacing.sm },
  bleed: { marginHorizontal: -spacing.lg },
  body: { flex: 1, flexDirection: "row", gap: spacing.md, paddingHorizontal: spacing.lg, paddingTop: spacing.xs },
  timeline: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
  sidePills: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  step: { minWidth: 0, height: 58, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary, alignItems: "center", justifyContent: "center", gap: 2, paddingHorizontal: 2 },
  stepRow: { height: 34, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 6, gap: 4 },
  stepOn: { borderColor: c.brandPrimary, borderWidth: 2, backgroundColor: "#2A2215" },
  stepSoon: { borderColor: AMBER, borderWidth: 2, borderStyle: "dashed" },
  stepChord: { flexShrink: 1, fontFamily: fonts.text, fontSize: 12, fontWeight: "700", color: c.onSurface },
  stepNotes: { flexShrink: 1, fontFamily: fonts.text, fontSize: 10, fontWeight: "600", color: c.onSurfaceTertiary },
  progressTrack: { width: "70%", height: 3, borderRadius: 2, backgroundColor: c.surfaceTertiary, overflow: "hidden" },
  progressFill: { height: 3, backgroundColor: c.brandPrimary },
  curBox: { gap: 2 },
  curRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: spacing.sm },
  curChord: { flexShrink: 1, fontFamily: fonts.display, fontSize: 24, fontWeight: "700", color: c.onSurface },
  curScale: { flexShrink: 1, fontFamily: fonts.text, fontSize: 13, fontWeight: "700", color: c.onSurfaceSecondary },
  curTargets: { fontFamily: fonts.text, fontSize: 13, fontWeight: "700" },
  small: { fontSize: 11, fontWeight: "500", color: c.onSurfaceTertiary },
  strong: { fontWeight: "700", color: c.onSurface },
  explain: { gap: 4, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary },
  explainOn: { borderColor: AMBER },
  explainLine: { fontFamily: fonts.text, fontSize: 13, lineHeight: 19, color: c.onSurfaceSecondary },
  tag: { fontWeight: "700", color: c.onSurfaceTertiary },
  hint: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary, lineHeight: 17, paddingHorizontal: spacing.lg },
  hintStrong: { color: c.onSurfaceSecondary },
  avoid: { color: "#FF8A8D" },
  hintInline: { fontFamily: fonts.text, fontSize: 11.5, color: c.onSurfaceTertiary, lineHeight: 16 },
  bottom: { paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  playbar: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.sm, borderRadius: 28, borderWidth: 1, borderColor: c.border, backgroundColor: "rgba(28,30,36,0.80)" },
  transport: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  smallBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "transparent" },
  smallBtnOn: { borderColor: c.brandPrimary },
  playRound: { width: 48, height: 48, borderRadius: 24, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center" },
  playSmall: { width: 40, height: 40, borderRadius: 20 },
  pressed: { opacity: 0.85 },
}));
