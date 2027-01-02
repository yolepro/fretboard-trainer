import React, { useCallback, useEffect, useState } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ChallengeView } from "@/src/ear/ChallengeView";
import { ResultView } from "@/src/ear/ResultView";
import { EarLibrary } from "@/src/ear/EarLibrary";
import { CHORD_LEVELS, defaultCountOf, micGameOf, type ChordLevel, type EarGame } from "@/src/ear/games";
import { FindChallenge } from "@/src/challenge/FindChallenge";
import { useQuiet, useTrack } from "@/src/audio/ambiance";
import { resumeWebAudio } from "@/src/audio/webAudio";
import { ResultsPanel } from "@/src/ear/ResultsPanel";
import { ChordQuiz } from "@/src/ear/ChordQuiz";
import { IntervalQuiz } from "@/src/ear/IntervalQuiz";
import { LANDSCAPE_NAV_W } from "@/src/components/AppTabBar";
import { DEFAULT_OPTIONS, type Options } from "@/src/ear/questions";
import { usesNativeTabs } from "@/src/navigation";
import { SettingsGear } from "@/src/components/SettingsGear";
import { StudioBackground } from "@/src/components/StudioBackground";
import { useSettings } from "@/src/settings";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { CaretLeft, ChartBar } from "phosphor-react-native";
import { tr } from "@/src/i18n";
import { gameFinished } from "@/src/path/session";
import { useOpenRequest } from "@/src/resume";
import { useTabReset } from "@/src/tabNav";
import { useMicGame } from "@/src/ear/useMicGame";

// Onglet Défis : la liste des jeux, les résultats ; chaque jeu a son écran (FindChallenge, ChordQuiz, IntervalQuiz,
// ChallengeView pour les jeux au micro, dont le déroulement est dans src/ear/useMicGame.ts).
export default function EarScreen() {
  const insets = useSafeAreaInsets();
  const { width: winW, height: winH } = useWindowDimensions();
  // Landscape: the tab bar is a pill in the top-right corner; keep the header controls beside it.
  const navInset = winW > winH && !usesNativeTabs ? LANDSCAPE_NAV_W : 0;
  const bottomChrome = usesNativeTabs ? insets.bottom : 0;
  const styles = useStyles();
  const { colors } = useTheme();
  const { nameOf } = useSettings();
  // The micro game (Trouve la note, Rejoue la note): src/ear/useMicGame.ts.
  const {
    section, setSection, opts, phase, setPhase, question, results, feedback, revealed, detected, elapsed, finalTime, best, isRecord, perm, progress,
    curGame, zoneRef, sectionLabel, micText, status, error, mic, playRef, start, stop, skip, selectGame,
  } = useMicGame();
  const [tab, setTab] = useState<"play" | "results">("play");
  // The library (src/ear/games.ts): the open card, and the settings / length kept for each game.
  const [openGame, setOpenGame] = useState<string | null>(null);
  const [gameOpts, setGameOpts] = useState<Record<string, Options>>({});
  const [gameCounts, setGameCounts] = useState<Record<string, number>>({});
  const optsOf = (g: EarGame): Options => gameOpts[g.id] ?? { ...DEFAULT_OPTIONS, count: defaultCountOf(g), ...g.preset };
  const countOf = (g: EarGame) => (g.kind === "mic" ? optsOf(g).count : (gameCounts[g.id] ?? defaultCountOf(g)));
  // Quizzes (Reconnais l’accord, Reconnais l’intervalle): the level chosen per game. Trouve le degré / la gamme: their own screen while open.
  const [quizLevels, setQuizLevels] = useState<Record<string, ChordLevel>>({});
  const levelOf = (g: EarGame) => quizLevels[g.id] ?? g.levels?.[0] ?? CHORD_LEVELS[0];
  const [challenge, setChallenge] = useState<"degree" | "scale" | "chord" | null>(null);
  const [challengeAuto, setChallengeAuto] = useState(false); // set up on the library card: straight into the game
  const [lastDefi, setLastDefi] = useState<string | null>(null); // the challenge just left: the list shows it
  // The micro game being played (its record key).
  // Quizzes: the game launched runs its own screen (ChordQuiz, IntervalQuiz), mounted until it is left.
  const [chordGame, setChordGame] = useState<{ game: EarGame; level: ChordLevel; count: number; token: number } | null>(null);
  const [chordPhase, setChordPhase] = useState<"setup" | "running" | "done">("setup");
  const chordRunning = !!chordGame && chordPhase === "running";
  // (Accords: only while its quiz is on screen, i.e. on the “play” tab.)
  const showingDone = phase === "done" || (!!chordGame && tab === "play" && chordPhase === "done");
  const leaveChords = useCallback(() => {
    setChordGame(null);
    setChordPhase("setup");
  }, []);

  useTrack("defis");
  useQuiet(!!challenge || !!chordGame || phase === "running"); // the background music gives way to a game

  /** “Démarrer · <jeu>” on a card of the library. */
  const startGame = (g: EarGame) => {
    setLastDefi(null); // back from this game, the list shows its card (openGame)
    if (g.kind === "chords" || g.kind === "intervals") {
      resumeWebAudio(); // Safari (iPhone): the audio clock only runs after a tap
      setSection(g.section ?? "chords");
      setChordPhase("setup");
      setChordGame({ game: g, level: levelOf(g), count: countOf(g), token: Date.now() });
      return;
    }
    zoneRef.current = null;
    selectGame(g, optsOf(g));
    start();
  };


  // Mon parcours: opens the card of a game, ready to start; a game finished may finish a step.
  useOpenRequest("ear", (id) => {
    setTab("play");
    setLastDefi(null);
    setOpenGame(id);
  });
  const doneGame = phase === "done" ? curGame.id : chordPhase === "done" ? chordGame?.game.id : undefined;
  useEffect(() => {
    if (doneGame) gameFinished(doneGame);
  }, [doneGame]);

  // FS-36: the Défis tab always opens on the games; a game in progress is paused and confirmed before leaving.
  useTabReset("ear", () => {
    stop();
    setChallenge(null);
    leaveChords();
    setTab("play");
    setOpenGame(null);
    setLastDefi(null);
  });

  // Trouve le degré / Trouve la gamme: their own screen (levels, records, results), back to Défis with its arrow.
  if (challenge) return <FindChallenge key={challenge} kind={challenge} autoStart={challengeAuto} onBack={() => setChallenge(null)} />;

  return (
    <View style={styles.screen} testID="ear-screen">
      <StudioBackground />
      {mic}
      {phase === "running" && question ? (
        <View style={[styles.flex, { paddingTop: insets.top, paddingBottom: bottomChrome, paddingLeft: insets.left, paddingRight: insets.right }]}>
          <ChallengeView
            sectionLabel={sectionLabel}
            question={question}
            index={revealed ? Math.max(0, results.length - 1) : results.length}
            count={opts.count}
            results={results}
            elapsedMs={elapsed}
            feedback={feedback}
            revealed={revealed}
            detected={detected}
            micText={micText}
            listening={status === "listening"}
            nameOf={nameOf}
            onReplay={() => playRef(question.playMidi)}
            onSkip={skip}
            onStop={stop}
            navInset={navInset}
          />
        </View>
      ) : (
        <View style={[styles.flex, { paddingTop: insets.top + spacing.sm, paddingLeft: insets.left, paddingRight: insets.right }]}>
          {/* Same pattern as S’exercer: results behind a chart icon, a back arrow to return to the games. */}
          {!chordRunning ? (
            <View style={[styles.headRow, { paddingRight: navInset + spacing.lg }]}>
              {(tab === "results" && !showingDone) || showingDone ? (
                <Pressable
                  testID="ear-results-back"
                  onPress={() => {
                    if (showingDone) {
                      // Bilan → back to the games.
                      if (chordGame) leaveChords();
                      else setPhase("setup");
                    } else setTab("play");
                  }}
                  style={styles.iconBtn}
                  accessibilityLabel={tr("Retour aux jeux")}
                >
                  <CaretLeft size={18} color={colors.onSurface} weight="bold" />
                </Pressable>
              ) : null}
              <Text style={styles.title} numberOfLines={1}>
                {showingDone ? (chordGame ? tr(chordGame.game.name) : tr(curGame.name)) : tab === "results" ? tr("Mes résultats") : tr("Défis")}
              </Text>
              {tab === "play" && !showingDone ? (
                <Pressable testID="ear-tab-results" onPress={() => setTab("results")} style={styles.iconBtn} accessibilityLabel={tr("Mes résultats")}>
                  <ChartBar size={20} color={colors.onSurface} />
                </Pressable>
              ) : null}
              {tab === "play" && !showingDone ? <SettingsGear testID="ear-settings" /> : null}
            </View>
          ) : null}
          {phase !== "done" && tab === "results" ? (
            <ResultsPanel
              section={section}
              onSection={setSection}
              nameOf={nameOf}
              bottomPad={bottomChrome + spacing.xl}
              onTrainZone={(keys) => {
                // “Travailler cette zone”: weak-points draw restricted to these frets.
                const g = micGameOf(section);
                selectGame(g, { ...optsOf(g), weak: true });
                zoneRef.current = keys;
                setTab("play");
                start();
              }}
              onTrainWeak={() => {
                // Straight into a weak-points challenge for this section, with the game's settings.
                const g = micGameOf(section);
                zoneRef.current = null;
                selectGame(g, { ...optsOf(g), weak: true });
                setTab("play");
                start();
              }}
            />
          ) : phase === "done" ? (
            <View style={[styles.flex, { paddingBottom: bottomChrome + spacing.lg }]}>
              <ResultView
                sectionLabel={sectionLabel}
                score={results.filter(Boolean).length}
                count={opts.count}
                timeMs={finalTime}
                best={best}
                isRecord={isRecord}
                onReplay={start}
                replayLabel={zoneRef.current ? tr("Rejouer cette zone") : opts.weak ? tr("Rejouer mes points faibles") : tr("Rejouer")}
                progress={progress}
                nameOf={nameOf}
                onSetup={() => {
                  zoneRef.current = null;
                  setTab("play");
                  setPhase("setup");
                }}
                onResults={() => {
                  zoneRef.current = null;
                  setTab("results");
                  setPhase("setup");
                }}
              />
            </View>
          ) : chordGame ? (
            (() => {
              const quizProps = {
                level: chordGame.level,
                count: chordGame.count,
                onPhase: setChordPhase,
                onExit: leaveChords,
                onResults: () => {
                  leaveChords();
                  setSection(chordGame.game.section ?? "chords");
                  setTab("results");
                },
                bottomPad: bottomChrome + spacing.xl,
                topPad: 0,
                navInset,
              };
              return chordGame.game.kind === "intervals" ? <IntervalQuiz key={chordGame.token} {...quizProps} /> : <ChordQuiz key={chordGame.token} {...quizProps} />;
            })()
          ) : (
            <EarLibrary
              openId={openGame}
              focusId={lastDefi}
              onOpen={(id) => {
                setLastDefi(null);
                setOpenGame(id);
              }}
              optsOf={optsOf}
              setOptsOf={(g, o) => setGameOpts((m) => ({ ...m, [g.id]: o }))}
              countOf={countOf}
              setCountOf={(g, n) =>
                g.kind === "mic" ? setGameOpts((m) => ({ ...m, [g.id]: { ...optsOf(g), count: n } })) : setGameCounts((m) => ({ ...m, [g.id]: n }))
              }
              onStart={startGame}
              onChallenge={(c, id, auto) => {
                setLastDefi(id);
                setChallengeAuto(!!auto);
                setChallenge(c);
              }}
              levelOf={levelOf}
              setLevelOf={(g, l) => setQuizLevels((m) => ({ ...m, [g.id]: l }))}
              perm={perm}
              error={error}
              bottomPad={bottomChrome + spacing.xl}
            />
          )}
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.surface },
  flex: { flex: 1 },
  headRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingLeft: spacing.lg, paddingBottom: spacing.xs, minHeight: 48 },
  title: { flex: 1, fontFamily: fonts.display, fontSize: 28, fontWeight: "700", color: c.onSurface },
  iconBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center" },
  segment: { flexDirection: "row", marginHorizontal: spacing.lg, marginBottom: spacing.xs, padding: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: c.border, backgroundColor: c.panel },
  segBtn: { flex: 1, height: 36, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  segBtnOn: { backgroundColor: c.brandPrimary },
  segText: { fontFamily: fonts.display, fontSize: 14, color: c.onSurfaceTertiary },
  segTextOn: { color: c.onBrandPrimary, fontWeight: "700" },
}));
