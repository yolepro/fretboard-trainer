/**
 * The guided tour (aide): 7 bubbles over the first exercise opened after the welcome screens (SHARED « tourPending »),
 * or again from Réglages › Aide.
 *
 * Each step first lights up the part of the screen it explains — the dimmed screen opens on it, framed in orange — and
 * the very buttons it is about blink twice, as if pressed; then its bubble shows, by that part and pointing at it. The
 * parts are the views the screens mark with tourRef (tourTargets), measured when the step comes; a step whose part is
 * not on this screen (the backing: no Rythmique button here) shows its bubble in the middle. The landscape step first
 * asks to turn the phone (a phone that turns) and only goes on once it is turned. « Passer le tour » at any time.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Image, Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GROOVES } from "@/src/audio/groove";
import { tourNode, type TourTarget } from "@/src/help/tourTargets";
import type { ScrollViewRef, ViewRef } from "@/src/types/refs";
import { tr } from "@/src/i18n";
import { requestOpen, type Recent } from "@/src/resume";
import { useFocusEffect, useRouter } from "expo-router";
import { SHARED, usePref } from "@/src/prefs";
import { fonts, makeStyles, spacing, useTheme } from "@/src/theme";

/** `lit`: the part opened in the dim (all of them, framed together); `blink`: the buttons that blink in it. */
/** `ex`: the exercise the step is shown on — the fingering « scale », « impro » (Improviser) for the backing (its Rythmique button), « home » (the Accueil) for Réglages (its gear). */
type Ex = "scale" | "impro" | "home";
/** `whole`: no frame, no blink — the whole screen shown as it is (the landscape step), the bubble in the middle. */
type Step = { ex: Ex; lit: TourTarget[]; blink: TourTarget[]; title: string; body: string[]; rotate?: boolean; whole?: boolean };
type Rect = { x: number; y: number; w: number; h: number };

const steps = (): Step[] => [
  {
    ex: "scale",
    lit: ["title"],
    blink: ["theory-i"],
    title: tr("La théorie, d’un geste"),
    body: [tr("Touche le titre ou son petit i : ce que tu travailles, la théorie qui va avec, et comment t’y prendre.")],
  },
  {
    ex: "scale",
    lit: ["neck"],
    blink: ["pos-prev", "pos-next"],
    title: tr("Les positions"),
    body: [
      tr("À quoi ça sert : une gamme couvre tout le manche. On l’apprend par zones de 4 à 5 cases, où la main ne bouge pas : un doigt par case. Il en faut 5 pour couvrir le manche."),
      tr("Comment ça marche : la zone éclairée est la position. Les flèches ‹ › passent à la voisine ; la tonique (en rouge) sert de repère. « 1/2 » : la même position existe aussi une octave plus haut ; « 2/2 » la montre."),
      tr("Touche une note pour l’entendre."),
    ],
  },
  {
    ex: "scale",
    lit: [],
    blink: [],
    whole: true,
    rotate: true,
    title: tr("Le mode paysage"),
    body: [tr("En paysage, le manche s’affiche presque entier avec la partition dessous : idéal pour jouer guitare en main. Tout se commande depuis le haut : tonalité, tempo, lecture. Le bouton aux curseurs ouvre la fiche de l’exercice et ses réglages.")],
  },
  {
    ex: "scale",
    lit: ["tempo"],
    blink: ["tempo"],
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
    ex: "impro",
    lit: ["groove"],
    blink: ["groove"],
    title: tr("L’accompagnement"),
    body: [
      tr("Dans les exercices d’harmonie et dans Improviser (ici, Sur une cadence), la rythmique, choisie dans le panneau du tempo, décide qui joue avec toi :"),
      `${GROOVES.filter((g) => g.id !== "none").map((g) => tr(g.name)).join(" · ")}.`,
      tr("Chaque style a sa basse et sa batterie ; la Valse se compte à 3 temps, la Ballade en 12/8."),
      tr("Sans rythmique · les accords seuls, pour entendre l’harmonie."),
      tr("Il suit le tempo et les accords de l’exercice ; la guitare d’accompagnement se coupe pour laisser la place à la tienne."),
    ],
  },
  {
    ex: "impro",
    lit: ["playbar"],
    blink: ["loop", "play"],
    title: tr("Lecture et boucle"),
    body: [tr("Le gros bouton lance et arrête. La boucle rejoue l’exercice sans fin : idéal pour travailler en continu."), tr("L’exercice se souvient de tes derniers choix : tempo, position, rythmique.")],
  },
  {
    ex: "home",
    lit: ["home-gear"],
    blink: ["home-gear"],
    title: tr("Tout se règle une fois, dans Réglages"),
    body: [
      tr("C’est ici, en haut de l’Accueil : la roue dentée ouvre Réglages."),
      tr("Exercices · la tonalité de travail, le tempo de départ, le métronome au départ, le décompte, le sens du médiator, les explications sous le manche."),
      tr("Audio · le volume, et le mixage : guitare, accompagnement, métronome."),
      tr("Étiquettes · les noms des notes, les degrés ou les doigtés."),
      tr("Notation · les accords en jazz (C∆7) ou en classique (Cmaj7)."),
      tr("Aide · revoir l’accueil et ce tour."),
    ],
  },
];

const PAD = 6; // room around the lit part
const BUBBLE_ROOM = 190; // under this, the bubble does not fit above / below the lit part: it goes in the middle

// The step survives the change of exercise (the tour is mounted again on the other one).
const saved = { k: 0, live: false };
const EX_OPEN: Record<Exclude<Ex, "home">, Recent> = {
  scale: { tab: "doigte", id: "scale", name: "Montée & descente de gamme" },
  impro: { tab: "improviser", id: "cadence", name: "Sur une cadence" }, // FS-87: the Improviser tab
};

/**
 * The tour on the Accueil. This tab stays mounted behind the others: its tour is there only while the Accueil is on
 * screen and the tour has reached it, so that it never opens a second one over an exercise.
 */
export function HomeTour() {
  const [here, setHere] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setHere(saved.live && steps()[saved.k]?.ex === "home");
      return () => setHere(false);
    }, []),
  );
  return here ? <Tour on="home" /> : null;
}

/** A text longer than its bubble scrolls down by itself after 2 s, slowly (FS-99); touching or scrolling it stops that. */
function ReadThrough({ children }: { children: React.ReactNode }) {
  const ref = useRef<ScrollViewRef>(null);
  const [view, setView] = useState(0);
  const [content, setContent] = useState(0);
  const y = useRef(0);
  const stopped = useRef(false);
  const hidden = view > 0 ? Math.round(content - view) : 0;
  useEffect(() => {
    if (hidden <= 4) return;
    let every: ReturnType<typeof setInterval> | null = null;
    let alive = true;
    const wait = setTimeout(async () => {
      if (await AccessibilityInfo.isReduceMotionEnabled().catch(() => false)) return;
      if (!alive) return;
      every = setInterval(() => {
        if (stopped.current || y.current >= hidden) return void (every && clearInterval(every));
        y.current = Math.min(hidden, y.current + 1);
        ref.current?.scrollTo({ y: y.current, animated: false });
      }, 40);
    }, 2000);
    return () => {
      alive = false;
      clearTimeout(wait);
      if (every) clearInterval(every);
    };
  }, [hidden]);
  return (
    <ScrollView
      ref={ref}
      testID="tour-text"
      style={{ flexGrow: 0, flexShrink: 1 }}
      persistentScrollbar
      onLayout={(e) => setView(e.nativeEvent.layout.height)}
      onContentSizeChange={(_, h) => setContent(h)}
      onTouchStart={() => (stopped.current = true)}
      onScroll={(e) => {
        if (Math.abs(e.nativeEvent.contentOffset.y - y.current) > 12) stopped.current = true; // scrolled by hand (mouse wheel)
      }}
      scrollEventThrottle={32}
    >
      {children}
    </ScrollView>
  );
}

export function Tour({ on }: { on: Ex }) {
  const [pending, setPending] = usePref(SHARED, "tourPending", false);
  const router = useRouter();
  const [k, setK] = useState(() => (saved.live ? saved.k : 0)); // mounted again on the other exercise: same step
  const [ready, setReady] = useState(false); // the welcome screens' modal is gone (two modals at once fail on iOS)
  const [rect, setRect] = useState<Rect | null>(null);
  const [blinks, setBlinks] = useState<Rect[]>([]);
  const [shown, setShown] = useState(false); // the bubble (after the lighting up)
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const all = steps();
  const s = all[Math.min(k, all.length - 1)];
  const turn = !!s.rotate && !landscape; // waiting for the phone to be turned
  const away = s.ex !== on; // the step is on the other exercise: open it (this tour is mounted again there)
  useEffect(() => {
    if (!ready) return; // not before the step is restored (the first render of a new mount is still on step 1)
    saved.k = k;
    if (pending && ready && away) {
      if (s.ex !== "home") requestOpen(EX_OPEN[s.ex]);
      // An improvisation is over the tabs: back to them first, else a second set of tabs would open over it.
      if (router.canDismiss()) router.dismissAll();
      router.navigate((s.ex === "home" ? "/" : `/${EX_OPEN[s.ex].tab}`) as never); // the other exercise may be in another tab
    }
  }, [pending, ready, away, k, s.ex]);

  // The lit part, animated: from the whole screen to the part, then from part to part.
  const ax = useRef(new Animated.Value(0)).current;
  const ay = useRef(new Animated.Value(0)).current;
  const aw = useRef(new Animated.Value(width)).current;
  const ah = useRef(new Animated.Value(height)).current;
  const glow = useRef(new Animated.Value(0)).current;
  const blink = useRef(new Animated.Value(0)).current;
  const bubbleA = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const wasLandscape = useRef(landscape);

  useEffect(() => {
    if (!pending) {
      setReady(false);
      return;
    }
    // A new tour starts at 1; the same tour, mounted again on the other exercise, goes on where it was.
    setK(saved.live ? saved.k : 0);
    saved.live = true;
    ax.setValue(0);
    ay.setValue(0);
    aw.setValue(width);
    ah.setValue(height);
    const t = setTimeout(() => setReady(true), 450);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending]);

  /** The window rects of these parts (those on this screen), all together. */
  const measure = (names: TourTarget[], done: (rs: Rect[]) => void) => {
    const nodes = names.map((n) => tourNode(n)).filter((n): n is ViewRef => !!n);
    if (!nodes.length) return done([]);
    const rs: Rect[] = [];
    let left = nodes.length;
    nodes.forEach((node) =>
      node.measureInWindow((x, y, w, h) => {
        if (w > 0 && h > 0) rs.push({ x, y, w, h });
        if (--left === 0) done(rs);
      }),
    );
  };
  const union = (rs: Rect[]): Rect | null => {
    if (!rs.length) return null;
    const x = Math.min(...rs.map((r) => r.x));
    const y = Math.min(...rs.map((r) => r.y));
    return { x, y, w: Math.max(...rs.map((r) => r.x + r.w)) - x, h: Math.max(...rs.map((r) => r.y + r.h)) - y };
  };

  // Each step: measure its part, light it up (the dim opens on it, the ring pulses), then show the bubble.
  useEffect(() => {
    if (!pending || !ready || away) return;
    setShown(false);
    bubbleA.setValue(0);
    glow.setValue(0);
    blink.setValue(0);
    setBlinks([]);
    if (turn) {
      setRect(null);
      return;
    }
    let alive = true;
    const turned = wasLandscape.current !== landscape;
    wasLandscape.current = landscape;
    const go = (litRects: Rect[], blinkRects: Rect[]) => {
      if (!alive) return;
      const r = union(litRects);
      // Nothing to light on this screen: the dim closes on the middle, the bubble goes there. The whole screen: the dim
      // opens out of it, no frame; the bubble in the middle.
      const x = s.whole ? 0 : r ? Math.max(0, r.x - PAD) : width / 2;
      const y = s.whole ? 0 : r ? Math.max(0, r.y - PAD) : height / 2;
      const lit = s.whole ? { x, y, w: width, h: height } : r ? { x, y, w: Math.min(width - x, r.w + 2 * PAD), h: Math.min(height - y, r.h + 2 * PAD) } : { x, y, w: 0, h: 0 };
      setRect(r && !s.whole ? lit : null);
      setBlinks(blinkRects);
      const move = (v: typeof ax, to: number) => Animated.timing(v, { toValue: to, duration: 340, easing: Easing.out(Easing.cubic), useNativeDriver: false });
      const flash = (to: number) => Animated.timing(blink, { toValue: to, duration: 160, easing: Easing.inOut(Easing.quad), useNativeDriver: false });
      // The frame comes, then the buttons blink twice (on, off, on, off), as if pressed.
      Animated.sequence([
        Animated.parallel([move(ax, lit.x), move(ay, lit.y), move(aw, lit.w), move(ah, lit.h), Animated.timing(glow, { toValue: r && !s.whole ? 1 : 0, duration: 340, useNativeDriver: false })]),
        ...(blinkRects.length ? [flash(1), flash(0), Animated.delay(60), flash(1), flash(0)] : []),
      ]).start(() => {
        if (!alive) return;
        setShown(true);
        Animated.timing(bubbleA, { toValue: 1, duration: 200, useNativeDriver: true }).start();
      });
    };
    // After a turn, the screen lays itself out again first.
    const t = setTimeout(() => measure(s.lit, (litRects) => measure(s.blink, (blinkRects) => go(litRects, blinkRects))), turned ? 420 : 80);
    return () => {
      alive = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, ready, away, k, turn, width, height]);

  // The phone that turns, while waiting for the turn.
  useEffect(() => {
    if (!turn) return;
    spin.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(350),
        Animated.timing(spin, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
        Animated.delay(650),
        Animated.timing(spin, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [turn, spin]);

  if (!pending || !ready || away) return null;
  const end = () => {
    saved.live = false;
    saved.k = 0;
    setPending(false);
  };
  const last = k === all.length - 1;
  const next = () => (last ? end() : setK(k + 1));
  const prev = () => setK(Math.max(0, k - 1));

  // The bubble: under the lit part when there is room, else over it, else in the middle.
  const bubbleLeft = landscape ? width * 0.18 : spacing.lg;
  const bubbleW = width - 2 * bubbleLeft;
  let place: object = { top: Math.max(insets.top + 16, height * 0.12), maxHeight: height * 0.76 };
  let arrow: "up" | "down" | null = null;
  if (rect) {
    const below = height - (rect.y + rect.h) - insets.bottom - 16;
    const above = rect.y - insets.top - 16;
    if (below >= BUBBLE_ROOM && below >= above) {
      place = { top: rect.y + rect.h + 14, maxHeight: below - 14 };
      arrow = "up";
    } else if (above >= BUBBLE_ROOM) {
      place = { bottom: height - rect.y + 14, maxHeight: above - 14 };
      arrow = "down";
    }
  }
  const arrowLeft = rect ? Math.min(bubbleW - 36, Math.max(20, rect.x + rect.w / 2 - bubbleLeft - 8)) : 0;

  const dim = colors.tourDim;
  const bottomTop = Animated.add(ay, ah);
  const rightLeft = Animated.add(ax, aw);
  return (
    <Modal visible transparent animationType="fade" supportedOrientations={["portrait", "landscape", "landscape-left", "landscape-right"]} onRequestClose={end}>
      <View style={styles.overlay} testID="tour">
        {turn ? (
          // The landscape step: turn the phone first.
          <View style={[styles.full, styles.turn, { backgroundColor: dim }]} testID="tour-rotate">
            <Animated.View style={{ transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "-90deg"] }) }] }}>
              <View style={[styles.phone, { borderColor: colors.brandPrimary }]}>
                <View style={[styles.phoneNotch, { backgroundColor: colors.brandPrimary }]} />
              </View>
            </Animated.View>
            <Text style={styles.turnTitle}>{tr("Tourne ton téléphone")}</Text>
            <Text style={styles.turnText}>{tr("Le tour continue en paysage.")}</Text>
            <View style={styles.turnActions}>
              <Pressable testID="tour-skip" onPress={prev} hitSlop={8}>
                <Text style={styles.turnLink}>{tr("Précédent")}</Text>
              </Pressable>
              <Pressable testID="tour-turn-skip" onPress={next} hitSlop={8}>
                <Text style={styles.turnLink}>{tr("Continuer sans tourner")}</Text>
              </Pressable>
            </View>
            <Pressable testID="tour-quit" onPress={end} hitSlop={8}>
              <Text style={styles.turnQuit}>{tr("Passer le tour")}</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {/* The dim, around the lit part. */}
            <Animated.View style={[styles.dimPart, { backgroundColor: dim, left: 0, right: 0, top: 0, height: ay }]} />
            <Animated.View style={[styles.dimPart, { backgroundColor: dim, left: 0, right: 0, top: bottomTop, bottom: 0 }]} />
            <Animated.View style={[styles.dimPart, { backgroundColor: dim, left: 0, top: ay, height: ah, width: ax }]} />
            <Animated.View style={[styles.dimPart, { backgroundColor: dim, left: rightLeft, right: 0, top: ay, height: ah }]} />
            <Animated.View pointerEvents="none" testID="tour-ring" style={[styles.ring, { borderColor: colors.brandPrimary, shadowColor: colors.brandPrimary, left: ax, top: ay, width: aw, height: ah, opacity: glow }]} />
            {/* The buttons the step is about: lit and grown a little, twice. */}
            {blinks.map((b, i) => (
              <Animated.View
                key={i}
                pointerEvents="none"
                style={[
                  styles.blink,
                  {
                    left: b.x - 3,
                    top: b.y - 3,
                    width: b.w + 6,
                    height: b.h + 6,
                    borderRadius: Math.min(b.h + 6, b.w + 6) / 2,
                    borderColor: colors.brandPrimary,
                    backgroundColor: colors.brandPrimary + "59",
                    shadowColor: colors.brandPrimary,
                    opacity: blink,
                    transform: [{ scale: blink.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) }],
                  },
                ]}
              />
            ))}
            {shown ? (
              <Animated.View
                style={[
                  styles.bubble,
                  { left: bubbleLeft, width: bubbleW },
                  place,
                  { opacity: bubbleA, transform: [{ translateY: bubbleA.interpolate({ inputRange: [0, 1], outputRange: [arrow === "down" ? -8 : 8, 0] }) }] },
                ]}
              >
                {arrow === "up" ? <View style={[styles.arrow, { top: -8, left: arrowLeft }]} /> : null}
                {arrow === "down" ? <View style={[styles.arrow, { bottom: -8, left: arrowLeft }]} /> : null}
                <View style={styles.kickerRow}>
                  <Image source={require("@/assets/images/logo.png")} style={styles.logo} />
                  <Text style={styles.kicker}>{tr("Tour guidé · {n} / {m}", { n: k + 1, m: all.length })}</Text>
                </View>
                <Text style={styles.title}>{s.title}</Text>
                <ReadThrough key={k}>
                  <View style={{ gap: 6 }}>
                    {s.body.map((line, i) => (
                      <Text key={i} style={styles.body}>
                        {line}
                      </Text>
                    ))}
                  </View>
                </ReadThrough>
                <View style={styles.actions}>
                  <Pressable testID="tour-skip" onPress={k > 0 ? prev : end} hitSlop={8}>
                    <Text style={styles.skip}>{k > 0 ? tr("Précédent") : tr("Passer le tour")}</Text>
                  </Pressable>
                  <Pressable testID="tour-next" onPress={next} style={({ pressed }) => [styles.next, last && { backgroundColor: colors.brandPrimary }, pressed && { opacity: 0.85 }]}>
                    <Text style={[styles.nextText, last && { color: colors.onBrandPrimary }]}>{last ? tr("À toi de jouer") : tr("Suivant")}</Text>
                  </Pressable>
                </View>
                {k > 0 && !last ? (
                  <Pressable testID="tour-quit" onPress={end} hitSlop={8} style={{ alignSelf: "center" }}>
                    <Text style={styles.quit}>{tr("Passer le tour")}</Text>
                  </Pressable>
                ) : null}
              </Animated.View>
            ) : null}
          </>
        )}
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((c) => ({
  overlay: { flex: 1 },
  full: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 },
  turn: { alignItems: "center", justifyContent: "center", padding: spacing.xl, gap: spacing.lg },
  dimPart: { position: "absolute" },
  blink: { position: "absolute", borderWidth: 2.5, shadowOpacity: 1, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } },
  ring: { position: "absolute", borderWidth: 2.5, borderRadius: 14, shadowOpacity: 0.9, shadowRadius: 12, shadowOffset: { width: 0, height: 0 } },
  bubble: { position: "absolute", borderRadius: 20, backgroundColor: "#F4F4F5", padding: 18, paddingBottom: 12, gap: 8 },
  arrow: { position: "absolute", width: 16, height: 16, backgroundColor: "#F4F4F5", transform: [{ rotate: "45deg" }] },
  kickerRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  logo: { width: 26, height: 26 },
  kicker: { fontFamily: fonts.text, fontSize: 12, fontWeight: "700", letterSpacing: 0.8, textTransform: "uppercase", color: "#92400E" },
  title: { fontFamily: fonts.display, fontSize: 20, fontWeight: "700", color: "#101114" },
  body: { fontFamily: fonts.text, fontSize: 14, lineHeight: 21, color: "#18181B" },
  actions: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 6 },
  skip: { fontFamily: fonts.text, fontSize: 15, color: "#52525B", padding: 6 },
  next: { paddingHorizontal: 20, paddingVertical: 11, borderRadius: 22, backgroundColor: "#101114" },
  nextText: { fontFamily: fonts.text, fontSize: 15, fontWeight: "700", color: "#F4F4F5" },
  quit: { fontFamily: fonts.text, fontSize: 13, color: "#71717A", padding: 4 },
  phone: { width: 58, height: 100, borderRadius: 12, borderWidth: 3, alignItems: "center", paddingTop: 6 },
  phoneNotch: { width: 18, height: 4, borderRadius: 2 },
  turnTitle: { fontFamily: fonts.display, fontSize: 22, fontWeight: "700", color: c.onTourDim, textAlign: "center" },
  turnText: { fontFamily: fonts.text, fontSize: 15, color: c.onTourDimSoft, textAlign: "center" },
  turnActions: { flexDirection: "row", gap: spacing.xl, marginTop: spacing.sm },
  turnLink: { fontFamily: fonts.text, fontSize: 15, fontWeight: "600", color: c.onTourDim, padding: 6 },
  turnQuit: { fontFamily: fonts.text, fontSize: 13, color: c.onTourDimMuted, padding: 4 },
}));
