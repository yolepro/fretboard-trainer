// Trouve sur le manche: the views of a game — header, « turn your phone », the game, the result (taken out of
// FindChallenge, 1.135). They only show what useFindRun / useFindSetup hand them.
import React from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowClockwise, CaretLeft, ChartBar, DeviceMobile, Microphone, Play, Trophy, X } from "phosphor-react-native";

import { ChallengeNeck } from "@/src/challenge/ChallengeNeck";
import { progressOf } from "@/src/challenge/findRules";
import { useFindStyles } from "@/src/challenge/findStyles";
import { labelOfNum, mistakesAllowed, prettyLabel, scaleOf, type ChallengeKind, type ChallengeOptions } from "@/src/challenge/rounds";
import type { FindRun } from "@/src/challenge/useFindRun";
import { LANDSCAPE_NAV_W } from "@/src/components/AppTabBar";
import { StudioBackground } from "@/src/components/StudioBackground";
import { formatTime } from "@/src/ear/questions";
import { tr } from "@/src/i18n";
import { usesNativeTabs } from "@/src/navigation";
import { useChordRootName, useChordSym, useSettings } from "@/src/settings";
import { spacing, useTheme } from "@/src/theme";

export const FIND_TITLES: Record<ChallengeKind, string> = { degree: "Trouve le degré", scale: "Trouve la gamme", chord: "Trouve l’accord de la tonalité" };

/** The header: back / stop, the title, the clock while playing, an optional button on the right. */
export function FindHeader({ run, title, onLeft, icon, right, sprintSec = 0 }: { run: FindRun; title: string; onLeft: () => void; icon: "back" | "close"; right?: React.ReactNode; sprintSec?: number }) {
  const styles = useFindStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { landscape, sprint } = run;
  const navInset = landscape && !usesNativeTabs ? LANDSCAPE_NAV_W : 0;
  return (
    <View style={[styles.header, { paddingTop: insets.top + spacing.sm, paddingLeft: landscape ? Math.max(insets.left, spacing.lg) : insets.left + spacing.lg, paddingRight: insets.right + navInset + spacing.sm }]}>
      <Pressable testID="challenge-back" onPress={onLeft} style={styles.roundBtn} accessibilityLabel={icon === "back" ? tr("Retour") : tr("Arrêter")}>
        {icon === "back" ? <CaretLeft size={18} color={colors.onSurface} weight="bold" /> : <X size={18} color={colors.onSurface} />}
      </Pressable>
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      {run.phase === "running" ? <FindClock run={run} sprintSec={sprint ? sprintSec : 0} /> : null}
      {right}
    </View>
  );
}

function FindClock({ run, sprintSec }: { run: FindRun; sprintSec: number }) {
  const styles = useFindStyles();
  const left = sprintSec * 1000 - run.elapsed;
  return <Text style={[styles.chrono, sprintSec > 0 && left < 10000 && styles.chronoLow]}>{sprintSec > 0 ? formatTime(Math.max(0, left)) : formatTime(run.elapsed)}</Text>;
}

/** Whole-neck games are played in landscape: « turn your phone » until it is turned. */
export function FindRotateView({ run }: { run: FindRun }) {
  const styles = useFindStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.screen} testID="find-challenge-rotate">
      <StudioBackground />
      <View style={styles.rotateWrap}>
        <View style={styles.rotateIcon}>
          <DeviceMobile size={64} color={colors.brandText} />
          <ArrowClockwise size={28} color={colors.onSurface} weight="bold" style={styles.rotateArrow} />
        </View>
        <Text style={styles.rotateTitle}>{tr("Tourne ton téléphone")}</Text>
        <Text style={styles.rotateText}>{tr("Ce jeu affiche tout le manche : il démarre dès que l’écran est à l’horizontale.")}</Text>
        <Pressable testID="challenge-rotate-cancel" onPress={run.toSetup} style={({ pressed }) => [styles.secondary, styles.rotateCancel, pressed && styles.pressed]}>
          <Text style={styles.secondaryText}>{tr("Annuler")}</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** The game: what to find, the progress, the neck, the messages. */
export function FindRunView({ run, kind, play }: { run: FindRun; kind: ChallengeKind; play: ChallengeOptions }) {
  const styles = useFindStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const bottom = usesNativeTabs ? insets.bottom : 0;
  const { nameOf } = useSettings();
  const sym = useChordSym(); // ∆7 / ø or maj7 / m7♭5 (M2)
  const rootName = useChordRootName(); // B♭m, not A♯m (M1)
  const { round, landscape, sprint, message, revealed, useMic } = run;
  if (!round) return null;
  const { got, goal } = progressOf(round, run.found);
  const pct = goal ? got / goal : 0;
  const keyName = nameOf(round.rootPc);
  const scaleName = tr(scaleOf(round.scaleId).name).toLowerCase();
  const big =
    kind === "chord" && round.chord
      ? tr("le {r} de {k}", { r: round.chord.roman, k: keyName })
      : kind === "degree"
        ? round.degrees.map((n) => prettyLabel(labelOfNum(round.scaleId, n))).join(" · ")
        : `${keyName} ${scaleName}`;
  const prompt =
    kind === "chord"
      ? play.chordStyle === "simple"
        ? tr("Trouve la fondamentale (corde de Mi ou de La) de")
        : tr("Trouve l’accord")
      : kind === "degree"
        ? tr("Trouve toutes les notes de degré")
        : tr("Joue toutes les notes de");
  const sub =
    kind === "chord" && round.chord
      ? tr(round.chord.cadence)
      : kind === "degree"
        ? tr("de {key} {scale}", { key: keyName, scale: scaleName })
        : play.order === "up"
          ? tr("dans l’ordre, du grave vers l’aigu")
          : tr("dans n’importe quel ordre");
  return (
    <View style={styles.screen} testID="find-challenge-running">
      <StudioBackground />
      {run.mic}
      <FindHeader run={run} title={sprint ? tr("Tour {i}", { i: run.roundIdx + 1 }) : tr("Tour {i}/{n}", { i: run.roundIdx + 1, n: play.rounds })} onLeft={run.stop} icon="close" sprintSec={play.sprintSec} />
      {run.away ? (
        <View style={styles.pauseOverlay} testID="challenge-paused">
          <Text style={styles.rotateTitle}>{tr("Partie en pause")}</Text>
          <Text style={styles.rotateText}>{tr("Le chrono s’est arrêté quand tu as quitté l’écran.")}</Text>
          <Pressable testID="challenge-resume" onPress={run.comeBack} style={({ pressed }) => [styles.primary, styles.resumeBtn, pressed && styles.pressed]}>
            <Play size={22} color={colors.onBrandPrimary} weight="fill" />
            <Text style={styles.primaryText}>{tr("Reprendre")}</Text>
          </Pressable>
        </View>
      ) : null}
      <ScrollView
        contentContainerStyle={[
          styles.runContent,
          { paddingBottom: bottom + spacing.lg },
          landscape && { paddingLeft: Math.max(insets.left, spacing.lg), paddingRight: Math.max(insets.right, spacing.lg), gap: spacing.sm }, // up to the safe area (1.116.5)
        ]}
        showsVerticalScrollIndicator={false}
      >
        {landscape ? (
          // Landscape: one compact line, so the neck can use the whole width.
          <View style={styles.cardLine}>
            <Text style={styles.bigLine}>{big}</Text>
            <Text style={styles.sub} numberOfLines={1}>
              {sub}
            </Text>
            <Text style={styles.scope} numberOfLines={1}>
              {round.scope === "neck" ? tr("Tout le manche") : tr("Position {n}", { n: round.position + 1 })}
            </Text>
            <View style={[styles.track, styles.trackLine]}>
              <View style={[styles.fill, { width: `${Math.round(pct * 100)}%` }]} />
            </View>
            <Text style={styles.count}>
              {got}/{goal}
            </Text>
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.muted}>{prompt}</Text>
            <View style={styles.targetRow}>
              <Text style={styles.big}>{big}</Text>
              <Text style={styles.sub}>{sub}</Text>
            </View>
            <Text style={styles.scope}>
              {kind === "chord" && play.chordStyle === "simple"
                ? tr("Cordes de Mi et de La · cases {a}–{b}", { a: round.min, b: round.max })
                : round.scope === "neck"
                  ? tr("Tout le manche · cases {a}–{b}", { a: round.min, b: round.max })
                  : tr("Position {n} · cases {a}–{b}", { n: round.position + 1, a: round.min, b: round.max })}
            </Text>
            <View style={styles.progressRow}>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${Math.round(pct * 100)}%` }]} />
              </View>
              <Text style={styles.count}>
                {got}/{goal}
              </Text>
            </View>
            {kind === "chord" && round.chord && got >= goal ? <Text style={styles.sub}>{`${rootName(round.chord.root, round.chord.quality)}${sym(round.chord.quality)}`}</Text> : null}
          </View>
        )}
        <ChallengeNeck
          layout={landscape ? "full" : "zoom"}
          min={round.min}
          max={round.max}
          scope={round.scope}
          found={run.found}
          tonics={round.tonics}
          wrong={run.wrong}
          revealed={revealed}
          onPress={run.onTouch}
          disabled={play.input === "mic"}
        />
        {revealed.length ? (
          <Pressable testID="challenge-next" onPress={run.advance} style={({ pressed }) => [styles.nextBtn, pressed && styles.pressed]}>
            <Text style={styles.nextText}>{tr("J’ai retenu, tour suivant")}</Text>
          </Pressable>
        ) : null}
        <View style={[styles.message, message?.bad && styles.messageBad, message && !message.bad && styles.messageGood]} testID="challenge-message">
          {useMic && !message ? <Microphone size={16} color={colors.onSurfaceTertiary} /> : null}
          <Text style={[styles.messageText, message?.bad && styles.messageTextBad, message && !message.bad && styles.messageTextGood]} numberOfLines={2}>
            {message?.text ?? (play.input === "touch" ? tr("Touche les cases du manche") : useMic && play.input === "both" ? tr("Joue la note ou touche le manche") : tr("Joue la note…"))}
          </Text>
        </View>
        {revealed.length ? <Text style={styles.hint}>{tr("Cerclées d’orange : les notes qui manquaient. Le chrono est en pause.")}</Text> : null}
        {round.tonics.length ? <Text style={styles.hint}>{tr("Cercles rouges : la tonique, pour te repérer.")}</Text> : null}
        {!revealed.length ? (
          <Text style={styles.hint}>{tr("Erreurs dans ce tour : {e}/{n}", { e: Math.min(run.roundErrors, mistakesAllowed(round.scope)), n: mistakesAllowed(round.scope) })}</Text>
        ) : null}
        <Text style={styles.hint}>{tr("{n} erreur(s)", { n: run.errors })}</Text>
      </ScrollView>
    </View>
  );
}

/** The result: the time (or the rounds of a time trial), the mistakes, the record; replay, back, results. */
export function FindDoneView({ run, kind, play, onResults }: { run: FindRun; kind: ChallengeKind; play: ChallengeOptions; onResults: () => void }) {
  const styles = useFindStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const bottom = usesNativeTabs ? insets.bottom : 0;
  const { sprint, best, errors, failed } = run;
  return (
    <View style={styles.screen} testID="find-challenge-done">
      <StudioBackground />
      <ScrollView contentContainerStyle={[styles.doneWrap, { paddingTop: insets.top + spacing.xl, paddingBottom: bottom + spacing.xl, paddingLeft: insets.left + spacing.lg, paddingRight: insets.right + spacing.lg }]}>
        <Text style={styles.muted}>{tr("{title} · terminé", { title: tr(FIND_TITLES[kind]) })}</Text>
        {run.isRecord ? (
          <View style={styles.recordBadge}>
            <Trophy size={18} color={colors.onBrandPrimary} weight="fill" />
            <Text style={styles.recordText}>{tr("Nouveau record !")}</Text>
          </View>
        ) : null}
        <Text style={styles.doneTime}>{sprint ? String(run.score) : formatTime(run.finalMs)}</Text>
        <Text style={styles.muted}>
          {sprint ? tr("tours réussis en {s} s", { s: play.sprintSec }) : tr("{n} tours", { n: play.rounds })} · {tr(errors === 1 ? "{n} erreur" : "{n} erreurs", { n: errors })}
          {failed ? ` · ${tr(failed === 1 ? "{n} tour raté" : "{n} tours ratés", { n: failed })}` : ""}
        </Text>
        <Text style={styles.muted}>{best ? (sprint ? tr("Record : {n} tours", { n: best.score ?? 0 }) : tr("Record : {time}", { time: formatTime(best.timeMs) })) : ""}</Text>
        <Pressable testID="challenge-replay" onPress={run.requestStart} style={({ pressed }) => [styles.primary, pressed && styles.pressed]}>
          <ArrowClockwise size={20} color={colors.onBrandPrimary} weight="bold" />
          <Text style={styles.primaryText}>{tr("Rejouer")}</Text>
        </Pressable>
        <Pressable testID="challenge-setup" onPress={run.toSetup} style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}>
          <CaretLeft size={20} color={colors.onSurface} weight="bold" />
          <Text style={styles.secondaryText}>{tr("Retour aux jeux")}</Text>
        </Pressable>
        <Pressable testID="challenge-results" onPress={onResults} style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}>
          <ChartBar size={20} color={colors.onSurface} />
          <Text style={styles.secondaryText}>{tr("Voir mes résultats")}</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}
