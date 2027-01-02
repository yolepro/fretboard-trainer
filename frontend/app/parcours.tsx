// Mon parcours (FS-110), par-dessus les onglets : choisir son niveau, voir les étapes, en ouvrir une, finir une étape.
import React, { useRef, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { CaretLeft, CaretRight, Check, CheckCircle, Trophy } from "phosphor-react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { StudioBackground } from "@/src/components/StudioBackground";
import { useTrack } from "@/src/audio/ambiance";
import { PATH, type PathLevel, type PathStep } from "@/src/path/levels";
import { Confetti, Party } from "@/src/path/Party";
import { LevelBars, StepDashes } from "@/src/path/parts";
import { countOf, finishedAt, levelAfter, levelById, levelOfStep, nextStep, seenOf, stepById, withNote } from "@/src/path/progress";
import { markStep, readPath, writePath } from "@/src/path/session";
import { W, t } from "@/src/path/texts";
import { usePathNav, usePathState } from "@/src/path/usePath";
import { goToTab } from "@/src/tabNav";
import { useSettings } from "@/src/settings";
import type { ScrollViewRef } from "@/src/types/refs";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

type Shown = { kind: "levels" } | { kind: "steps"; level: string } | { kind: "step" | "done"; step: PathStep } | { kind: "party"; level: string };

export default function PathScreen() {
  useTrack("defis"); // the same fast blues as the Défis
  useSettings(); // drawn again when the language changes
  const styles = useStyles();
  const tabsRow = useRef<ScrollViewRef>(null);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { launch } = usePathNav();
  const p = usePathState();
  const params = useLocalSearchParams<{ step?: string; view?: string }>();
  const [shown, setShown] = useState<Shown>(() => {
    const step = stepById(params.step);
    if (step) return { kind: params.view === "done" ? "done" : "step", step };
    const level = levelById(readPath().level);
    if (level && params.view === "party" && finishedAt(level, readPath())) return { kind: "party", level: level.id };
    return level && params.view !== "levels" ? { kind: "steps", level: level.id } : { kind: "levels" };
  });
  const [note, setNote] = useState("");

  const home = () => (router.canGoBack() ? router.back() : router.replace("/" as never));
  const pickLevel = (id: string) => {
    writePath({ ...readPath(), level: id });
    setShown({ kind: "steps", level: id });
  };
  const openStep = (step: PathStep) => setShown({ kind: "step", step });
  const back = () => {
    if (shown.kind === "step" || shown.kind === "done") setShown({ kind: "steps", level: levelOfStep(shown.step.id).id });
    else if (shown.kind === "party") setShown({ kind: "steps", level: shown.level });
    else home();
  };
  /** After a step: the next one, or the end of the level. */
  const goOn = (step: PathStep) => {
    const next = nextStep(levelOfStep(step.id), readPath(), step.id);
    setShown(next ? { kind: "step", step: next } : { kind: "done", step });
  };
  const keepNote = (step: PathStep) => {
    if (note.trim()) writePath(withNote(readPath(), step.id, note));
    setNote("");
  };

  const goalText = (s: PathStep) => {
    if (s.goal.kind === "tempo") return t(W.tempo, { n: s.goal.bpm });
    if (s.goal.kind === "game") return t(W.game);
    if (s.goal.kind === "see") return t(W.seen);
    if (s.goal.kind === "chords") {
      const k = seenOf(p, s.id).length;
      return t(k ? W.chordsSome : W.chords, { n: s.goal.n, k });
    }
    const k = Math.floor((p.ms[s.id] ?? 0) / 60000);
    return t(k ? W.minutesSome : W.minutes, { n: s.goal.n, k });
  };
  const tag = (s: PathStep) => (!s.open ? t(W.soon) : p.done[s.id] ? t(W.done) : s.goal.kind === "tempo" ? `Tempo ${s.goal.bpm}` : s.goal.kind === "minutes" ? `${s.goal.n} min` : s.goal.kind === "chords" ? t(W.chordsTag, { n: s.goal.n }) : "");
  const main = (id: string, label: string, onPress: () => void) => (
    <Pressable testID={id} onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.main, pressed && styles.pressed]}>
      <Text style={styles.mainText} numberOfLines={1} adjustsFontSizeToFit>
        {label}
      </Text>
    </Pressable>
  );
  const second = (id: string, label: string, onPress: () => void) => (
    <Pressable testID={id} onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.second, pressed && styles.pressed]}>
      <Text style={styles.secondText}>{label}</Text>
    </Pressable>
  );
  const header = (text: string, small = false) => (
    <View style={styles.header}>
      <Pressable testID="path-back" onPress={back} accessibilityRole="button" accessibilityLabel={t(W.back)} style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
        <CaretLeft size={20} color={colors.onSurface} weight="bold" />
      </Pressable>
      <Text style={small ? styles.crumb : styles.title}>{text}</Text>
    </View>
  );

  const levels = () => (
    <>
      {header(t(W.where))}
      <Text style={styles.lead}>{t(W.free)}</Text>
      {PATH.map((l) => {
        const c = countOf(l, p);
        const won = finishedAt(l, p) !== null;
        return (
          <Pressable
            key={l.id}
            testID={`path-level-${l.id}`}
            onPress={() => pickLevel(l.id)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.card, l.id === p.level && styles.cardOn, won && styles.won, pressed && styles.pressed]}
          >
            <LevelBars level={l.id} />
            <View style={styles.flex}>
              <Text style={styles.over}>{t(l.level)}</Text>
              <Text style={styles.cardTitle}>{t(l.name)}</Text>
              <Text style={styles.cardText}>{t(l.who)}</Text>
              <Text style={[styles.small, won && styles.tagDone]}>{won ? t(l.aside ? W.pathDone : W.finished) : t(c.done ? W.stepsDone : W.steps, { n: l.steps.length, done: c.done })}</Text>
            </View>
            {won ? <CheckCircle size={24} color={colors.success} weight="fill" /> : <CaretRight size={16} color={colors.onSurfaceTertiary} weight="bold" />}
          </Pressable>
        );
      })}
      <Text style={styles.small}>{t(W.credit)}</Text>
    </>
  );

  const steps = (id: string) => {
    const level = levelById(id)!;
    const next = nextStep(level, p);
    return (
      <>
        {header(t(W.title))}
        <ScrollView
          ref={tabsRow}
          horizontal
          showsHorizontalScrollIndicator={false}
          onContentSizeChange={() => PATH.findIndex((l) => l.id === id) >= 3 && tabsRow.current?.scrollToEnd({ animated: false })} // the level shown is in view
          style={styles.tabsScroll} contentContainerStyle={styles.tabs}>
          {PATH.map((l) => {
            const won = finishedAt(l, p) !== null;
            return (
              <Pressable
                key={l.id}
                testID={`path-tab-${l.id}`}
                onPress={() => pickLevel(l.id)}
                accessibilityRole="tab"
                accessibilityState={{ selected: l.id === id }}
                style={[styles.tab, won && styles.won, l.id === id && styles.tabOn]}
              >
                {won ? <Check size={13} color={colors.success} weight="bold" /> : null}
                <Text style={[styles.tabText, won && styles.tagDone, l.id === id && styles.tabTextOn]} numberOfLines={1}>
                  {t(l.level)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={styles.block}>
          <Text style={styles.levelName}>{t(level.name)}</Text>
          <Text style={styles.lead}>{t(level.goal)}</Text>
        </View>
        {finishedAt(level, p) ? (
          <Pressable testID="path-party" onPress={() => setShown({ kind: "party", level: id })} accessibilityRole="button" style={({ pressed }) => [styles.step, styles.stepWon, pressed && styles.pressed]}>
            <Trophy size={28} color={colors.brandText} weight="fill" />
            <View style={styles.flex}>
              <Text style={styles.stepTitle}>{t(level.aside ? W.pathDone : W.levelDone)}</Text>
              <Text style={styles.small}>{t(W.party)}</Text>
            </View>
            <CaretRight size={16} color={colors.onSurfaceTertiary} weight="bold" />
          </Pressable>
        ) : null}
        {level.steps.map((s, i) => {
          const done = !!p.done[s.id];
          const on = s === next;
          return (
            <Pressable
              key={s.id}
              testID={`path-step-${s.id}`}
              disabled={!s.open}
              onPress={() => openStep(s)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.step, on && styles.stepOn, pressed && styles.pressed]}
            >
              <View style={[styles.dot, done && styles.dotDone, on && styles.dotOn]}>
                {done ? <Check size={16} color={colors.surface} weight="bold" /> : <Text style={[styles.dotText, on && styles.dotTextOn]}>{i + 1}</Text>}
              </View>
              <View style={styles.flex}>
                <Text style={[styles.stepTitle, !s.open && styles.muted]}>{t(s.title)}</Text>
                <Text style={styles.small}>{t(s.where)}</Text>
              </View>
              <Text style={[styles.tag, done && styles.tagDone, on && styles.tagOn]}>{tag(s)}</Text>
            </Pressable>
          );
        })}
      </>
    );
  };

  const step = (s: PathStep) => {
    const level = levelOfStep(s.id);
    const done = !!p.done[s.id];
    return (
      <>
        {header(t(W.stepOf, { name: t(level.name), i: level.steps.indexOf(s) + 1, n: level.steps.length }), true)}
        <View style={styles.block}>
          <Text style={styles.big}>{t(s.title)}</Text>
          <Text style={styles.why}>{t(s.why)}</Text>
        </View>
        <View style={styles.block}>
          <Text style={styles.over}>{t(W.todo)}</Text>
          {s.todo.map((x, i) => (
            <View key={x.fr} style={styles.todo}>
              <Text style={styles.why}>{`${i + 1}.`}</Text>
              <Text style={[styles.why, styles.flex]}>{t(x)}</Text>
            </View>
          ))}
        </View>
        <View style={styles.facts}>
          {[
            [t(W.opens), t(s.where)],
            [t(W.doneAfter), goalText(s)],
          ].map(([a, b]) => (
            <View key={a} style={styles.fact}>
              <Text style={styles.small}>{a}</Text>
              <Text style={styles.factText}>{b}</Text>
            </View>
          ))}
        </View>
        {p.notes[s.id] ? (
          <View style={styles.facts}>
            <Text style={styles.small}>{t(W.yourNote)}</Text>
            <Text style={styles.why}>{p.notes[s.id]}</Text>
          </View>
        ) : null}
        <View style={styles.actions}>
          {main("path-start", t(done ? W.again : W.start), () => launch(s))}
          {done
            ? second("path-undo", t(W.undo), () => markStep(s.id, false))
            : second("path-skip", t(s.goal.kind === "see" ? W.ok : W.skip), () => {
                markStep(s.id, true);
                goOn(s);
              })}
        </View>
      </>
    );
  };

  const question = (s: PathStep) =>
    s.ask ? (
      <View style={styles.block}>
        <Text style={styles.cardTitle}>{t(W.found)}</Text>
        <TextInput
          testID="path-note"
          value={note}
          onChangeText={setNote}
          multiline
          placeholder={t(W.foundHint)}
          placeholderTextColor={colors.onSurfaceTertiary}
          accessibilityLabel={t(W.found)}
          style={styles.input}
        />
        <Text style={styles.small}>{t(W.foundSmall)}</Text>
      </View>
    ) : null;

  /** The level is finished: congratulations. `s`: the step just done, when one was. */
  const party = (level: PathLevel, s?: PathStep) => {
    const after = levelAfter(level);
    const leave = () => s && keepNote(s);
    return (
      <>
        <Party level={level} at={finishedAt(level, p)} all={PATH.every((l) => finishedAt(l, p))} />
        {s ? question(s) : null}
        <View style={styles.actions}>
          {after
            ? main("path-next-level", t(after.aside ? W.nextPath : W.nextLevel, { name: t(after.name) }), () => {
                leave();
                pickLevel(after.id);
              })
            : null}
          {second("path-stop", t(W.stop), () => {
            leave();
            goToTab(router, "index");
          })}
        </View>
      </>
    );
  };

  const end = (s: PathStep) => {
    const level = levelOfStep(s.id);
    const count = countOf(level, p);
    const next = nextStep(level, p, s.id);
    if (!next) return party(level, s);
    return (
      <>
        <View style={[styles.block, { paddingTop: spacing.xxl }]}>
          <View style={styles.check}>
            <Check size={30} color={colors.surface} weight="bold" />
          </View>
          <Text style={styles.big}>{t(W.stepDone)}</Text>
          <Text style={styles.why}>{t(s.title)}</Text>
        </View>
        <View style={styles.block}>
          <StepDashes {...count} />
          <Text style={styles.cardText}>{t(count.done > 1 ? W.count : W.count1, { level: t(level.name), ...count })}</Text>
        </View>
        {question(s)}
        <View style={styles.actions}>
          <View style={styles.facts}>
            <Text style={styles.small}>{t(W.then)}</Text>
            <Text style={styles.stepTitle}>{t(next.title)}</Text>
          </View>
          {main("path-next", t(W.nextStep), () => {
            keepNote(s);
            openStep(next);
          })}
          {second("path-stop", t(W.stop), () => {
            keepNote(s);
            goToTab(router, "index");
          })}
        </View>
      </>
    );
  };

  const won = shown.kind === "party" || (shown.kind === "done" && !nextStep(levelOfStep(shown.step.id), p, shown.step.id));

  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }]} testID="path-screen">
      <StudioBackground />
      <KeyboardAwareScrollView
        key={shown.kind === "steps" ? "steps" : shown.kind === "levels" ? "levels" : shown.kind === "party" ? "party" : `${shown.kind}-${shown.step.id}`} // each page from its top
        bottomOffset={spacing.xl}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + spacing.xl }]}
        showsVerticalScrollIndicator={false}
      >
        {shown.kind === "levels" ? levels() : shown.kind === "steps" ? steps(shown.level) : shown.kind === "party" ? party(levelById(shown.level)!) : shown.kind === "step" ? step(shown.step) : end(shown.step)}
      </KeyboardAwareScrollView>
      {won ? <Confetti /> : null}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.surface },
  flex: { flex: 1, minWidth: 0 },
  list: { flexGrow: 1, width: "100%", maxWidth: 560, alignSelf: "center", paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: spacing.md },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  back: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: c.surfaceSecondary },
  title: { flex: 1, fontFamily: fonts.display, fontSize: 24, fontWeight: "700", color: c.onSurface },
  crumb: { flex: 1, fontFamily: fonts.text, fontSize: 13, fontWeight: "600", color: c.onSurfaceSecondary },
  lead: { fontFamily: fonts.text, fontSize: 14, lineHeight: 20, color: c.onSurfaceSecondary },
  block: { gap: spacing.sm },
  card: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary },
  cardOn: { borderColor: c.brandPrimary },
  over: { fontFamily: fonts.display, fontSize: 13, fontWeight: "700", color: c.brandText },
  cardTitle: { fontFamily: fonts.display, fontSize: 18, fontWeight: "700", color: c.onSurface },
  cardText: { fontFamily: fonts.text, fontSize: 13, lineHeight: 18, color: c.onSurfaceSecondary },
  small: { fontFamily: fonts.text, fontSize: 12, lineHeight: 17, color: c.onSurfaceTertiary },
  tabsScroll: { flexGrow: 0, marginHorizontal: -spacing.lg },
  tabs: { flexDirection: "row", gap: 6, paddingHorizontal: spacing.lg },
  won: { borderColor: c.success },
  tab: { flexDirection: "row", gap: 5, height: 44, borderRadius: radius.pill, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary, alignItems: "center", justifyContent: "center", paddingHorizontal: 14 },
  tabOn: { borderColor: c.brandPrimary, backgroundColor: c.brandTertiary },
  tabText: { fontFamily: fonts.text, fontSize: 13, fontWeight: "600", color: c.onSurfaceSecondary },
  tabTextOn: { color: c.brandText },
  levelName: { fontFamily: fonts.display, fontSize: 20, fontWeight: "700", color: c.onSurface },
  step: { minHeight: 72, flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary },
  stepWon: { borderColor: c.amberTintBorder, backgroundColor: c.amberTint },
  stepOn: { borderColor: c.brandPrimary, backgroundColor: c.brandTertiary },
  dot: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: c.surfaceTertiary },
  dotDone: { backgroundColor: c.success },
  dotOn: { backgroundColor: c.brandPrimary },
  dotText: { fontFamily: fonts.display, fontSize: 15, fontWeight: "700", color: c.onSurfaceSecondary },
  dotTextOn: { color: c.onBrandPrimary },
  stepTitle: { fontFamily: fonts.display, fontSize: 15, fontWeight: "700", lineHeight: 19, color: c.onSurface },
  muted: { color: c.onSurfaceTertiary },
  tag: { fontFamily: fonts.text, fontSize: 12, fontWeight: "600", color: c.onSurfaceTertiary },
  tagDone: { color: c.success },
  tagOn: { color: c.brandText },
  big: { fontFamily: fonts.display, fontSize: 28, fontWeight: "700", lineHeight: 33, color: c.onSurface },
  why: { fontFamily: fonts.text, fontSize: 15, lineHeight: 22, color: c.onSurfaceSecondary },
  todo: { flexDirection: "row", gap: spacing.sm },
  facts: { gap: spacing.sm, paddingVertical: spacing.md, paddingHorizontal: spacing.lg, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary },
  fact: { gap: 1 },
  factText: { fontFamily: fonts.text, fontSize: 14, fontWeight: "600", lineHeight: 19, color: c.onSurface },
  check: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", backgroundColor: c.success },
  input: { minHeight: 104, padding: spacing.md, borderRadius: 16, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: c.surfaceSecondary, color: c.onSurface, fontFamily: fonts.text, fontSize: 16, lineHeight: 22, textAlignVertical: "top" },
  actions: { marginTop: "auto", gap: spacing.sm, paddingTop: spacing.sm },
  main: { height: 52, borderRadius: radius.pill, paddingHorizontal: spacing.lg, alignItems: "center", justifyContent: "center", backgroundColor: c.brandPrimary },
  mainText: { fontFamily: fonts.display, fontSize: 17, fontWeight: "700", color: c.onBrandPrimary },
  second: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  secondText: { fontFamily: fonts.text, fontSize: 14, fontWeight: "600", color: c.onSurfaceSecondary },
  pressed: { opacity: 0.85 },
}));
