/**
 * The guided tour (aide): 8 bubbles over the first exercise opened after the welcome screens (SHARED « tourPending »),
 * or again from Réglages › Aide. Each bubble sits by the part of the screen it explains — the header, the neck, the
 * play bar, the tab bar — and points at it. « Passer le tour » at any time.
 */
import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { tr } from "@/src/i18n";
import { SHARED, usePref } from "@/src/prefs";
import { fonts, makeStyles, spacing } from "@/src/theme";

type Where = "header" | "neck" | "bar" | "tabs" | "center";
type Step = { where: Where; title: string; body: string[] };

const steps = (): Step[] => [
  {
    where: "header",
    title: tr("La théorie, d’un geste"),
    body: [tr("Touche le titre ou son petit i : ce que tu travailles, la théorie qui va avec, et comment t’y prendre.")],
  },
  {
    where: "header",
    title: tr("Les explications à l’écran"),
    body: [tr("Le bouton i, en haut à droite, affiche ou cache les explications sous le manche : légendes des couleurs, doigtés, médiator. Ton choix vaut pour tous les exercices.")],
  },
  {
    where: "neck",
    title: tr("Les positions"),
    body: [
      tr("À quoi ça sert : une gamme couvre tout le manche. On l’apprend par zones de 4 à 5 cases, où la main ne bouge pas : un doigt par case. Il en faut 5 pour couvrir le manche."),
      tr("Comment ça marche : la zone éclairée est la position. Les flèches ‹ › passent à la voisine ; la tonique (en rouge) sert de repère. « 1/2 » : deux doigtés possibles quand la position déborde d’une case."),
      tr("Touche une note pour l’entendre."),
    ],
  },
  {
    where: "center",
    title: tr("Tourne ton téléphone"),
    body: [tr("En paysage, le manche s’affiche presque entier avec la partition dessous : idéal pour jouer guitare en main. Tout se commande depuis le haut : tonalité, i, tempo, lecture. Là, le i ouvre la fiche de l’exercice et ses réglages.")],
  },
  {
    where: "bar",
    title: tr("Tempo, décompte, métronome"),
    body: [
      tr("Touche le tempo pour l’ouvrir :"),
      tr("Tempo · de 40 à 220 à la noire. Commence lent : la vitesse vient de la régularité."),
      tr("Décompte · 1 ou 2 mesures de clics avant de jouer, le temps de placer ta main."),
      tr("Métronome · un clic sur chaque temps, fort sur le premier."),
      tr("Entraîneur de vitesse · le tempo monte tout seul à chaque tour réussi."),
    ],
  },
  {
    where: "bar",
    title: tr("L’accompagnement"),
    body: [
      tr("Dans les exercices d’harmonie et d’impro, le bouton Rythmique choisit qui joue avec toi :"),
      tr("Jazz · walking bass, batterie swing, guitare en comping."),
      tr("Rock · basse en croches, batterie binaire."),
      tr("Nappe · un fond tenu, pour entendre l’harmonie sans rythme."),
      tr("Il suit le tempo et les accords de l’exercice ; la guitare d’accompagnement se coupe pour laisser la place à la tienne."),
    ],
  },
  {
    where: "bar",
    title: tr("Lecture et boucle"),
    body: [tr("Le gros bouton lance et arrête. La boucle rejoue l’exercice sans fin : idéal pour travailler en continu."), tr("L’exercice se souvient de tes derniers choix : tempo, position, rythmique.")],
  },
  {
    where: "tabs",
    title: tr("Tout se règle une fois, dans Réglages"),
    body: [
      tr("Exercices · la tonalité de travail, le tempo et la rythmique de départ, le métronome au départ, le décompte, le sens du médiator."),
      tr("Audio · le volume, et le mixage : guitare, accompagnement, métronome."),
      tr("Étiquettes · les noms des notes, les degrés ou les doigtés."),
      tr("Notation · les accords en jazz (C∆7) ou en classique (Cmaj7)."),
      tr("Aide · revoir l’accueil et ce tour."),
    ],
  },
];

export function Tour() {
  const [pending, setPending] = usePref(SHARED, "tourPending", false);
  const [k, setK] = useState(0);
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  useEffect(() => {
    if (pending) setK(0);
  }, [pending]);
  if (!pending) return null;
  const all = steps();
  const s = all[Math.min(k, all.length - 1)];
  const end = () => setPending(false);
  const where: Where = landscape ? "center" : s.where;
  const place =
    where === "header"
      ? { top: insets.top + 116 }
      : where === "neck"
        ? { top: Math.round(height * 0.42) }
        : where === "bar"
          ? { bottom: insets.bottom + 110 }
          : where === "tabs"
            ? { bottom: insets.bottom + 92 }
            : { top: Math.max(insets.top + 16, height * 0.12) };
  const arrowUp = where === "header" || where === "neck";
  const arrowDown = where === "bar" || where === "tabs";
  return (
    <View style={styles.overlay} testID="tour">
      <Pressable style={styles.dim} onPress={() => undefined} accessible={false} />
      <View style={[styles.bubble, place, landscape && styles.bubbleLand, { maxHeight: height * (landscape ? 0.8 : 0.62) }]}>
        {arrowUp ? <View style={[styles.arrow, styles.arrowUp]} /> : null}
        {arrowDown ? <View style={[styles.arrow, styles.arrowDown, where === "tabs" && styles.arrowRight]} /> : null}
        <Text style={styles.kicker}>{tr("Tour guidé · {n} / {m}", { n: k + 1, m: all.length })}</Text>
        <Text style={styles.title}>{s.title}</Text>
        <ScrollView style={{ flexGrow: 0 }} showsVerticalScrollIndicator={false}>
          <View style={{ gap: 6 }}>
            {s.body.map((line, i) => (
              <Text key={i} style={styles.body}>
                {line}
              </Text>
            ))}
          </View>
        </ScrollView>
        <View style={styles.actions}>
          <Pressable testID="tour-skip" onPress={k > 0 ? () => setK(k - 1) : end} hitSlop={8}>
            <Text style={styles.skip}>{k > 0 ? tr("Précédent") : tr("Passer le tour")}</Text>
          </Pressable>
          <Pressable testID="tour-next" onPress={() => (k < all.length - 1 ? setK(k + 1) : end())} style={({ pressed }) => [styles.next, k === all.length - 1 && styles.nextLast, pressed && { opacity: 0.85 }]}>
            <Text style={[styles.nextText, k === all.length - 1 && styles.nextLastText]}>{k < all.length - 1 ? tr("Suivant") : tr("À toi de jouer")}</Text>
          </Pressable>
        </View>
        {k > 0 && k < all.length - 1 ? (
          <Pressable testID="tour-quit" onPress={end} hitSlop={8} style={{ alignSelf: "center" }}>
            <Text style={styles.quit}>{tr("Passer le tour")}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  overlay: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, zIndex: 50, elevation: 50 },
  dim: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "rgba(8,9,11,0.72)" },
  bubble: { position: "absolute", left: spacing.lg, right: spacing.lg, borderRadius: 20, backgroundColor: "#F4F4F5", padding: 18, paddingBottom: 12, gap: 8 },
  bubbleLand: { left: "18%", right: "18%" },
  arrow: { position: "absolute", width: 16, height: 16, backgroundColor: "#F4F4F5", transform: [{ rotate: "45deg" }], left: "45%" },
  arrowUp: { top: -8 },
  arrowDown: { bottom: -8 },
  arrowRight: { left: undefined, right: 28 },
  kicker: { fontFamily: fonts.text, fontSize: 12, fontWeight: "700", letterSpacing: 0.8, textTransform: "uppercase", color: "#92400E" },
  title: { fontFamily: fonts.display, fontSize: 20, fontWeight: "700", color: "#101114" },
  body: { fontFamily: fonts.text, fontSize: 14, lineHeight: 21, color: "#18181B" },
  actions: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 6 },
  skip: { fontFamily: fonts.text, fontSize: 15, color: "#52525B", padding: 6 },
  next: { paddingHorizontal: 20, paddingVertical: 11, borderRadius: 22, backgroundColor: "#101114" },
  nextLast: { backgroundColor: c.brandPrimary },
  nextText: { fontFamily: fonts.text, fontSize: 15, fontWeight: "700", color: "#F4F4F5" },
  nextLastText: { color: c.onBrandPrimary },
  quit: { fontFamily: fonts.text, fontSize: 13, color: "#71717A", padding: 4 },
}));
