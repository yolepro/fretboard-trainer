import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";

import { useKeepAwakeWhile } from "@/src/keepAwake";
import { Chip, ChipRow, SectionLabel } from "@/src/components/Chip";
import { Fretboard, fitScale, type ChordMark } from "@/src/components/Fretboard";
import { KeyWheel } from "@/src/components/KeyWheel";
import { NeckArrows } from "@/src/components/NeckArrows";
import { Pill } from "@/src/components/Pill";
import { Sheet } from "@/src/components/Sheet";
import { ExerciseFrame, InfoNote } from "@/src/components/ExerciseFrame";
import { playNote } from "@/src/audio/sampler";
import { RATE as PAD_RATE, playPads, synthPads, type PadPlayback } from "@/src/audio/pad";
import { useGroove } from "@/src/audio/groove";
import { addMetronome, withCountIn } from "@/src/audio/backing";
import { grooveLabel, type GrooveValue } from "@/src/components/GroovePicker";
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
  modesFor,
  modesShareParent,
  scaleIn,
  targetsIn,
  type ImproChord,
  type ImproScaleMode,
  type ImproTargets,
} from "@/src/music/impro";
import { boxVariant, cellKey, hasFullSecond, pcOf, scaleBoxes, SCALES, TUNING, type BoxWindow, type DegreeKey } from "@/src/music/theory";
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
  const styles = useStyles();
  const { colors } = useTheme();
  const { settings } = useSettings();
  const sym = useChordSym();

  const [keyPc, setKeyPc] = usePref<number>(SHARED, "key", 0, okPc);
  const nameOf = useKeyNames(keyPc);
  const [keyOpen, setKeyOpen] = useState(false);
  const [progId, setProgId] = usePref("impro", "prog", "251");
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
  useKeepAwakeWhile(playing);
  const [loop, setLoop] = usePref("impro", "loop", true);
  const [tempo, setTempo] = usePref("impro", "tempo", settings.startTempo, okTempo);
  const [metronome, setMetronome] = usePref("impro", "metronome", settings.startMetronome);
  const [count, setCount] = useState<number | null>(null);
  const [posStep, setPosStep] = useState<number | null>(null);

  const prog = guideProgById(progId);
  const chords = useMemo(() => improChords(prog, keyPc), [prog, keyPc]);
  const n = chords.length;
  const shared = useMemo(() => !prog.modal && modesShareParent(chords), [chords, prog.modal]);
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
  useEffect(() => setPosStep(null), [keyPc, progId]);
  const pIdx = Math.max(0, Math.min(posStep ?? lowEIdx, posSteps.length - 1));
  const step = posSteps[pIdx];
  // Landscape: « Tout le manche » shows the scale and the targets over the whole neck (as in Les gammes).
  const [allNeck, setAllNeck] = usePref<boolean>("impro", "allNeck", false, (v) => typeof v === "boolean");
  const whole = allNeck && landscapeNow;
  const lo = whole ? 0 : step ? step.box.min : 0;
  const hi = whole ? settings.fretCount : step ? step.box.max : 4;
  const windowRange = useMemo<BoxWindow | null>(() => (whole ? null : { min: lo, max: hi }), [whole, lo, hi]);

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
  const scaleOf = (c: ImproChord) => scaleIn(c, mode);
  // A modal vamp: the mode it is in (« A éolien »); otherwise the key (and its relative minor).
  const keyLabel = prog.modal
    ? `${nameOf(pcOf(keyPc + prog.modal.tonic))} ${tr(prog.modal.name).toLowerCase()}`
    : prog.minor
      ? tr("{k} · en {m}", { k: nameOf(keyPc), m: `${nameOf(pcOf(keyPc + 9))}m` })
      : nameOf(keyPc);
  const keyPill = <Pill testID="pill-key" label={keyLabel} accent onPress={() => setKeyOpen(true)} />;
  const progPill = <Pill testID="pill-impro-prog" label={tr(prog.name)} onPress={() => setSheet("prog")} />;
  const modeLabel = (m: ImproScaleMode) => (m === "penta" ? tr("Pentatoniques") : m === "parent" ? tr("Gamme parente") : prog.modal ? tr(prog.modal.name) : tr("Par accord"));
  const settingsLabel = [mode === "chord" && !prog.modal ? tr("Gamme par accord") : modeLabel(mode), targets === "arp" ? tr("Arpège") : tr("Notes guides"), tr("{n} mes.", { n: bars })].join(" · ");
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
      {mode === "chord" ? (
        // Always there in « Par accord » (« aucune » when none): the neck does not jump from chord to chord.
        <Text style={styles.curTargets}>
          <Text style={styles.small}>{tr("À éviter")} : </Text>
          {avoid.length ? <Text style={styles.avoid}>{avoid.map((pc) => `${nameOf(pc)} (${degreeOver(cur, pc)})`).join("  ")}</Text> : <Text style={styles.small}>{tr("aucune")}</Text>}
        </Text>
      ) : null}
      <InfoNote testID="impro-legend">
        {tr("Les cibles en couleur, les autres notes de la gamme en gris avec leur nom sur l’accord (9, 11, 13…).")}{" "}
        {mode === "chord"
          ? tr("Cerclée de blanc : la note de départ du mode. En rouge : les notes à éviter (un demi-ton au-dessus d’une note de l’accord) — à jouer en passage, pas en appui.")
          : mode === "penta"
            ? tr("Cerclée de blanc : la tonique de la pentatonique de l’accord.")
            : tr("Cerclée de blanc : la tonique de la gamme parente.")}
      </InfoNote>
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
          <InfoNote>
            {tr("{n} temps avant le changement : les cibles suivantes cerclées en orange, les notes qui arrivent en pointillés, celles qui partent estompées.", { n: antic })}
          </InfoNote>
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
          {modes.map((m) => (
            <Chip key={m} testID={`impro-scale-${m}`} label={modeLabel(m)} selected={mode === m} onPress={() => setMode(m)} />
          ))}
        </ChipRow>
        <Text style={styles.hint}>
          {prog.modal && mode === "chord"
            ? tr("Le mode à jouer : {s}. Sa note caractéristique, la {c}, est celle à faire entendre.", { s: `${nameOf(cur.scale.root)} ${tr(cur.scale.name).toLowerCase()}`, c: prog.modal.color })
            : mode === "penta"
              ? tr("La pentatonique associée : {p} — 5 notes, aucune à éviter.", { p: `${nameOf(cur.penta.root)} ${tr(cur.penta.name).toLowerCase()}` })
              : mode === "chord"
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
      </Sheet>
    </>
  );
  return (
    <ExerciseFrame
      testID="impro"
      theoryId="impro"
      title={tr("Impro sur une cadence")}
      landTitle={tr("Impro")}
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
        sub: preparing || g.preparing ? tr("Préparation…") : groove.style !== "none" ? grooveLabel(groove) : tr("Basse + 3ce et 7e"),
        groove,
        onGroove: setGroove,
        noneName: "Nappe",
        playing,
        onPlay: play,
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
          {current}
          <View style={styles.bleed}>{fretboard(1, 30)}</View>
          {nextBox}
        </>
      )}
      landscape={(leftW, sideW) => ({
        left: (
          <>
            {current}
            {fretboard(fitScale(leftW, whole ? settings.fretCount : 12), 26)}
          </>
        ),
        side: (
          <>
            {timeline(sideW, true)}
            {nextBox}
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
  pressed: { opacity: 0.85 },
}));
