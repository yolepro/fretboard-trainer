/**
 * A « Théorie » page (aide): full screen over the exercise, read in 2 to 5 minutes. Its diagrams are drawn in the
 * working key; « Écouter » plays the page's example there. Opened by the exercise's title (or its i).
 */
import React, { useEffect } from "react";
import {Linking, Modal, Pressable, ScrollView, Text, View} from "react-native";
import { useQuiet } from "@/src/audio/ambiance";
import { PassageDiagrams } from "@/src/help/PassageDiagrams";
import { passageScale } from "@/src/music/passages";
import { useSharedScale } from "@/src/playPrefs";
import { ModeTable } from "@/src/help/ModeTable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Play, X } from "phosphor-react-native";

import { playChordNotes, stopChordNotes } from "@/src/audio/sampler";
import { resumeWebAudio } from "@/src/audio/webAudio";
import { THEORY, type Block, type L, type Role } from "@/src/help/theory";
import { getLang, tr } from "@/src/i18n";
import { SHARED, usePref, okPc } from "@/src/prefs";
import { useChordSym, useKeyNames, useSettings } from "@/src/settings";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

const MAJOR = [0, 2, 4, 5, 7, 9, 11, 12];

/** The text in the app's language. */
const t = (l: L) => (getLang() === "en" ? l.en : l.fr);

/** `**bold**` → bold runs. */
function Rich({ text, style, bold }: { text: string; style: object; bold: object }) {
  const parts = text.split("**");
  return <Text style={style}>{parts.map((p, i) => (i % 2 ? <Text key={i} style={bold}>{p}</Text> : p))}</Text>;
}

type Props = { id: string | null; onClose: () => void; onStart?: () => void };

export function TheoryScreen({ id, onClose, onStart }: Props) {
  const page = id ? THEORY[id] : undefined;
  useQuiet(!!page); // its examples are to be listened to
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { settings } = useSettings();
  const [keyPc] = usePref<number>(SHARED, "key", 0, okPc);
  const [scaleId] = useSharedScale();
  const nameOf = useKeyNames(keyPc);
  const sym = useChordSym();
  useEffect(() => () => stopChordNotes(), []);
  if (!page) return null;

  const scale = MAJOR.map((s) => (keyPc + s) % 12);
  const roleColor = (r: Role) =>
    r === "root" ? colors.degreeRoot : r === "third" ? colors.degree3rd : r === "fifth" ? colors.degree5th : r === "seventh" ? colors.degree7th : r === "dim" ? colors.surfaceSecondary : colors.surfaceTertiary;
  const tonic = 48 + keyPc < 52 ? 60 + keyPc : 48 + keyPc; // E3…D♯4: the guitar's middle register
  const listen = () => {
    if (!page.example) return;
    resumeWebAudio();
    const { steps, ms } = page.example.play;
    playChordNotes(
      steps.flatMap((notes, k) => notes.map((s, j) => ({ midi: tonic + s, at: k * ms + j * 25 }))),
      settings.volume,
    );
  };

  let section = 0;
  const block = (b: Block, i: number) => {
    switch (b.t) {
      case "h":
        section += 1;
        return (
          <Text key={i} style={styles.h2}>
            <Text style={styles.num}>{section} · </Text>
            {t(b.text)}
          </Text>
        );
      case "p":
        return <Rich key={i} text={t(b.text)} style={styles.p} bold={styles.bold} />;
      case "small":
        return <Rich key={i} text={t(b.text)} style={styles.small} bold={styles.bold} />;
      case "scale":
        return (
          <View key={i} style={styles.box}>
            <View style={styles.row8}>
              {scale.map((pc, k) => {
                const m = b.marks.find((x) => x.i === k);
                const bg = m ? roleColor(m.role) : colors.surfaceTertiary;
                return (
                  <View key={k} style={[styles.cell, { backgroundColor: bg }]}>
                    <Text style={[styles.cellText, m?.role === "dim" && styles.dimText]}>{nameOf(pc)}</Text>
                    <Text style={[styles.cellDeg, m?.role === "dim" && styles.dimText]}>{k === 7 ? "8" : k + 1}</Text>
                  </View>
                );
              })}
            </View>
            {b.caption ? <Text style={styles.caption}>{t(b.caption)}</Text> : null}
          </View>
        );
      case "thirds":
        return (
          <View key={i} style={styles.chips}>
            {scale.slice(0, 7).map((pc, k) => {
              const top = scale[(k + 2) % 7];
              const major = (top - pc + 12) % 12 === 4;
              return (
                <View key={k} style={[styles.chip, major ? styles.chipMaj : styles.chipMin]}>
                  <Text style={[styles.chipText, { color: major ? colors.brandText : colors.blueText }]}>
                    {nameOf(pc)}–{nameOf(top)} {major ? tr("maj.") : tr("min.")}
                  </Text>
                </View>
              );
            })}
          </View>
        );
      case "cards":
        return (
          <View key={i} style={styles.cards}>
            {b.items.map((c, k) => (
              <View key={k} style={styles.card}>
                <Text style={styles.cardTitle}>{t(c.title)}</Text>
                <Text style={[styles.cardBig, { color: c.accent ? colors.brandText : colors.blueText }]}>{t(c.big)}</Text>
                <Text style={styles.cardSub}>{t(c.sub)}</Text>
              </View>
            ))}
          </View>
        );
      case "cadence": {
        const chords = [
          { roman: "II", root: scale[1], q: "m7", role: tr("prépare") },
          { roman: "V", root: scale[4], q: "7", role: tr("tend") },
          { roman: "I", root: scale[0], q: "∆7", role: tr("résout") },
        ];
        return (
          <View key={i} style={styles.cards}>
            {chords.map((c) => (
              <View key={c.roman} style={[styles.card, styles.center]}>
                <Text style={styles.roman}>{c.roman}</Text>
                <Text style={styles.cardBig}>{`${nameOf(c.root)}${sym(c.q)}`}</Text>
                <Text style={styles.cardSub}>{c.role}</Text>
              </View>
            ))}
          </View>
        );
      }
      case "guides": {
        const cols = [
          { name: `${nameOf(scale[1])}${sym("m7")}`, third: scale[3], seventh: scale[0] },
          { name: `${nameOf(scale[4])}${sym("7")}`, third: scale[6], seventh: scale[3] },
          { name: `${nameOf(scale[0])}${sym("∆7")}`, third: scale[2], seventh: scale[6] },
        ];
        const line = (label: string, color: string, get: (c: (typeof cols)[number]) => number, tint: string) => (
          <View style={styles.gRow}>
            <Text style={[styles.gLabel, { color }]}>{label}</Text>
            {cols.map((c) => (
              <View key={c.name} style={[styles.gCell, { backgroundColor: tint }]}>
                <Text style={styles.gText}>{nameOf(get(c))}</Text>
              </View>
            ))}
          </View>
        );
        return (
          <View key={i} style={styles.box}>
            <View style={styles.gRow}>
              <Text style={styles.gLabel} />
              {cols.map((c) => (
                <Text key={c.name} style={[styles.gHead]}>
                  {c.name}
                </Text>
              ))}
            </View>
            {line(tr("7e"), colors.degree7th, (c) => c.seventh, colors.amberTint)}
            {line(tr("3ce"), colors.degree3rd, (c) => c.third, colors.blueTint)}
          </View>
        );
      }
      case "diatonic": {
        // The 7 chords of the key: I ii iii IV V vi vii° (triads) or I∆7 ii m7 … vii ø (sevenths).
        const Q = b.kind === "triads" ? ["", "m", "m", "", "", "m", "°"] : ["∆7", "m7", "m7", "∆7", "7", "m7", "ø"];
        const R = ["I", "ii", "iii", "IV", "V", "vi", "vii"];
        return (
          <View key={i} style={styles.chips}>
            {scale.slice(0, 7).map((pc, k) => {
              const kind = k === 6 ? "dim" : [1, 2, 5].includes(k) ? "min" : "maj";
              return (
                <View key={k} style={[styles.chip, styles.chord, kind === "maj" ? styles.chipMaj : kind === "min" ? styles.chipMin : styles.chipDim]}>
                  <Text style={styles.chordRoman}>{R[k]}</Text>
                  <Text style={[styles.chipText, { color: kind === "maj" ? colors.brandText : kind === "min" ? colors.blueText : colors.onSurfaceSecondary }]}>
                    {nameOf(pc)}
                    {Q[k] ? sym(Q[k]) : ""}
                  </Text>
                </View>
              );
            })}
          </View>
        );
      }
      case "modes": {
        // Brightest to darkest; each mode changes one note of the one before (the note shown).
        const M: [L, string, number][] = [
          [{ fr: "Lydien", en: "Lydian" }, "♯4", 6],
          [{ fr: "Ionien (majeur)", en: "Ionian (major)" }, "4", 5],
          [{ fr: "Mixolydien", en: "Mixolydian" }, "♭7", 10],
          [{ fr: "Dorien", en: "Dorian" }, "♭3", 3],
          [{ fr: "Éolien (mineur)", en: "Aeolian (minor)" }, "♭6", 8],
          [{ fr: "Phrygien", en: "Phrygian" }, "♭2", 1],
          [{ fr: "Locrien", en: "Locrian" }, "♭5", 6],
        ];
        return (
          <View key={i} style={styles.box}>
            {M.map(([name, deg, semi], k) => (
              <View key={k} style={styles.modeRow}>
                <View style={[styles.modeBar, { opacity: 1 - k * 0.12 }]} />
                <Text style={styles.modeName}>
                  {nameOf(keyPc)} {t(name)}
                </Text>
                <Text style={styles.modeDeg}>
                  {deg} · {nameOf((keyPc + semi) % 12)}
                </Text>
              </View>
            ))}
            <Text style={styles.caption}>{tr("Du plus clair au plus sombre : une note change à chaque fois")}</Text>
          </View>
        );
      }
      case "modeTable":
        return <ModeTable key={i} tonic={tonic} />;
      case "passages":
        return <PassageDiagrams key={i} rootPc={passageScale(keyPc, scaleId)} />;
      case "link":
        return (
          <Pressable key={i} testID="theory-link" onPress={() => Linking.openURL(b.url)} style={({ pressed }) => [styles.link, pressed && styles.pressed]} accessibilityRole="link">
            <Text style={styles.linkText}>{t(b.text)}</Text>
          </Pressable>
        );
      case "steps":
        return (
          <View key={i} style={styles.steps}>
            {b.items.map((s, k) => (
              <View key={k} style={styles.step}>
                <View style={styles.stepNum}>
                  <Text style={styles.stepNumText}>{k + 1}</Text>
                </View>
                <Rich text={t(s)} style={styles.stepText} bold={styles.bold} />
              </View>
            ))}
          </View>
        );
      case "keep":
        return (
          <View key={i} style={styles.keep}>
            <Text style={styles.keepLabel}>{tr("À retenir")}</Text>
            <Rich text={t(b.text)} style={styles.p} bold={styles.bold} />
          </View>
        );
    }
  };

  return (
    <Modal visible={!!page} animationType="slide" onRequestClose={onClose} supportedOrientations={["portrait", "landscape"]}>
      <View style={[styles.screen, { paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }]} testID="theory-screen">
        <View style={styles.top}>
          <View style={styles.tag}>
            <Text style={styles.tagText}>{[tr("Théorie"), tr("{n} min", { n: page.minutes }), page.tag ? t(page.tag) : null].filter(Boolean).join(" · ")}</Text>
          </View>
          <Pressable testID="theory-close" onPress={onClose} style={({ pressed }) => [styles.close, pressed && styles.pressed]} accessibilityLabel={tr("Fermer")} hitSlop={6}>
            <X size={18} color={colors.onSurface} weight="bold" />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]} showsVerticalScrollIndicator={false}>
          <View style={styles.inner}>
            <Text style={styles.h1}>{t(page.title)}</Text>
            <Rich text={t(page.summary)} style={styles.lead} bold={styles.bold} />
            <View style={styles.actions}>
              {page.example ? (
                <Pressable testID="theory-listen" onPress={listen} style={({ pressed }) => [styles.btn, pressed && styles.pressed]}>
                  <Play size={14} color={colors.brandText} weight="fill" />
                  <Text style={styles.btnText}>{t(page.example.label)}</Text>
                </Pressable>
              ) : null}
              {onStart ? (
                <Pressable
                  testID="theory-start"
                  onPress={() => {
                    onClose();
                    onStart();
                  }}
                  style={({ pressed }) => [styles.btn, styles.btnMain, pressed && styles.pressed]}
                >
                  <Text style={[styles.btnText, styles.btnMainText]}>{tr("Commencer")}</Text>
                </Pressable>
              ) : null}
            </View>
            {page.blocks.map(block)}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.surface },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  tag: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 14, backgroundColor: c.amberTint },
  tagText: { fontFamily: fonts.text, fontSize: 13, fontWeight: "700", color: c.brandText },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center" },
  content: { paddingHorizontal: spacing.lg },
  inner: { width: "100%", maxWidth: 640, alignSelf: "center", gap: 14 },
  h1: { fontFamily: fonts.display, fontSize: 30, lineHeight: 34, fontWeight: "700", color: c.onSurface, marginTop: spacing.xs },
  lead: { fontFamily: fonts.text, fontSize: 16, lineHeight: 24, color: c.onSurfaceSecondary },
  actions: { flexDirection: "row", gap: 10, flexWrap: "wrap" },
  btn: { flexGrow: 1, flexBasis: 140, height: 48, borderRadius: 24, backgroundColor: c.surfaceTertiary, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  btnMain: { backgroundColor: c.brandPrimary },
  btnText: { fontFamily: fonts.text, fontSize: 15, fontWeight: "700", color: c.onSurface },
  btnMainText: { color: c.onBrandPrimary },
  h2: { fontFamily: fonts.display, fontSize: 21, fontWeight: "700", color: c.onSurface, marginTop: spacing.md },
  num: { color: c.brandText },
  p: { fontFamily: fonts.text, fontSize: 15, lineHeight: 23, color: c.onSurfaceSecondary },
  small: { fontFamily: fonts.text, fontSize: 14, lineHeight: 21, color: c.textSecondary },
  bold: { fontWeight: "700", color: c.onSurface },
  box: { borderRadius: radius.md, backgroundColor: c.surfaceSecondary, padding: 12, gap: 10 },
  row8: { flexDirection: "row", gap: 4 },
  cell: { flex: 1, borderRadius: 10, paddingVertical: 6, alignItems: "center", gap: 2 },
  cellText: { fontFamily: fonts.text, fontSize: 15, fontWeight: "700", color: c.onSurface },
  cellDeg: { fontFamily: fonts.text, fontSize: 11, color: c.onSurfaceSecondary },
  dimText: { color: c.muted },
  caption: { fontFamily: fonts.text, fontSize: 13, color: c.onSurfaceSecondary, textAlign: "center" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12 },
  chipMaj: { backgroundColor: c.amberTint },
  chipMin: { backgroundColor: c.blueTint },
  chipDim: { backgroundColor: c.surfaceSecondary },
  chord: { alignItems: "center", minWidth: 56, gap: 2 },
  chordRoman: { fontFamily: fonts.text, fontSize: 11, fontWeight: "700", color: c.onSurfaceTertiary },
  modeRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 },
  modeBar: { width: 6, height: 18, borderRadius: 3, backgroundColor: c.brandPrimary },
  modeName: { flex: 1, fontFamily: fonts.text, fontSize: 15, fontWeight: "600", color: c.onSurface },
  modeDeg: { fontFamily: fonts.text, fontSize: 14, fontWeight: "700", color: c.brandText },
  chipText: { fontFamily: fonts.text, fontSize: 13, fontWeight: "700" },
  cards: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  card: { flexGrow: 1, flexBasis: "28%", borderRadius: radius.md, backgroundColor: c.surfaceSecondary, padding: 14, gap: 6 },
  center: { alignItems: "center" },
  cardTitle: { fontFamily: fonts.text, fontSize: 15, fontWeight: "700", color: c.onSurface },
  cardBig: { fontFamily: fonts.display, fontSize: 22, fontWeight: "700", color: c.onSurface },
  cardSub: { fontFamily: fonts.text, fontSize: 13, lineHeight: 19, color: c.onSurfaceSecondary },
  roman: { fontFamily: fonts.text, fontSize: 13, fontWeight: "700", color: c.brandText },
  gRow: { flexDirection: "row", gap: 6, alignItems: "center" },
  gLabel: { width: 44, fontFamily: fonts.text, fontSize: 14, fontWeight: "700" },
  gHead: { flex: 1, textAlign: "center", fontFamily: fonts.text, fontSize: 14, fontWeight: "700", color: c.onSurface },
  gCell: { flex: 1, borderRadius: 8, paddingVertical: 6, alignItems: "center" },
  gText: { fontFamily: fonts.text, fontSize: 14, fontWeight: "700", color: c.onSurface },
  steps: { gap: 10 },
  step: { flexDirection: "row", gap: 12 },
  stepNum: { width: 28, height: 28, borderRadius: 14, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center" },
  stepNumText: { fontFamily: fonts.text, fontSize: 13, fontWeight: "700", color: c.onSurface },
  stepText: { flex: 1, fontFamily: fonts.text, fontSize: 15, lineHeight: 22, color: c.onSurfaceSecondary },
  keep: { borderRadius: 18, borderWidth: 1.5, borderColor: c.brandPrimary, padding: 16, gap: 8, marginTop: spacing.md },
  keepLabel: { fontFamily: fonts.text, fontSize: 12, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase", color: c.brandText },
  link: { minHeight: 44, justifyContent: "center" },
  linkText: { fontFamily: fonts.text, fontSize: 15, fontWeight: "700", color: c.brandText, textDecorationLine: "underline" },
  pressed: { opacity: 0.85 },
}));
