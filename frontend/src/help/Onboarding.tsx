/**
 * The welcome screens (aide): 4 screens the first time the app opens — what it is, the path and the four
 * tabs, the colours of the neck, the working key — then the first exercise, with the guided tour. « Passer » goes to the key. Shown again from
 * Réglages › Aide (SHARED « onboarded » set back to false).
 */
import React, { useEffect, useState } from "react";
import { Image, Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Compass, Guitar, MusicNotes, Signpost, Play, Trophy } from "phosphor-react-native";

import { tr } from "@/src/i18n";
import { SHARED, usePref, usePrefsReady, writePref, okPc } from "@/src/prefs";
import { useKeyName } from "@/src/settings";
import { fonts, makeStyles, spacing, useTheme } from "@/src/theme";
import { countTexts } from "@/src/library/counts";
import { openInTab } from "@/src/tabNav";

// The logo: the pick on its dark disc; the light theme shows the pick alone (1.117.4).
const LOGO = require("@/assets/images/logo.png");
const LOGO_LIGHT = require("@/assets/images/logo-light.png");

const KEYS = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5]; // the usual circle: C at the top, fifths clockwise, fourths anticlockwise

export function Onboarding() {
  const ready = usePrefsReady();
  const [done] = usePref(SHARED, "onboarded", false);
  const [keyPc, setKeyPc] = usePref<number>(SHARED, "key", 0, okPc);
  const [step, setStep] = useState(0);
  const router = useRouter();
  const styles = useStyles();
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const keyName = useKeyName();
  const { width, height } = useWindowDimensions();
  const visible = ready && !done;
  const wheel = Math.min(Math.min(width, height) - 2 * spacing.lg - 16, 228); // the circle of fifths, small enough to leave the first exercise in view
  useEffect(() => {
    if (visible) setStep(0);
  }, [visible]);

  const counts = countTexts();
  const finish = (start: boolean) => {
    writePref(SHARED, "onboarded", true);
    if (!start) return;
    writePref(SHARED, "tourPending", true); // the guided tour, in the first exercise
    openInTab(router, { tab: "doigte", id: "scale" });
  };

  const dots = (
    <View style={styles.dots} accessibilityLabel={tr("Étape {n} sur 4", { n: step + 1 })}>
      {[0, 1, 2, 3].map((k) => (
        <View key={k} style={[styles.dot, k === step && styles.dotOn]} />
      ))}
    </View>
  );
  const role = (color: string, deg: string, text: string) => (
    <View style={styles.role}>
      <View style={[styles.roleDot, { backgroundColor: color }]} />
      <Text style={styles.roleText}>
        <Text style={styles.bold}>{deg}</Text> · {text}
      </Text>
    </View>
  );
  const tab = (icon: React.ReactNode, title: string, text: string) => (
    <View style={styles.tabCard}>
      <View style={styles.tabIcon}>{icon}</View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={styles.tabTitle}>{title}</Text>
        <Text style={styles.tabText}>{text}</Text>
      </View>
    </View>
  );

  const pages = [
    <View key="0" style={styles.page}>
      <Image source={scheme === "light" ? LOGO_LIGHT : LOGO} style={styles.logo} accessibilityLabel="FretStudio" />
      <Text style={styles.h1}>{tr("Bienvenue dans FretStudio")}</Text>
      <Text style={styles.lead}>{tr("Tu connais des formes. Ici, tu apprends ce qui les relie : les notes, les gammes, les accords, avec le son et la partition.")}</Text>
      <Text style={styles.label}>{tr("En 4 écrans")}</Text>
      {[tr("Être guidé, ou te promener"), tr("Les couleurs du manche"), tr("Ta tonalité, et c’est parti")].map((s, k) => (
        <View key={k} style={styles.listRow}>
          <View style={styles.num}>
            <Text style={styles.numText}>{k + 1}</Text>
          </View>
          <Text style={styles.listText}>{s}</Text>
        </View>
      ))}
    </View>,
    <View key="1" style={styles.page}>
      <Text style={styles.h1}>{tr("Cinq façons d’avancer")}</Text>
      <Text style={styles.lead}>{tr("Le parcours est sur l’Accueil ; les autres ont chacune leur onglet.")}</Text>
      {tab(<Signpost size={22} color={colors.brandText} weight="bold" />, tr("Mon parcours · être guidé"), tr("Quatre niveaux et un parcours sur les modes : {steps} étapes déjà réglées.", counts))}
      {tab(<Compass size={22} color={colors.brandText} weight="bold" />, tr("Explorer · comprendre"), tr("{explore} pages pour voir et entendre d’où viennent les gammes et les accords.", counts))}
      {tab(<MusicNotes size={22} color={colors.brandText} weight="bold" />, tr("S’exercer · jouer"), tr("{exercises} exercices, {versions} versions dans les 12 tonalités.", counts))}
      {tab(<Guitar size={22} color={colors.brandText} weight="bold" />, tr("Improviser · faire de la musique"), tr("{progressions} progressions, {grids} grilles avec un groupe qui t’accompagne.", counts))}
      {tab(<Trophy size={22} color={colors.brandText} weight="bold" />, tr("Défis · te mesurer"), tr("{games} défis au chrono, avec les yeux puis à l’oreille.", counts))}
      <View style={styles.tip}>
        <View style={styles.iCircle}>
          <Text style={styles.iText}>i</Text>
        </View>
        <Text style={styles.tipText}>{tr("Dans chaque exercice, touche le titre (ou son i) pour lire la théorie. Un tour guidé t’attend au premier exercice.")}</Text>
      </View>
    </View>,
    <View key="2" style={styles.page}>
      <Text style={styles.h1}>{tr("Le manche parle en couleurs")}</Text>
      <Text style={styles.lead}>{tr("Partout dans l’appli, chaque note porte la couleur de son rôle dans l’accord ou la gamme.")}</Text>
      <View style={styles.roles}>
        {role(colors.degreeRoot, "1", tr("la tonique, le point de départ"))}
        {role(colors.degree3rd, "3", tr("la tierce : majeur ou mineur"))}
        {role(colors.degree5th, "5", tr("la quinte, la solidité"))}
        {role(colors.degree7th, "7", tr("la septième, la couleur"))}
      </View>
      <Text style={styles.note}>{tr("En violet dans Improviser : la note qui donne sa couleur au mode.")}</Text>
      <Text style={styles.note}>{tr("En gris, les autres notes de la gamme (2, 4, 6 — ou 9, 11, 13 sur un accord). Noms des notes ou degrés : à toi de choisir dans Réglages.")}</Text>
    </View>,
    <View key="3" style={styles.page}>
      <Text style={styles.h1}>{tr("Ta tonalité de travail")}</Text>
      <Text style={styles.lead}>{tr("Tous les exercices s’ouvrent dans cette tonalité. Tu la changes quand tu veux.")}</Text>
      {/* The circle: each key a fifth over the one before clockwise, a fourth over it anticlockwise. */}
      <View style={[styles.circle, { width: wheel, height: wheel, borderRadius: wheel / 2 }]} testID="onboarding-circle">
        <View style={styles.circleMid}>
          <Text style={styles.circleMidText}>{tr("Quintes")}</Text>
          <Text style={styles.circleMidArrow}>↻</Text>
          <Text style={styles.circleMidText}>{tr("Quartes")}</Text>
          <Text style={styles.circleMidArrow}>↺</Text>
        </View>
        {KEYS.map((pc, i) => {
          const a = (i / 12) * 2 * Math.PI;
          const r = wheel / 2 - KEY / 2 - 4;
          return (
            <Pressable
              key={pc}
              testID={`onboarding-key-${pc}`}
              onPress={() => setKeyPc(pc)}
              style={[styles.key, { left: wheel / 2 + r * Math.sin(a) - KEY / 2, top: wheel / 2 - r * Math.cos(a) - KEY / 2 }, pc === keyPc && styles.keyOn]}
              accessibilityState={{ selected: pc === keyPc }}
            >
              <Text style={[styles.keyText, pc === keyPc && styles.keyTextOn]}>{keyName(pc)}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.note}>
        {tr("Le cycle des quartes range les tonalités : deux voisines ne diffèrent que d’une altération. Il sert à lire les armures, à trouver les tonalités proches et à travailler les enchaînements d’accords, qui avancent le plus souvent par quartes (ii – V – I). Lu à l’envers, c’est le cycle des quintes.")}
      </Text>
      <Text style={styles.note}>{tr("Si tu hésites : C, aucune altération, la plus simple pour commencer.")}</Text>
      <Text style={styles.label}>{tr("Ton premier exercice")}</Text>
      <View style={styles.tabCard}>
        <View style={[styles.tabIcon, { backgroundColor: colors.brandPrimary }]}>
          <Play size={18} color={colors.onBrandPrimary} weight="fill" />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={styles.tabTitle}>{tr("Montée & descente de gamme")}</Text>
          <Text style={styles.tabText}>{tr("Ta tonalité, position 1 · avec un tour guidé")}</Text>
        </View>
      </View>
    </View>,
  ];

  const landscape = width > height;
  return (
    <Modal visible={visible} animationType="fade" onRequestClose={() => finish(false)} supportedOrientations={["portrait", "landscape"]}>
      <View style={[styles.screen, { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.md, paddingLeft: insets.left, paddingRight: insets.right }]} testID="onboarding">
        <View style={styles.top}>
          {dots}
          {step < 3 ? (
            <Pressable testID="onboarding-skip" onPress={() => setStep(3)} hitSlop={8}>
              <Text style={styles.skip}>{tr("Passer")}</Text>
            </Pressable>
          ) : (
            <Pressable testID="onboarding-later" onPress={() => finish(false)} hitSlop={8}>
              <Text style={styles.skip}>{tr("Plus tard")}</Text>
            </Pressable>
          )}
        </View>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.scroll, landscape && styles.scrollLand]} showsVerticalScrollIndicator={false}>
          {pages[step]}
        </ScrollView>
        <View style={[styles.bottom, landscape && styles.scrollLand]}>
          {step > 0 ? (
            <Pressable testID="onboarding-back" onPress={() => setStep(step - 1)} style={({ pressed }) => [styles.btn, styles.btnBack, pressed && styles.pressed]}>
              <Text style={styles.btnText}>{tr("Retour")}</Text>
            </Pressable>
          ) : null}
          <Pressable
            testID="onboarding-next"
            onPress={() => (step < 3 ? setStep(step + 1) : finish(true))}
            style={({ pressed }) => [styles.btn, styles.btnMain, pressed && styles.pressed]}
          >
            <Text style={[styles.btnText, styles.btnMainText]}>{step === 0 ? tr("Commencer") : step < 3 ? tr("Continuer") : tr("C’est parti")}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const KEY = 36; // a key of the circle

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.surface },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: spacing.lg, minHeight: 44 },
  dots: { flexDirection: "row", gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: c.borderStrong },
  dotOn: { width: 22, backgroundColor: c.brandPrimary },
  skip: { fontFamily: fonts.text, fontSize: 15, color: c.onSurfaceTertiary, padding: 6 },
  scroll: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.lg },
  scrollLand: { width: "100%", maxWidth: 560, alignSelf: "center" },
  page: { gap: 14 },
  logo: { width: 112, height: 112, alignSelf: "center", marginBottom: spacing.sm },
  h1: { fontFamily: fonts.display, fontSize: 30, lineHeight: 34, fontWeight: "700", color: c.onSurface },
  lead: { fontFamily: fonts.text, fontSize: 16, lineHeight: 24, color: c.onSurfaceSecondary },
  label: { fontFamily: fonts.text, fontSize: 13, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase", color: c.textSecondary, marginTop: spacing.md },
  listRow: { flexDirection: "row", gap: 14, alignItems: "center" },
  num: { width: 32, height: 32, borderRadius: 16, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center" },
  numText: { fontFamily: fonts.text, fontSize: 14, fontWeight: "700", color: c.onSurface },
  listText: { fontFamily: fonts.text, fontSize: 16, color: c.onSurface },
  roles: { gap: 10, marginTop: spacing.sm },
  role: { flexDirection: "row", gap: 12, alignItems: "center", padding: 12, borderRadius: 12, backgroundColor: c.surfaceSecondary },
  roleDot: { width: 24, height: 24, borderRadius: 12 },
  roleText: { flex: 1, fontFamily: fonts.text, fontSize: 15, color: c.onSurface },
  bold: { fontWeight: "700" },
  note: { fontFamily: fonts.text, fontSize: 13, lineHeight: 19, color: c.textSecondary },
  tabCard: { flexDirection: "row", gap: 14, padding: 14, borderRadius: 18, backgroundColor: c.surfaceSecondary, borderWidth: 1, borderColor: c.border, alignItems: "center" },
  tabIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center" },
  tabTitle: { fontFamily: fonts.display, fontSize: 17, fontWeight: "700", color: c.onSurface },
  tabText: { fontFamily: fonts.text, fontSize: 14, lineHeight: 20, color: c.onSurfaceSecondary },
  tip: { flexDirection: "row", gap: 10, alignItems: "center", padding: 12, borderRadius: 14, borderWidth: 1, borderStyle: "dashed", borderColor: c.borderStrong },
  iCircle: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: c.onSurface, alignItems: "center", justifyContent: "center" },
  iText: { fontFamily: fonts.display, fontSize: 14, fontWeight: "700", color: c.onSurface },
  tipText: { flex: 1, fontFamily: fonts.text, fontSize: 13, lineHeight: 19, color: c.onSurfaceSecondary },
  circle: { alignSelf: "center", borderWidth: 1, borderColor: c.border, backgroundColor: c.faint, marginVertical: spacing.xs },
  circleMid: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  circleMidText: { fontFamily: fonts.text, fontSize: 11, fontWeight: "700", letterSpacing: 0.6, textTransform: "uppercase", color: c.onSurfaceTertiary },
  circleMidArrow: { fontSize: 15, color: c.brandText, marginBottom: 2 },
  key: { position: "absolute", width: KEY, height: KEY, borderRadius: KEY / 2, backgroundColor: c.surfaceSecondary, alignItems: "center", justifyContent: "center" },
  keyOn: { backgroundColor: c.amberTint, borderWidth: 2, borderColor: c.brandPrimary },
  keyText: { fontFamily: fonts.text, fontSize: 14, fontWeight: "700", color: c.onSurface },
  keyTextOn: { color: c.brandText },
  bottom: { flexDirection: "row", gap: 10, paddingHorizontal: spacing.lg },
  btn: { height: 54, borderRadius: 27, alignItems: "center", justifyContent: "center", paddingHorizontal: 20 },
  btnBack: { width: 110, backgroundColor: c.surfaceTertiary },
  btnMain: { flex: 1, backgroundColor: c.brandPrimary },
  btnText: { fontFamily: fonts.text, fontSize: 16, fontWeight: "700", color: c.onSurface },
  btnMainText: { color: c.onBrandPrimary, fontSize: 17 },
  pressed: { opacity: 0.85 },
}));
