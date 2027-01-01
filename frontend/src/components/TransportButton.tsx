/**
 * Landscape: one compound button for the playback settings (1.120). Closed, it shows at a glance the loop and the
 * metronome (amber = on), the pace (a note: Lent / Normal, where the exercise has one), the tempo and the rhythm
 * (where the exercise has one); during the count-in, the beat. A first touch opens a panel under it: the tempo,
 * three tiles (loop, metronome, pace), the rhythm, the speed trainer — each only where the exercise offers it.
 * The play button stays apart, next to it. Portrait keeps its bar of separate buttons.
 */
import React, { useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { Modal, Pressable, ScrollView, Switch, Text, View, useWindowDimensions } from "react-native";
import Svg, { Ellipse, Rect, Text as SvgText } from "react-native-svg";
import { CaretDown, Metronome, Repeat } from "phosphor-react-native";

import { Chip, ChipRow } from "@/src/components/Chip";
import { Slider } from "@/src/components/Slider";
import { GROOVES, type GrooveChoice } from "@/src/audio/groove";
import type { GrooveValue } from "@/src/components/GroovePicker";
import { tourRef } from "@/src/help/tourTargets";
import { tr } from "@/src/i18n";
import { useSettings } from "@/src/settings";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { COMPINGS, compingOf, type CompingId } from "@/src/audio/comping";
import type { ViewRef } from "@/src/types/refs";

type Props = {
  testID: string;
  minCount?: number; // Improviser: a bar of count-in at least, whatever Réglages says
  bpm: number;
  min: number;
  max: number;
  onBpm: (bpm: number) => void;
  loop: boolean;
  /** Left out: the screen always loops (a held chord), no button. */
  onLoop?: (v: boolean) => void;
  metronome: boolean;
  onMetronome: (v: boolean) => void;
  /** Count-in in progress: its beat replaces the tempo. */
  count?: number | null;
  /** S’exercer: Lent / Normal; `perBeat` (2, 3, 4) picks the notes drawn (eighths, triplets, sixteenths). */
  pace?: { slow: boolean; onChange: (slow: boolean) => void; perBeat: number };
  /** The screens that play a rhythm. */
  groove?: { value: GrooveValue; onChange: (g: GrooveValue) => void; noneName?: string; only?: GrooveChoice[] };
  /** Jazz, with the guitar: how it comps (Improviser, FS-101). */
  comping?: { value: CompingId; onChange: (id: CompingId) => void };
  /** The speed trainer (S’exercer). */
  speed?: { on: boolean; onToggle: (v: boolean) => void; step: number; onStep: (n: number) => void };
  /** Under the tempo instead of the rhythm (« Préparation… »). */
  sub?: string;
  /** "compact" (landscape headers): icons + tempo; "bar" (portrait play bars, 1.123): the note, the tempo and a
   * sub-label, wide — the loop and the metronome are buttons of their own next to it. Both open the same panel. */
  variant?: "compact" | "bar";
  /** The best tempo held (speed trainer), shown in the panel. */
  record?: number | null;
};

// ---- The note values of a pace ----
type NoteKind = "quarter" | "eighths" | "eighths3" | "quarterTriplet" | "eighthTriplet" | "sixteenths";
/** [slow, normal] for 2, 3, 4 notes per beat — as the score of S’exercer (noires / croches, triolets…). */
const PACE_NOTES: Record<number, [NoteKind, NoteKind]> = {
  2: ["quarter", "eighths"],
  3: ["quarter", "eighthTriplet"], // the triads: 3/4 in quarter notes, 6/8 felt as triplets (1.122.1)
  4: ["eighths", "sixteenths"],
};

export function NoteIcon({ kind, color, accent, size = 1 }: { kind: NoteKind; color: string; accent: string; size?: number }) {
  const xs = kind === "quarter" ? [3] : kind === "eighths" ? [3, 13] : kind === "eighths3" ? [3, 10.5, 18] : kind === "sixteenths" ? [3, 10, 17, 24] : kind === "quarterTriplet" ? [3, 12, 21] : [3, 10.5, 18];
  const beams = kind === "eighths" || kind === "eighths3" || kind === "eighthTriplet" ? 1 : kind === "sixteenths" ? 2 : 0;
  const triplet = kind === "quarterTriplet" || kind === "eighthTriplet";
  const w = xs[xs.length - 1] + 7;
  const top = triplet ? 9 : 3;
  const h = 24;
  return (
    <Svg width={w * size} height={h * size} viewBox={`0 0 ${w} ${h}`}>
      {xs.map((x, i) => (
        <React.Fragment key={i}>
          <Ellipse cx={x} cy={h - 4.5} rx={3.3} ry={2.4} fill={color} transform={`rotate(-20 ${x} ${h - 4.5})`} />
          <Rect x={x + 2.3} y={top} width={1.4} height={h - 4.5 - top} fill={color} />
        </React.Fragment>
      ))}
      {Array.from({ length: beams }, (_, k) => (
        <Rect key={`b${k}`} x={xs[0] + 2.3} y={top + k * 3.2} width={xs[xs.length - 1] - xs[0] + 1.4} height={2} fill={color} />
      ))}
      {triplet ? (
        <SvgText x={(xs[0] + xs[xs.length - 1]) / 2 + 3} y={6.5} fontSize={7} fontWeight="700" fill={accent} textAnchor="middle">
          3
        </SvgText>
      ) : null}
    </Svg>
  );
}

export function TransportButton(p: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { settings } = useSettings();
  const countIn = Math.max(p.minCount ?? 0, settings.countIn);
  const win = useWindowDimensions();
  const anchor = useRef<ViewRef>(null);
  const PANEL_W = 320;
  // The panel opens under the button — or above it when the button is low on the screen (the portrait play bars).
  const [at, setAt] = useState<{ top?: number; bottom?: number; left: number } | null>(null);
  const open = () =>
    anchor.current?.measureInWindow((x, y, w, h) => {
      const left = Math.max(8, Math.min(win.width - PANEL_W - 8, x + w - PANEL_W));
      setAt(y > win.height / 2 ? { bottom: win.height - y + 6, left } : { top: y + h + 6, left });
    });
  const close = () => setAt(null);

  const paceKinds = p.pace ? PACE_NOTES[p.pace.perBeat] ?? PACE_NOTES[2] : null;
  const grooveName = p.groove ? (p.groove.value.style === "none" ? tr(p.groove.noneName ?? "Sans rythmique") : tr(GROOVES.find((g) => g.id === p.groove!.value.style)!.name)) : null;
  const small = p.sub ?? grooveName ?? (p.pace ? (p.pace.slow ? tr("Lent") : tr("Normal")) : tr("bpm"));
  const on = colors.brandText;
  const off = colors.muted;

  const tile = (id: string, label: string, value: boolean, onPress: () => void, icon: ReactNode) => (
    <Pressable testID={id} onPress={onPress} accessibilityRole="switch" accessibilityState={{ checked: value }} accessibilityLabel={label} style={({ pressed }) => [styles.tile, value && styles.tileOn, pressed && styles.pressed]}>
      {icon}
      <Text style={[styles.tileText, value && styles.tileTextOn]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );

  return (
    <>
      <Pressable
        ref={(r) => {
          (anchor as MutableRefObject<ViewRef | null>).current = r;
          tourRef("tempo")(r); // the guided tour: the tempo, the loop and the rhythm are all here in landscape
          if (p.variant !== "bar") tourRef("loop")(r); // portrait: the loop has a button of its own
          if (p.groove) tourRef("groove")(r); // the rhythm is chosen in the panel (portrait too since 1.125)
        }}
        collapsable={false}
        testID={p.testID}
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={`${tr("Tempo et lecture")} : ${p.bpm} bpm`}
        style={({ pressed }) => [p.variant === "bar" ? styles.barButton : styles.button, p.count != null && styles.buttonCount, pressed && styles.pressed]}
      >
        {p.variant === "bar" ? (
          p.count != null ? (
            <Text style={styles.countBar} testID={`${p.testID}-count`}>{p.count}</Text>
          ) : (
            <>
              <View style={styles.barTop}>
                <NoteIcon kind={paceKinds ? paceKinds[p.pace!.slow ? 0 : 1] : "quarter"} color={colors.brandText} accent={colors.brandText} size={0.75} />
                <Text style={styles.barValue}>{p.bpm}</Text>
              </View>
              <Text style={styles.barSub} numberOfLines={1}>
                {small}
              </Text>
            </>
          )
        ) : (
        <>
        <View style={styles.icons}>
          <Repeat size={13} color={p.loop ? on : off} weight="bold" />
          <Metronome size={13} color={p.metronome ? on : off} weight="bold" />
        </View>
        <View style={styles.sep} />
        {paceKinds && p.count == null ? <NoteIcon kind={paceKinds[p.pace!.slow ? 0 : 1]} color={colors.onSurface} accent={colors.brandText} size={0.85} /> : null}
        <View style={styles.texts}>
          <Text style={[styles.big, p.count != null && styles.bigCount]} numberOfLines={1}>
            {p.count != null ? String(p.count) : paceKinds ? String(p.bpm) : `♩ ${p.bpm}`}
          </Text>
          <Text style={styles.small} numberOfLines={1}>
            {small}
          </Text>
        </View>
        <CaretDown size={11} color={colors.onSurfaceTertiary} weight="bold" />
        </>
        )}
      </Pressable>

      <Modal visible={at !== null} transparent animationType="fade" onRequestClose={close} supportedOrientations={["portrait", "landscape", "landscape-left", "landscape-right"]}>
        <Pressable testID={`${p.testID}-outside`} style={styles.outside} onPress={close} accessibilityLabel={tr("Fermer")} />
        {at ? (
          <View style={[styles.panel, { width: PANEL_W, top: at.top, bottom: at.bottom, left: at.left, maxHeight: at.top !== undefined ? win.height - at.top - 8 : win.height - (at.bottom ?? 0) - 8 }]} testID={`${p.testID}-panel`}>
            <ScrollView contentContainerStyle={styles.panelBody} showsVerticalScrollIndicator={false}>
              {/* The tempo */}
              <View style={styles.tempoRow}>
                <Pressable testID={`${p.testID}-minus`} onPress={() => p.onBpm(Math.max(p.min, p.bpm - 1))} style={({ pressed }) => [styles.round, pressed && styles.pressed]} accessibilityLabel={tr("Moins vite")}>
                  <Text style={styles.roundText}>−</Text>
                </Pressable>
                <Text style={styles.tempo}>
                  {p.bpm} <Text style={styles.tempoUnit}>bpm</Text>
                </Text>
                <Pressable testID={`${p.testID}-plus`} onPress={() => p.onBpm(Math.min(p.max, p.bpm + 1))} style={({ pressed }) => [styles.round, pressed && styles.pressed]} accessibilityLabel={tr("Plus vite")}>
                  <Text style={styles.roundText}>+</Text>
                </Pressable>
              </View>
              <Slider
                testID={`${p.testID}-slider`}
                value={(p.bpm - p.min) / Math.max(1, p.max - p.min)}
                step={1 / Math.max(1, p.max - p.min)}
                onChange={(v) => p.onBpm(Math.round(p.min + v * (p.max - p.min)))}
                accessibilityLabel={tr("Tempo")}
              />

              {/* Loop, metronome, pace: tiles */}
              <View style={styles.tiles}>
                {p.onLoop ? tile(`${p.testID}-loop`, tr("Boucle"), p.loop, () => p.onLoop!(!p.loop), <Repeat size={22} color={p.loop ? on : off} weight="bold" />) : null}
                {tile(`${p.testID}-metronome`, tr("Métronome"), p.metronome, () => p.onMetronome(!p.metronome), <Metronome size={22} color={p.metronome ? on : off} weight="bold" />)}
                {p.pace && paceKinds ? (
                  <Pressable
                    testID={`${p.testID}-pace`}
                    onPress={() => p.pace!.onChange(!p.pace!.slow)}
                    accessibilityRole="switch"
                    accessibilityState={{ checked: !p.pace.slow }}
                    accessibilityLabel={`${tr("Allure")} : ${p.pace.slow ? tr("Lent") : tr("Normal")}`}
                    style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
                  >
                    <View style={styles.paceRow}>
                      <NoteIcon kind={paceKinds[0]} color={p.pace.slow ? on : off} accent={colors.brandText} size={0.8} />
                      <View style={styles.switchTrack}>
                        <View style={[styles.switchKnob, !p.pace.slow && styles.switchKnobRight]} />
                      </View>
                      <NoteIcon kind={paceKinds[1]} color={!p.pace.slow ? on : off} accent={colors.brandText} size={0.8} />
                    </View>
                    <Text style={[styles.tileText, styles.tileTextOn]}>{p.pace.slow ? tr("Lent") : tr("Normal")}</Text>
                  </Pressable>
                ) : null}
              </View>

              {/* The rhythm: a tile per groove (name, style · time signature), the guitar on or off */}
              {p.groove ? (
                <View style={styles.block}>
                  <View style={styles.grooveHead}>
                    <Text style={styles.label}>{tr("Rythmique")}</Text>
                    {p.groove.value.style !== "none" ? (
                      <View style={styles.guitarRow}>
                        <Text style={styles.guitarText}>{tr("+ guitare")}</Text>
                        <Switch
                          testID={`${p.testID}-guitar`}
                          value={p.groove.value.guitar}
                          onValueChange={(v) => p.groove!.onChange({ ...p.groove!.value, guitar: v })}
                          trackColor={{ false: colors.borderStrong, true: colors.brandPrimary }}
                          thumbColor={colors.switchThumb}
                          style={styles.smallSwitch}
                        />
                      </View>
                    ) : null}
                  </View>
                  <View style={styles.grooveGrid} testID={`${p.testID}-groove`}>
                    {GROOVES.filter((g) => !p.groove!.only || p.groove!.only.includes(g.id)).map((g) => {
                      const sel = p.groove!.value.style === g.id;
                      return (
                        <Pressable
                          key={g.id}
                          testID={`${p.testID}-groove-${g.id}`}
                          onPress={() => p.groove!.onChange({ ...p.groove!.value, style: g.id })}
                          accessibilityRole="radio"
                          accessibilityState={{ selected: sel }}
                          style={({ pressed }) => [styles.grooveTile, sel && styles.grooveTileOn, pressed && styles.pressed]}
                        >
                          <Text style={[styles.grooveName, sel && styles.grooveNameOn]} numberOfLines={1}>
                            {g.id === "none" && p.groove!.noneName ? tr(p.groove!.noneName) : tr(g.name)}
                          </Text>
                          <Text style={styles.grooveMeta} numberOfLines={1}>
                            {tr(g.meta)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  {p.comping && p.groove.value.style === "jazz" && p.groove.value.guitar ? (
                    <View style={styles.comping}>
                      <Text style={styles.label}>{tr("Guitare d’accompagnement")}</Text>
                      <View style={styles.compingRow} testID={`${p.testID}-comping`}>
                        {COMPINGS.map((c) => (
                          <Chip key={c.id} testID={`${p.testID}-comping-${c.id}`} label={tr(c.name)} selected={p.comping!.value === c.id} onPress={() => p.comping!.onChange(c.id)} />
                        ))}
                      </View>
                      <Text style={styles.hint}>{tr(compingOf(p.comping.value).hint)}</Text>
                    </View>
                  ) : null}
                </View>
              ) : null}

              {/* The speed trainer */}
              {p.speed ? (
                <View style={styles.block}>
                  <View style={styles.speedRow}>
                    <Text style={styles.speedText}>{tr("Accélérer à chaque passage")}</Text>
                    <Switch testID={`${p.testID}-speed`} value={p.speed.on} onValueChange={p.speed.onToggle} trackColor={{ false: colors.borderStrong, true: colors.brandPrimary }} thumbColor={colors.switchThumb} />
                  </View>
                  {p.record ? <Text style={styles.hint}>{tr("Record dans cette tonalité : ♩ {n}", { n: p.record })}</Text> : null}
                  {p.speed.on ? (
                    <ChipRow testID={`${p.testID}-speed-step`}>
                      {[2, 4, 8].map((n) => (
                        <Chip key={n} testID={`${p.testID}-speed-step-${n}`} label={`+${n}`} selected={p.speed!.step === n} onPress={() => p.speed!.onStep(n)} />
                      ))}
                    </ChipRow>
                  ) : null}
                </View>
              ) : null}

              <Text style={styles.hint}>
                {countIn === 0 ? tr("Pas de décompte (Réglages › Exercices).") : countIn === 1 ? tr("Décompte : 1 mesure (Réglages › Exercices).") : tr("Décompte : 2 mesures (Réglages › Exercices).")}
              </Text>
            </ScrollView>
          </View>
        ) : null}
      </Modal>
    </>
  );
}

const useStyles = makeStyles((c) => ({
  comping: { gap: spacing.sm, marginTop: spacing.sm },
  compingRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  button: { flexDirection: "row", alignItems: "center", gap: 8, height: 44, paddingLeft: 10, paddingRight: 10, borderRadius: 22, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: c.surfaceSecondary, flexShrink: 0 },
  buttonCount: { borderColor: c.brandPrimary },
  icons: { gap: 3 },
  sep: { width: 1, height: 26, backgroundColor: c.borderStrong },
  texts: { alignItems: "flex-start", minWidth: 34 },
  big: { fontFamily: fonts.display, fontSize: 16, fontWeight: "700", color: c.onSurface, lineHeight: 18 },
  bigCount: { color: c.brandText },
  small: { fontFamily: fonts.text, fontSize: 10, fontWeight: "700", color: c.brandText, maxWidth: 72 },
  pressed: { opacity: 0.85 },
  outside: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  barButton: { flex: 1, minWidth: 0, height: 48, borderRadius: radius.pill, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center", paddingHorizontal: spacing.sm },
  barTop: { flexDirection: "row", alignItems: "flex-end", gap: 4 },
  barValue: { fontFamily: fonts.display, fontSize: 17, fontWeight: "700", color: c.onSurface, lineHeight: 19 },
  barSub: { fontFamily: fonts.text, fontSize: 11, color: c.onSurfaceTertiary },
  countBar: { fontFamily: fonts.display, fontSize: 22, fontWeight: "700", color: c.brandText },
  panel: { position: "absolute", borderRadius: radius.lg, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: c.surfaceSecondary, shadowColor: "#000", shadowOpacity: 0.3, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
  panelBody: { padding: spacing.md, gap: spacing.md },
  tempoRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center" },
  roundText: { fontFamily: fonts.display, fontSize: 22, color: c.onSurface, lineHeight: 26 },
  tempo: { flex: 1, textAlign: "center", fontFamily: fonts.display, fontSize: 28, fontWeight: "700", color: c.onSurface },
  tempoUnit: { fontFamily: fonts.text, fontSize: 13, fontWeight: "500", color: c.onSurfaceTertiary },
  tiles: { flexDirection: "row", gap: spacing.sm },
  tile: { flex: 1, height: 62, borderRadius: radius.md, borderWidth: 1.5, borderColor: c.borderStrong, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center", gap: 4 },
  tileOn: { borderColor: c.brandPrimary, backgroundColor: c.amberTint },
  tileText: { fontFamily: fonts.text, fontSize: 10, color: c.onSurfaceTertiary },
  tileTextOn: { color: c.brandText, fontWeight: "700" },
  paceRow: { flexDirection: "row", alignItems: "center", gap: 5, height: 22 },
  switchTrack: { width: 30, height: 16, borderRadius: 8, borderWidth: 1, borderColor: c.brandPrimary, backgroundColor: c.amberTint, justifyContent: "center" },
  switchKnob: { width: 10, height: 10, borderRadius: 5, marginLeft: 2, backgroundColor: c.brandPrimary },
  switchKnobRight: { marginLeft: 16 },
  block: { gap: spacing.xs },
  grooveHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 28 },
  guitarRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  guitarText: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary },
  smallSwitch: { transform: [{ scaleX: 0.8 }, { scaleY: 0.8 }] },
  grooveGrid: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  grooveTile: { width: "31.5%", minHeight: 48, borderRadius: radius.md, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: c.surfaceTertiary, paddingHorizontal: 8, paddingVertical: 6, justifyContent: "center", gap: 1 },
  grooveTileOn: { borderColor: c.brandPrimary, backgroundColor: c.amberTint },
  grooveName: { fontFamily: fonts.text, fontSize: 13, fontWeight: "700", color: c.onSurface },
  grooveNameOn: { color: c.brandText },
  grooveMeta: { fontFamily: fonts.text, fontSize: 10, color: c.onSurfaceTertiary },
  label: { fontFamily: fonts.text, fontSize: 11, fontWeight: "700", letterSpacing: 0.8, textTransform: "uppercase", color: c.onSurfaceTertiary },
  speedRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  speedText: { flex: 1, fontFamily: fonts.text, fontSize: 13, color: c.onSurface },
  hint: { fontFamily: fonts.text, fontSize: 11, color: c.onSurfaceTertiary },
}));
