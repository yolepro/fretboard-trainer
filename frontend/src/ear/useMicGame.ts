// Défis au micro (Trouve la note, Rejoue la note) : le déroulement d'une partie — questions, écoute du micro, sons,
// chrono, record, points faibles. Code déplacé de app/(tabs)/ear.tsx ; les règles sont dans micRules.ts (testées).
import { getRecordingPermissionsAsync, requestRecordingPermissionsAsync } from "expo-audio";
import * as Haptics from "expo-haptics";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";

import { FEEDBACK_MS, playFeedback, playNote, preloadFeedback, restorePlaybackMode, stopAll } from "@/src/audio/sampler";
import { usePitchDetector } from "@/src/audio/usePitchDetector";
import { resumeWebAudio } from "@/src/audio/webAudio";
import type { Feedback } from "@/src/ear/ChallengeView";
import { earBestKey } from "@/src/ear/EarLibrary";
import { EAR_GAMES, type EarGame } from "@/src/ear/games";
import { reasonText } from "@/src/ear/labels";
import { frameVerdict, isBetterRun, missFeedback, nextStable, noteMatches, octaveHint } from "@/src/ear/micRules";
import { DEFAULT_OPTIONS, candidateKeys, makeQuestion, type Best, type Options, type Question, type Section } from "@/src/ear/questions";
import { loadHistory, saveAttempt, saveSession, type Attempt } from "@/src/ear/stats";
import { pickWeakKey, sessionProgress, weaknessScores } from "@/src/ear/weakness";
import { tr } from "@/src/i18n";
import type { PitchFrame } from "@/src/music/yin";
import { freqToMidiFloat, octaveOf, pcOf } from "@/src/music/theory";
import { useResultsVersion } from "@/src/results";
import { useSettings } from "@/src/settings";
import { useLeaveGuard } from "@/src/tabNav";
import { storage } from "@/src/utils/storage";

type Phase = "setup" | "running" | "done";
export type Perm = "unknown" | "granted" | "ask" | "blocked";
type Timer = ReturnType<typeof setTimeout>;

export function useMicGame() {
  const { settings, nameOf } = useSettings();
  const [section, setSection] = useState<Section>("board");
  const [opts, setOpts] = useState<Options>(DEFAULT_OPTIONS);
  const [phase, setPhase] = useState<Phase>("setup");
  const [question, setQuestion] = useState<Question | null>(null);
  const [results, setResults] = useState<boolean[]>([]);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [revealed, setRevealed] = useState(false);
  const [detected, setDetected] = useState<{ midi: number; cents: number } | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [finalTime, setFinalTime] = useState(0);
  const [best, setBest] = useState<Best | null>(null);
  const [isRecord, setIsRecord] = useState(false);
  const [listening, setListening] = useState(false);
  const [suspended, setSuspended] = useState(false);
  const [perm, setPerm] = useState<Perm>("unknown");

  const qRef = useRef<Question | null>(null);
  const answeredRef = useRef(false);
  const attemptsRef = useRef(0);
  // Missed twice: the answer is shown and the player must play it to move on; the chrono is paused meanwhile.
  const correctingRef = useRef(false);
  const pausedAtRef = useRef<number | null>(null);
  const qStartRef = useRef(0);
  // Weak-points mode: this section's answers, kept up to date during the challenge.
  const historyRef = useRef<Attempt[]>([]);
  const beforeRef = useRef<Attempt[]>([]); // answers before this challenge (for “Tes progrès”)
  const sessionRef = useRef<Attempt[]>([]); // answers of this challenge
  // “Travailler cette zone”: the stat keys of the chosen frets (Manche), else null.
  const zoneRef = useRef<string[] | null>(null);
  const [progress, setProgress] = useState<ReturnType<typeof sessionProgress> | null>(null);
  const gameRef = useRef<EarGame>(EAR_GAMES[0]);
  const [curGame, setCurGame] = useState<EarGame>(EAR_GAMES[0]);
  const stable = useRef({ midi: -1, count: 0 });
  const ignoreUntil = useRef(0);
  const resultsRef = useRef<boolean[]>([]);
  const startRef = useRef(0);
  const timers = useRef<Timer[]>([]);
  const suspendToken = useRef(0);
  const phaseRef = useRef<Phase>("setup");
  phaseRef.current = phase;
  const listeningRef = useRef(false);
  listeningRef.current = listening;
  const optsRef = useRef(opts);
  optsRef.current = opts;
  const sectionRef = useRef(section);
  sectionRef.current = section;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const nameRef = useRef(nameOf);
  nameRef.current = nameOf;

  const later = (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  };
  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  useEffect(() => {
    if (Platform.OS === "web") setPerm("ask");
    else getRecordingPermissionsAsync().then((r) => setPerm(r.granted ? "granted" : r.canAskAgain ? "ask" : "blocked"));
    return () => {
      timers.current.forEach(clearTimeout);
    };
  }, []);

  const bestRef = useRef<Best | null>(null);
  bestRef.current = best;

  const resultsV = useResultsVersion(); // results erased in Réglages: reload the record
  const micKey = () => earBestKey(gameRef.current, optsRef.current.count);
  const loadBest = useCallback(() => {
    const key = earBestKey(curGame, opts.count);
    storage.getItem(key, null).then((v) => {
      if (key !== earBestKey(gameRef.current, optsRef.current.count)) return;
      try {
        setBest(typeof v === "string" ? (JSON.parse(v) as Best) : null);
      } catch {
        setBest(null);
      }
    });
  }, [curGame, opts.count, resultsV]);

  useEffect(() => {
    loadBest();
  }, [loadBest]);

  // Plays a reference note. On native the mic is paused during playback (iOS record session mutes output).
  const playRef = useCallback((midi: number) => {
    const vol = settingsRef.current.volume;
    ignoreUntil.current = Date.now() + 2300;
    if (listeningRef.current && Platform.OS !== "web") {
      const token = ++suspendToken.current;
      setSuspended(true);
      timers.current.push(
        setTimeout(async () => {
          try {
            await restorePlaybackMode();
          } catch {
            // playback may still work
          }
          if (token === suspendToken.current) playNote(midi, vol);
        }, 150),
      );
      timers.current.push(
        setTimeout(() => {
          if (token !== suspendToken.current) return;
          stopAll();
          setSuspended(false);
        }, 2100),
      );
    } else {
      playNote(midi, vol);
      timers.current.push(setTimeout(() => stopAll(), 1800));
    }
  }, []);

  // Success / error sound. Same care as the reference note: on native the mic pauses while it plays, and the
  // detector ignores what it hears meanwhile (the sound must not count as a played note).
  const feedbackSound = (kind: "success" | "error") => {
    const vol = settingsRef.current.volume;
    const ms = FEEDBACK_MS[kind];
    ignoreUntil.current = Math.max(ignoreUntil.current, Date.now() + ms + 400);
    if (listeningRef.current && Platform.OS !== "web") {
      const token = ++suspendToken.current;
      setSuspended(true);
      later(async () => {
        try {
          await restorePlaybackMode();
        } catch {
          // playback may still work
        }
        if (token === suspendToken.current) playFeedback(kind, vol);
      }, 120);
      later(() => {
        if (token === suspendToken.current) setSuspended(false); // the mic comes back once the sound is over
      }, ms + 450);
    } else playFeedback(kind, vol);
  };

  const targetKeys = () => (zoneRef.current && sectionRef.current === "board" ? zoneRef.current : candidateKeys(sectionRef.current, optsRef.current));

  const newQuestion = () => {
    let forced: string | undefined;
    let focus: Question["focus"];
    if (optsRef.current.weak) {
      const scores = weaknessScores(targetKeys(), historyRef.current);
      const picked = pickWeakKey(scores, qRef.current?.stat.key);
      forced = picked?.key;
      if (picked) focus = { weak: picked.weak, text: picked.weak ? reasonText(picked.reason) : tr("Révision · tu la connais bien") };
    }
    const q = { ...makeQuestion(sectionRef.current, optsRef.current, nameRef.current, forced), focus };
    qRef.current = q;
    answeredRef.current = false;
    attemptsRef.current = 0;
    correctingRef.current = false;
    qStartRef.current = Date.now();
    stable.current = { midi: -1, count: 0 };
    setQuestion(q);
    setFeedback(null);
    setRevealed(false);
    if (q.autoPlay) playRef(q.playMidi);
  };

  const finish = () => {
    const t = Date.now() - startRef.current;
    const score = resultsRef.current.filter(Boolean).length;
    setFinalTime(t);
    setPhase("done");
    setListening(false);
    setSuspended(false);
    const prev = bestRef.current;
    const better = isBetterRun(prev, score, t);
    setIsRecord(better);
    saveSession({ t: Date.now(), s: sectionRef.current, count: optsRef.current.count, score, ms: t });
    setProgress(optsRef.current.weak ? sessionProgress(targetKeys(), beforeRef.current, sessionRef.current) : null);
    if (better) {
      const next = { score, timeMs: t, at: Date.now() };
      setBest(next);
      storage.setItem(micKey(), JSON.stringify(next));
    }
  };

  const advance = () => {
    if (phaseRef.current !== "running") return;
    if (resultsRef.current.length >= optsRef.current.count) finish();
    else newQuestion();
  };

  const record = (ok: boolean) => {
    resultsRef.current = [...resultsRef.current, ok];
    setResults(resultsRef.current);
  };

  // One line per answered question for the results dashboard.
  const logAttempt = (errors: number, skipped = false) => {
    const q = qRef.current;
    if (!q) return;
    const a: Attempt = {
      t: Date.now(),
      s: sectionRef.current,
      ...q.stat,
      string: q.string,
      fret: q.fret,
      ms: Date.now() - qStartRef.current,
      errors,
      ...(skipped ? { skipped } : {}),
    };
    historyRef.current.push(a);
    sessionRef.current.push(a);
    saveAttempt(a);
  };

  const onCorrect = () => {
    answeredRef.current = true;
    record(true);
    logAttempt(attemptsRef.current);
    setRevealed(true);
    setFeedback({ kind: "correct", text: tr("Bravo !") });
    feedbackSound("success");
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    later(advance, 550);
  };

  const pauseChrono = () => {
    if (pausedAtRef.current === null) pausedAtRef.current = Date.now();
  };
  const resumeChrono = () => {
    if (pausedAtRef.current === null) return;
    startRef.current += Date.now() - pausedAtRef.current;
    pausedAtRef.current = null;
  };

  // The shown answer has been played: on to the next note (the question stays counted as missed).
  const onCorrected = () => {
    correctingRef.current = false;
    answeredRef.current = true;
    resumeChrono();
    setFeedback({ kind: "correct", text: tr("C’est ça !") });
    feedbackSound("success");
    later(advance, 550);
  };

  // Right note name at the wrong height: said in plain words (too low / too high), no octave numbers.
  const onWrong = (midi: number) => {
    const q = qRef.current;
    if (!q) return;
    attemptsRef.current += 1;
    const name = nameRef.current;
    const played = `${name(pcOf(midi))}${octaveOf(midi)}`;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    feedbackSound("error");
    if (attemptsRef.current >= 2) {
      correctingRef.current = true;
      pauseChrono();
      stable.current = { midi: -1, count: 0 };
      record(false);
      logAttempt(2);
      setRevealed(true);
      setFeedback({ kind: "miss", text: missFeedback(q, name) });
      return;
    }
    const hint = octaveHint(q, midi);
    setFeedback({ kind: "wrong", text: hint ? `${hint} · ${tr("encore 1 chance")}` : tr("Tu joues {note} — encore 1 chance", { note: played }) });
  };

  const onFrame = (f: PitchFrame) => {
    if (!f || f.clarity < 0.85) {
      stable.current = { midi: -1, count: 0 };
      setDetected(null);
      return;
    }
    const mf = freqToMidiFloat(f.freq, settingsRef.current.a4);
    const midi = Math.round(mf);
    setDetected({ midi, cents: Math.round((mf - midi) * 100) });
    const q = qRef.current;
    if (!q || answeredRef.current || phaseRef.current !== "running" || Date.now() < ignoreUntil.current) return;
    stable.current = nextStable(stable.current, midi);
    const verdict = frameVerdict(noteMatches(q, midi), stable.current.count, correctingRef.current);
    if (verdict === "corrected") onCorrected();
    else if (verdict === "hint") {
      const hint = octaveHint(q, midi);
      if (hint) setFeedback({ kind: "miss", text: hint });
    } else if (verdict === "correct") onCorrect();
    else if (verdict === "wrong") onWrong(midi);
  };

  const { status, error, mic } = usePitchDetector(listening && !suspended, onFrame);

  const stop = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    suspendToken.current++;
    setListening(false);
    setSuspended(false);
    setDetected(null);
    setPhase("setup");
    zoneRef.current = null;
    stopAll();
  }, []);

  useEffect(() => {
    if (!error) return;
    if (error === "denied") setPerm("blocked");
    stop();
  }, [error, stop]);

  useFocusEffect(
    useCallback(() => {
      loadBest();
      return () => stop();
    }, [stop, loadBest]),
  );

  useEffect(() => {
    if (phase !== "running") return;
    const id = setInterval(() => {
      if (pausedAtRef.current === null) setElapsed(Date.now() - startRef.current);
    }, 100);
    return () => clearInterval(id);
  }, [phase]);

  const ensureMic = async () => {
    if (Platform.OS === "web") return true;
    try {
      const cur = await getRecordingPermissionsAsync();
      if (cur.granted) return true;
      if (!cur.canAskAgain) {
        setPerm("blocked");
        return false;
      }
      const r = await requestRecordingPermissionsAsync();
      setPerm(r.granted ? "granted" : r.canAskAgain ? "ask" : "blocked");
      return r.granted;
    } catch {
      setPerm("blocked");
      return false;
    }
  };

  const start = async () => {
    resumeWebAudio(); // web: unlock the audio while the tap is still « fresh » (before the awaits)
    if (!(await ensureMic())) return;
    historyRef.current = optsRef.current.weak ? (await loadHistory()).attempts.filter((a) => a.s === sectionRef.current) : [];
    beforeRef.current = [...historyRef.current];
    sessionRef.current = [];
    preloadFeedback();
    setPerm("granted");
    clearTimers();
    resultsRef.current = [];
    setResults([]);
    setIsRecord(false);
    setElapsed(0);
    startRef.current = Date.now();
    pausedAtRef.current = null;
    phaseRef.current = "running";
    setPhase("running");
    setListening(true);
    // The ref follows `listening` only at the next render: set it now, so the first mystery note takes the « mic
    // paused » path (native) — otherwise it plays at once and the mic starting right after cuts it (FS-39).
    listeningRef.current = true;
    newQuestion();
  };

  /** Makes this micro game the current one (settings, section, record). */
  const selectGame = (g: EarGame, o: Options) => {
    gameRef.current = g;
    setCurGame(g);
    const sec = g.section ?? "board";
    sectionRef.current = sec;
    setSection(sec);
    optsRef.current = o;
    setOpts(o);
  };

  const skip = () => {
    if (correctingRef.current) {
      // Already counted as missed: just move on.
      correctingRef.current = false;
      answeredRef.current = true;
      resumeChrono();
      advance();
      return;
    }
    if (answeredRef.current) return;
    answeredRef.current = true;
    record(false);
    logAttempt(attemptsRef.current, true);
    advance();
  };

  const sectionLabel =
    tr(curGame.name) +
    (zoneRef.current && section === "board" ? ` · ${tr("Zone")}` : opts.weak ? ` · ${tr("Points faibles")}` : "");
  const micText = suspended
    ? tr("Écoute…")
    : status === "starting"
      ? tr("Connexion au micro…")
      : status === "listening"
        ? tr("Joue la note…")
        : tr("Micro en pause");

  useLeaveGuard(phase === "running", {
    pause: () => {
      pauseChrono();
      setListening(false);
    },
    resume: () => {
      resumeChrono();
      setListening(true);
    },
    quit: stop,
  });

  return {
    section, setSection, opts, phase, setPhase, question, results, feedback, revealed, detected, elapsed, finalTime, best, isRecord, perm, progress,
    curGame, zoneRef, sectionLabel, micText, status, error, mic, playRef, start, stop, skip, selectGame,
  };
}
export type MicGame = ReturnType<typeof useMicGame>;
