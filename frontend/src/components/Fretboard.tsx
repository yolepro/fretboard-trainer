import React, { memo, useEffect, useMemo, useRef } from "react";
import { Dimensions, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";

import {
  DEGREE_META,
  DOUBLE_MARKERS,
  SINGLE_MARKERS,
  TUNING,
  cellKey,
  degreeKeyFromNum,
  octaveOf,
  pcOf,
  type BoxWindow,
  type DegreeKey,
  type IntervalDef,
} from "@/src/music/theory";
import { ArcOverlay, type NeckArc } from "@/src/components/ArcOverlay";
import { PassageOverlay, type PassageDrawing } from "@/src/components/PassageOverlay";
import { MARKER_SIZE, fretboardPalette } from "@/src/fretboardStyles";
import { useSettings } from "@/src/settings";
import { fonts, makeStyles, useTheme } from "@/src/theme";

const OPEN_W = 46;
const NODE = 26;
const STRING_THICK = [1, 1.4, 1.8, 2.4, 3, 3.6];

// The frets narrow up the neck as on a guitar, gently (1.124.1: case 22 is 1.2× narrower than case 1, was 1.7×): the
// high frets stay wide enough for their notes.
const baseFretWidth = (n: number) => (n === 0 ? OPEN_W : 78 * Math.pow(2, -n / 84));
export const fretWidth = (n: number, scale = 1) => Math.round(baseFretWidth(n) * scale);

/**
 * Big screens (web, tablet — 1.118): the neck is drawn bigger. 1 on a phone (its smaller side under 600 px); else it
 * grows with the window's height, up to 1.6 (strings 34 → 54 px apart, notes 26 → 42 px).
 */
export function bigZoom(width: number, height: number) {
  if (Math.min(width, height) < 600) return 1;
  return Math.max(1, Math.min(1.6, height / 640));
}

/** Scale factor so frets 0..lastFret fit exactly in `available` px (never enlarges — on a big screen, up to its zoom). */
export function fitScale(available: number, lastFret: number) {
  let w = 0;
  for (let f = 0; f <= lastFret; f++) w += baseFretWidth(f);
  const { width, height } = Dimensions.get("window");
  return Math.min(bigZoom(width, height), available / w);
}

/** A chord shape drawn note by note (Explorer › formes): played notes filled, the other shapes as rings, × = muted. */
/** A white ring around a mark: the starting note of the scale shown (Impro, FS-43). */
function TonicWrap({ on, color, children }: { on: boolean; color: string; children: React.ReactNode }) {
  return on ? <View style={{ padding: 1.5, borderRadius: 99, borderWidth: 2, borderColor: color }}>{children}</View> : <>{children}</>;
}

export type ChordMark = {
  kind: "played" | "ghost" | "muted" | "scale" | "incoming"; // scale: a note of the scale (neutral); incoming: a note about to come in (dashed amber ring) — Impro (FS-43)
  degree: DegreeKey;
  label: string;
  ring?: boolean; // a turquoise ring (Notes guides: the voice that just moved)
  plain?: boolean; // played, in the one colour of a scale note (as « Trouver les passages »), not its degree’s
  next?: boolean; // an amber ring: a target of the next chord (Impro)
  fade?: boolean; // a note about to leave the scale (Impro)
  avoid?: boolean; // a note to avoid over the chord (Impro: a half step above a chord tone)
  tonic?: boolean; // the starting note of the scale shown, ringed in white (Impro)
  colour?: boolean; // the mode's characteristic note: violet — filled in the scale, a ring round a chord tone (Impro)
};

type Props = {
  degreeMap: Map<number, IntervalDef>;
  visibleLayers: Set<DegreeKey>;
  /** If set, only these degrees use their degree color; other visible notes use one uniform color. */
  coloredLayers?: Set<DegreeKey>;
  /** Optional filter used by the ear-training hint only; the scale screen no longer filters by octave. */
  octave?: number | null;
  labelMode: "note" | "degree";
  showNeutral: boolean;
  nameOf: (pc: number) => string;
  activeMidi?: { string: number; fret: number } | null;
  onNotePress: (midi: number, stringIdx: number, fret: number) => void;
  fretScale?: number;
  rowH?: number;
  /** Scale position: notes outside it are faded and its frets are highlighted. With `cells`, membership is per note. */
  windowRange?: BoxWindow | null;
  /** Notes about to be played (the current group): ringed in a second color. */
  nextCells?: Set<string> | null;
  /** Chord shapes: draw these cells (key `string:fret`) instead of every note of `degreeMap`. */
  marks?: Map<string, ChordMark> | null;
  /** Text shown in some notes instead of their degree / name (the fingers of a scale: « I », « M »…), by cellKey. */
  labels?: Map<string, string> | null;
  /** Chord shapes: the index finger lying across strings `from`–`to` (0 = high e) at `fret`. */
  barre?: { fret: number; from: number; to: number } | null;
  /** Trouver les passages: the squares and the slides, under the notes. */
  passages?: PassageDrawing | null;
  /** Curved arrows from note to note (Chromatismes, Notes d’approche, Enclosures). */
  arcs?: NeckArc[] | null;
};

type ColumnProps = {
  /** Big screens: the notes are drawn this much bigger (the row height already includes it). */
  zoom: number;
  fret: number;
  width: number;
  rowH: number;
  degreeMap: Map<number, IntervalDef>;
  visibleLayers: Set<DegreeKey>;
  coloredLayers?: Set<DegreeKey>;
  octave: number | null;
  labelMode: "note" | "degree";
  showNeutral: boolean;
  nameOf: (pc: number) => string;
  onNotePress: (midi: number, stringIdx: number, fret: number) => void;
  windowRange: BoxWindow | null;
  /** String of the highlighted note when it is on this fret, otherwise -1. */
  activeString: number;
  /** Bit s set = the note on string s of this fret is in the group to come. */
  nextMask: number;
  /** Chord shapes: the marks of this fret, by string (undefined: draw the scale notes). */
  colMarks?: (ChordMark | undefined)[];
  /** This fret's label overrides, by string. */
  colLabels?: (string | undefined)[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  styles: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  colors: any;
};

const NoteColumn = memo(function NoteColumn({
  fret: f,
  width,
  rowH,
  zoom,
  degreeMap,
  visibleLayers,
  coloredLayers,
  octave,
  labelMode,
  showNeutral,
  nameOf,
  onNotePress,
  windowRange,
  activeString,
  nextMask,
  colMarks,
  colLabels,
  styles,
  colors,
}: ColumnProps) {
  if (colMarks) {
    // 1.124: never wider than its fret (with a tonic ring or a thick border round it): a note never spills onto the next fret.
    const node = Math.max(14, Math.min(NODE, rowH / zoom - 2, width / zoom - 9));
    const big = zoom > 1 ? { transform: [{ scale: zoom }] } : null;
    return (
      <View style={{ width }}>
        {TUNING.map((open, s) => {
          const m = colMarks[s];
          const meta = m ? DEGREE_META[m.degree] : null;
          return (
            <Pressable key={s} testID={`note-s${s}-f${f}`} onPress={() => onNotePress(open + f, s, f)} style={[styles.slot, { height: rowH }]} hitSlop={2}>
              <View style={big}>
              <TonicWrap on={!!m?.tonic} color={colors.onSurface}>
              {m && meta && m.kind === "played" ? (
                <View style={[styles.node, { backgroundColor: m.plain ? colors.degreeUniform : colors[meta.color], width: node, height: node, borderRadius: node / 2 }, m.ring && styles.movedNode, m.colour && styles.colourRing, m.next && styles.nextNode, m.fade && activeString !== s && styles.faded, activeString === s && styles.activeNode]}>
                  <Text style={[styles.nodeText, { color: m.plain ? colors.onDegreeUniform : colors[meta.on] }]} numberOfLines={1}>
                    {m.label}
                  </Text>
                </View>
              ) : m && m.kind === "scale" ? (
                <View style={[styles.neutral, m.avoid && styles.avoidNode, m.colour && [styles.colourNode, { width: node, height: node, borderRadius: node / 2 }], m.next && styles.nextScale, m.fade && activeString !== s && styles.faded, activeString === s && styles.activeNode]}>
                  <Text style={[styles.neutralText, m.avoid && styles.avoidText, m.colour && styles.colourText]} numberOfLines={1}>
                    {m.label}
                  </Text>
                </View>
              ) : m && m.kind === "incoming" ? (
                <View style={[styles.incoming, m.next && styles.incomingTarget, activeString === s && styles.activeNode]}>
                  <Text style={styles.incomingText} numberOfLines={1}>
                    {m.label}
                  </Text>
                </View>
              ) : m && meta && m.kind === "ghost" ? (
                <View style={{ width: node * 0.78, height: node * 0.78, borderRadius: node, borderWidth: 2, borderColor: colors[meta.color], opacity: 0.6 }} />
              ) : m && m.kind === "muted" ? (
                <Text style={styles.mutedMark}>×</Text>
              ) : null}
              </TonicWrap>
              </View>
            </Pressable>
          );
        })}
      </View>
    );
  }
  const big = zoom > 1 ? { transform: [{ scale: zoom }] } : null;
  const inPosition = (string: number) =>
    !windowRange ||
    (windowRange.cells ? windowRange.cells.has(cellKey(string, f)) : f >= windowRange.min && f <= windowRange.max);
  return (
    <View style={{ width }}>
      {TUNING.map((open, s) => {
        const midi = open + f;
        const pc = pcOf(midi);
        const iv = degreeMap.get(pc);
        const key = iv ? degreeKeyFromNum(iv.num) : null;
        const inOct = octave === null || octaveOf(midi) === octave;
        const highlighted = !!(iv && key && visibleLayers.has(key) && inOct);
        const faded = highlighted && !inPosition(s);
        const isActive = activeString === s;
        const isNext = ((nextMask >> s) & 1) === 1;
        const meta = key ? DEGREE_META[key] : null;
        const node = Math.max(14, Math.min(NODE, rowH / zoom - 2, width / zoom - 9)); // within its fret (1.124)
        const uniform = !!(coloredLayers && key && !coloredLayers.has(key));
        const bg = meta ? (uniform ? colors.degreeUniform : colors[meta.color]) : undefined;
        const fg = meta ? (uniform ? colors.onDegreeUniform : colors[meta.on]) : undefined;
        return (
          <Pressable key={s} testID={`note-s${s}-f${f}`} onPress={() => onNotePress(midi, s, f)} style={[styles.slot, { height: rowH }]} hitSlop={2}>
            <View style={big}>
            {highlighted && meta ? (
              <View
                style={[
                  styles.node,
                  { backgroundColor: bg, width: node, height: node, borderRadius: node / 2 },
                  key === "root" && !uniform && styles.rootNode,
                  isNext && !isActive && styles.nextNode,
                  isActive && styles.activeNode,
                  faded && !isActive && styles.faded,
                ]}
              >
                <Text style={[styles.nodeText, { color: fg }]} numberOfLines={1}>
                  {colLabels?.[s] ?? (labelMode === "degree" ? iv!.label : nameOf(pc))}
                </Text>
              </View>
            ) : showNeutral || isActive ? (
              <View style={[styles.neutral, isActive && styles.activeNode]}>
                <Text style={styles.neutralText} numberOfLines={1}>
                  {nameOf(pc)}
                </Text>
              </View>
            ) : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
});

function FretboardImpl({
  degreeMap,
  visibleLayers,
  coloredLayers,
  octave = null,
  labelMode,
  showNeutral,
  nameOf,
  activeMidi,
  onNotePress,
  fretScale = 1,
  rowH: baseRowH = 34,
  windowRange = null,
  nextCells = null,
  marks = null,
  labels = null,
  barre = null,
  passages = null,
  arcs = null,
}: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { settings } = useSettings();
  const palette = useMemo(() => fretboardPalette(settings.fretboardStyle, colors), [settings.fretboardStyle, colors]);
  const win = useWindowDimensions();
  const zoom = bigZoom(win.width, win.height); // big screens: rows and notes grow (1.118)
  const rowH = Math.round(baseRowH * zoom);
  const nodeW = Math.min(NODE, baseRowH - 2) * zoom;
  const markerDims = MARKER_SIZE[palette.markerShape];
  // Marker centered on a row boundary-free position: `centerRow` is a multiple of rowH (rows 2, 3, 4 of 6).
  const markerStyle = (centerRow: number) => ({
    position: "absolute" as const,
    alignSelf: "center" as const,
    top: rowH * centerRow - markerDims.h / 2,
    width: markerDims.w,
    height: markerDims.h,
    borderRadius: markerDims.radius,
    backgroundColor: palette.marker,
    opacity: 0.9,
    transform: markerDims.rotate ? [{ rotate: "45deg" }] : [],
  });
  const boardH = rowH * 6;
  // The neck length is a setting (20–24 frets).
  const FRETS = useMemo(() => Array.from({ length: settings.fretCount + 1 }, (_, i) => i), [settings.fretCount]);
  const widths = useMemo(() => FRETS.map((f) => fretWidth(f, fretScale)), [fretScale, FRETS]);
  const totalW = useMemo(() => widths.reduce((s, w) => s + w, 0), [widths]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const scrollRef = useRef<any>(null);
  const scrollX = useRef(0);
  const viewW = useRef(0);
  const nextMasks = useMemo(() => {
    const m = new Array(FRETS.length).fill(0);
    nextCells?.forEach((k) => {
      const [str, fr] = k.split(":").map(Number);
      if (fr >= 0 && fr < m.length) m[fr] |= 1 << str;
    });
    return m;
  }, [nextCells, FRETS]);
  const labelsByFret = useMemo(() => {
    if (!labels) return null;
    const out: (string | undefined)[][] = FRETS.map(() => new Array(6).fill(undefined));
    labels.forEach((l, k) => {
      const [st, fr] = k.split(":").map(Number);
      if (out[fr]) out[fr][st] = l;
    });
    return out;
  }, [labels, FRETS]);
  const marksByFret = useMemo(() => {
    if (!marks) return null;
    const out: (ChordMark | undefined)[][] = FRETS.map(() => new Array(6).fill(undefined));
    marks.forEach((m, k) => {
      const [str, fr] = k.split(":").map(Number);
      if (fr >= 0 && fr < out.length) out[fr][str] = m;
    });
    return out;
  }, [marks, FRETS]);
  const noColumns = !!windowRange?.noColumns;
  const inColumn = (f: number) => !windowRange || (!noColumns && f >= windowRange.min && f <= windowRange.max);

  // Landscape fits frets 0→16: reset any scroll left over from portrait.
  useEffect(() => {
    if (fretScale < 1) scrollRef.current?.scrollTo({ x: 0, animated: false });
  }, [fretScale]);

  // Bring the selected zone into view. A position (columns): scroll only when it is (partly) off-screen.
  // A route along the neck (horizontal exercises, chained shapes; no columns): show where it starts — the whole
  // route centred when it fits on screen.
  const focusWindow = () => {
    if (!windowRange || windowRange.max < windowRange.min) return;
    let start = 0;
    const first = Math.min(windowRange.min, windowRange.from ?? windowRange.min);
    for (let f = 0; f < first; f++) start += widths[f];
    let end = start;
    for (let f = first; f <= Math.max(windowRange.max, windowRange.reach ?? 0); f++) end += widths[f];
    const vw = viewW.current;
    const x0 = scrollX.current;
    if (noColumns) {
      const firstEnd = start + widths[first];
      if (vw > 0 && start >= x0 && firstEnd <= x0 + vw && end <= x0 + vw) return;
      const x = vw > 0 && end - start <= vw ? start - (vw - (end - start)) / 2 : start - widths[0];
      scrollRef.current?.scrollTo({ x: Math.max(0, Math.min(x, totalW - vw)), animated: vw > 0 });
      return;
    }
    if (vw > 0 && start >= x0 && end <= x0 + vw) return;
    // A little of the neck before the zone, unless the zone needs the room to show its last fret.
    const before = vw > 0 ? Math.max(0, Math.min(widths[0], vw - (end - start))) : widths[0];
    scrollRef.current?.scrollTo({ x: Math.max(0, start - before), animated: vw > 0 });
  };
  const focusRef = useRef(focusWindow);
  focusRef.current = focusWindow;
  useEffect(() => {
    focusWindow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [windowRange?.min, windowRange?.max, windowRange?.reach, windowRange?.from, widths, noColumns]); // the zone, not its notes: a new set of notes in the same place does not move the neck

  // Horizontal routes span the neck: follow the note being played when it leaves the screen.
  const activeFret = noColumns && activeMidi ? activeMidi.fret : -1;
  useEffect(() => {
    if (activeFret < 0 || viewW.current <= 0) return;
    let start = 0;
    for (let f = 0; f < activeFret; f++) start += widths[f];
    const end = start + widths[activeFret];
    if (start >= scrollX.current && end <= scrollX.current + viewW.current) return;
    scrollRef.current?.scrollTo({ x: Math.max(0, start - viewW.current / 3), animated: true });
  }, [activeFret, widths]);

  return (
    <ScrollView
      ref={scrollRef}
      onScroll={(e) => {
        scrollX.current = e.nativeEvent.contentOffset.x;
      }}
      scrollEventThrottle={32}
      onLayout={(e) => {
        const first = viewW.current <= 0;
        viewW.current = e.nativeEvent.layout.width;
        // A scroll asked before the neck was laid out can be lost (Android): ask again once its width is known.
        if (first) requestAnimationFrame(() => focusRef.current());
      }}
      horizontal
      showsHorizontalScrollIndicator={false}
      testID="fretboard-scroll"
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
    >
      <View testID="fretboard">
        <View style={{ width: totalW, height: boardH }}>
          {/* Layer 0: wood, fret wires, pearl markers */}
          <View style={styles.layerRow}>
            {FRETS.map((f) => (
              <View
                key={`w${f}`}
                style={[
                  { width: widths[f], height: boardH },
                  { backgroundColor: f === 0 ? palette.open : f % 2 ? palette.wood : palette.woodAlt },
                  windowRange && inColumn(f) && { backgroundColor: palette.boxHighlight },
                  f === 0
                    ? { borderRightWidth: 6, borderRightColor: palette.nut }
                    : { borderRightWidth: 2, borderRightColor: palette.fretWire },
                ]}
              >
                {SINGLE_MARKERS.includes(f) ? <View testID={`fret-marker-${f}`} style={markerStyle(3)} /> : null}
                {DOUBLE_MARKERS.includes(f) ? (
                  <>
                    <View testID={`fret-marker-${f}-a`} style={markerStyle(2)} />
                    <View testID={`fret-marker-${f}-b`} style={markerStyle(4)} />
                  </>
                ) : null}
              </View>
            ))}
          </View>

          {/* Layer 1: strings */}
          {TUNING.map((_, s) => (
            <View
              key={`s${s}`}
              pointerEvents="none"
              style={[
                styles.string,
                {
                  top: rowH * (s + 0.5) - STRING_THICK[s] / 2,
                  height: STRING_THICK[s],
                  backgroundColor: s < 2 ? palette.stringPlain : palette.stringWound,
                },
              ]}
            />
          ))}

          {/* Layer 1.5: the barre (index finger across several strings) */}
          {barre && barre.fret < widths.length ? (
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                left: widths.slice(0, barre.fret).reduce((a, b) => a + b, 0) + widths[barre.fret] / 2 - nodeW / 2 - 2,
                top: rowH * barre.from + 1,
                width: nodeW + 4,
                height: rowH * (barre.to - barre.from + 1) - 2,
                borderRadius: rowH,
                backgroundColor: colors.ghostFill,
                borderWidth: 1,
                borderColor: colors.ghostBorder,
              }}
            />
          ) : null}

          {passages ? (
            <PassageOverlay
              {...passages}
              width={totalW}
              rowH={rowH}
              left={(f) => widths.slice(0, f).reduce((a, b) => a + b, 0)}
              fretW={(f) => widths[f] ?? 0}
              half={nodeW / 2}
              squareColor={colors.next}
              slideColor={colors.violet}
            />
          ) : null}
          {arcs?.length ? <ArcOverlay arcs={arcs} width={totalW} rowH={rowH} mid={(f) => widths.slice(0, f).reduce((x, w) => x + w, 0) + (widths[f] ?? 0) / 2} half={nodeW / 2} color={colors.violet} /> : null}

          {/* Layer 2: notes (one memoized column per fret, so a highlight change only re-renders 2 columns) */}
          <View style={[styles.layerRow, styles.abs]}>
            {FRETS.map((f) => (
              <NoteColumn
                key={`n${f}`}
                fret={f}
                width={widths[f]}
                rowH={rowH}
                zoom={zoom}
                degreeMap={degreeMap}
                visibleLayers={visibleLayers}
                coloredLayers={coloredLayers}
                octave={octave}
                labelMode={labelMode}
                showNeutral={showNeutral}
                nameOf={nameOf}
                onNotePress={onNotePress}
                windowRange={windowRange}
                nextMask={nextMasks[f]}
                colMarks={marksByFret ? marksByFret[f] : undefined}
                colLabels={labelsByFret ? labelsByFret[f] : undefined}
                activeString={activeMidi && activeMidi.fret === f ? activeMidi.string : -1}
                styles={styles}
                colors={colors}
              />
            ))}
          </View>
        </View>

        {/* Fret numbers */}
        <View style={styles.layerRow}>
          {FRETS.map((f) => {
            const marked = SINGLE_MARKERS.includes(f) || DOUBLE_MARKERS.includes(f);
            return (
              <View key={`fn${f}`} style={[styles.fretNumCell, { width: widths[f] }]}>
                <Text testID={`fret-number-${f}`} style={[styles.fretNum, marked && styles.fretNumMarked, marked && { color: palette.markerText }, zoom > 1 && { fontSize: Math.round(11 * zoom) }]}>
                  {f}
                </Text>
              </View>
            );
          })}
        </View>
      </View>
    </ScrollView>
  );
}

export const Fretboard = memo(FretboardImpl);

const useStyles = makeStyles((c) => ({
  scroll: { flexGrow: 0, flexShrink: 0 },
  scrollContent: { paddingRight: 16 },
  layerRow: { flexDirection: "row" },
  abs: { position: "absolute", top: 0, left: 0 },
  openCell: { backgroundColor: c.surface },
  wood: { backgroundColor: c.fretboardWood },
  woodAlt: { backgroundColor: c.fretboardWoodAlt },
  boxCell: { backgroundColor: c.boxHighlight },
  faded: { opacity: 0.22 },
  nut: { borderRightWidth: 6, borderRightColor: c.nut },
  fretWire: { borderRightWidth: 2, borderRightColor: c.fretWire },
  marker: {
    position: "absolute",
    alignSelf: "center",
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: c.fretMarker,
    opacity: 0.85,
  },
  string: { position: "absolute", left: 0, right: 0 },
  slot: { alignItems: "center", justifyContent: "center" },
  node: {
    width: NODE,
    height: NODE,
    borderRadius: NODE / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  rootNode: { borderWidth: 2, borderColor: c.onSurface },
  nextNode: { borderWidth: 3, borderColor: c.next, transform: [{ scale: 1.12 }] },
  movedNode: { borderWidth: 3, borderColor: c.teal, transform: [{ scale: 1.1 }] },
  activeNode: { transform: [{ scale: 1.2 }], borderWidth: 3, borderColor: c.active },
  nodeText: { fontFamily: fonts.display, fontSize: 10, fontWeight: "700" },
  neutral: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: c.degreeNeutral,
    opacity: 0.75,
  },
  colourRing: { borderWidth: 3, borderColor: c.violet },
  colourNode: { backgroundColor: c.violet, opacity: 1 },
  colourText: { fontSize: 10, fontWeight: "700", color: c.surface },
  avoidNode: { borderWidth: 1.5, borderColor: c.avoid, backgroundColor: c.avoidTint },
  avoidText: { color: c.avoidText },
  nextScale: { borderWidth: 2, borderColor: c.next, opacity: 1 },
  incoming: { width: 20, height: 20, borderRadius: 10, alignItems: "center", justifyContent: "center", borderWidth: 2, borderStyle: "dashed", borderColor: c.next },
  incomingTarget: { width: 24, height: 24, borderRadius: 12, borderStyle: "solid", borderWidth: 3 },
  incomingText: { fontFamily: fonts.display, fontSize: 8, fontWeight: "700", color: c.nextText },
  mutedMark: { fontFamily: fonts.display, fontSize: 15, fontWeight: "700", color: c.mutedMark },
  neutralText: { fontFamily: fonts.display, fontSize: 8, color: c.onDegreeNeutral },
  fretNumCell: { height: 22, alignItems: "center", justifyContent: "center" },
  fretNum: { fontFamily: fonts.display, fontSize: 11, color: c.muted },
  fretNumMarked: { color: c.fretMarkerText, fontWeight: "700" },
}));
