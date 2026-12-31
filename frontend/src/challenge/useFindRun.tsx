// Trouve sur le manche: a game being played — the clock, the rounds, the timers, the mic, the sounds, leaving the
// screen (pause). Taken out of FindChallenge (1.135); every decision of the game is in findRules.ts (tested).
import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { gameFinished } from "@/src/path/session";
import { AppState, Platform, useWindowDimensions } from "react-native";
import * as Haptics from "expo-haptics";
import { getRecordingPermissionsAsync, requestRecordingPermissionsAsync } from "expo-audio";

import { afterRound, isNewRecord, judge, micTargets, missingOnReveal, roundComplete, tooManyMistakes } from "@/src/challenge/findRules";
import {
  buildRound,
  cellId,
  challengeBestKey,
  challengeSection,
  nextSetting,
  type Cell,
  type ChallengeBest,
  type ChallengeKind,
  type ChallengeOptions,
  type Round,
  type RoundSetting,
} from "@/src/challenge/rounds";
import { FEEDBACK_MS, playFeedback, playNote, preloadFeedback, restorePlaybackMode } from "@/src/audio/sampler";
import { usePitchDetector } from "@/src/audio/usePitchDetector";
import { saveAttempt, saveSession } from "@/src/ear/stats";
import { tr } from "@/src/i18n";
import { freqToMidiFloat } from "@/src/music/theory";
import type { PitchFrame } from "@/src/music/yin";
import { useResultsVersion } from "@/src/results";
import { useSettings } from "@/src/settings";
import { useLeaveGuard } from "@/src/tabNav";
import { storage } from "@/src/utils/storage";

export type FindPhase = "setup" | "rotate" | "running" | "done"; // rotate: whole-neck game waiting for landscape

type Args = { kind: ChallengeKind; play: ChallengeOptions; variant: string; onBack: () => void; autoStart?: boolean };
/** FS-49: the last draw of each game, so that a new game does not open on it. */
const lastDraw: Partial<Record<ChallengeKind, RoundSetting>> = {};
let lastStart: number | null = null;


export function useFindRun({ kind, play, variant, onBack, autoStart }: Args) {
  const { settings } = useSettings();
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const landscapeRef = useRef(landscape);
  landscapeRef.current = landscape;
  const sprint = play.sprintSec > 0;

  const [phase, setPhase] = useState<FindPhase>("setup");
  const [round, setRound] = useState<Round | null>(null);
  const [roundIdx, setRoundIdx] = useState(0);
  const [found, setFound] = useState<Cell[]>([]);
  const [wrong, setWrong] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null);
  const [errors, setErrors] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [finalMs, setFinalMs] = useState(0);
  const [best, setBest] = useState<ChallengeBest | null>(null);
  const [isRecord, setIsRecord] = useState(false);
  const [suspended, setSuspended] = useState(false);
  const [micDenied, setMicDenied] = useState(false);
  const [score, setScore] = useState(0);
  const [revealed, setRevealed] = useState<Cell[]>([]); // too many mistakes: the missing notes, shown before moving on
  const [failed, setFailed] = useState(0);

  const optsRef = useRef(play);
  optsRef.current = play;
  const completedRef = useRef(0); // rounds completed (time trial score)
  const lastCellRef = useRef<Cell | null>(null);
  const failedRef = useRef(0);
  const roundErrorsRef = useRef(0);
  const bagRef = useRef<string[]>([]); // degrees still to draw (each one before any repeats)
  const cycleStartRef = useRef(0);
  const pausedAtRef = useRef<number | null>(null); // chrono paused while the answer is shown
  const advanceRef = useRef<() => void>(() => {});
  const roundRef = useRef<Round | null>(null);
  const foundRef = useRef<Cell[]>([]);
  const errorsRef = useRef(0);
  const sinceFindErrors = useRef(0);
  const lastFindAt = useRef(0);
  const startRef = useRef(0);
  const roundIdxRef = useRef(0);
  const busyRef = useRef(false); // between rounds
  const stable = useRef({ midi: -1, count: 0, clear: 0 });
  const ignoreUntil = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms));
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const bestKey = challengeBestKey(kind, variant, sprint ? "sprint" : play.rounds);
  const resultsV = useResultsVersion(); // results erased in Réglages: reload the record
  useEffect(() => {
    storage.getItem(bestKey, null).then((v) => {
      try {
        setBest(typeof v === "string" ? (JSON.parse(v) as ChallengeBest) : null);
      } catch {
        setBest(null);
      }
    });
  }, [bestKey, phase, resultsV]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    if (phase === "rotate" && landscape) start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, landscape]);
  const finishRef = useRef<() => void>(() => {});
  const finishedRef = useRef(false);
  useEffect(() => {
    if (phase !== "running") return;
    const id = setInterval(() => {
      if (pausedAtRef.current !== null) return;
      const e = Date.now() - startRef.current;
      setElapsed(e);
      // Time trial: the clock decides the end.
      if (optsRef.current.sprintSec > 0 && e >= optsRef.current.sprintSec * 1000 && !finishedRef.current) finishRef.current();
    }, 100);
    return () => clearInterval(id);
  }, [phase]);

  const useMic = play.input !== "touch" && !micDenied;
  // Leaving the screen (another tab, the app in the background) pauses the challenge: chrono stopped, mic off.
  const [away, setAway] = useState(false);
  const awayRef = useRef(false);
  const revealPendingRef = useRef(false);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const goAway = () => {
    if (phaseRef.current !== "running" || awayRef.current) return;
    awayRef.current = true;
    if (pausedAtRef.current === null) pausedAtRef.current = Date.now();
    setAway(true);
  };
  const comeBack = () => {
    awayRef.current = false;
    setAway(false);
    if (!revealPendingRef.current && pausedAtRef.current !== null) {
      startRef.current += Date.now() - pausedAtRef.current;
      pausedAtRef.current = null;
    }
  };
  useFocusEffect(useCallback(() => () => goAway(), []));
  useEffect(() => {
    const sub = AppState.addEventListener("change", (st) => {
      // Only a real departure: "inactive" also comes with the mic permission prompt, the control centre, a call banner…
      if (st === "background") goAway();
    });
    return () => sub.remove();
  }, []);
  const listening = phase === "running" && useMic && !suspended && !away;

  // Plays something while listening: the detector ignores it, and on native the mic pauses meanwhile (iOS lowers the
  // output while recording).
  const withMicPause = (playIt: () => void, ms: number) => {
    ignoreUntil.current = Date.now() + ms + 500;
    if (useMic && Platform.OS !== "web") {
      setSuspended(true);
      later(async () => {
        try {
          await restorePlaybackMode();
        } catch {
          // playback may still work
        }
        playIt();
      }, 120);
      later(() => setSuspended(false), ms + 450); // the mic comes back once the sound is over
    } else playIt();
  };
  const sound = (k: "success" | "error" | "found" | "tick") => withMicPause(() => playFeedback(k, settingsRef.current.volume), FEEDBACK_MS[k]);

  const startRound = (idx: number, prev?: RoundSetting) => {
    const drawn = nextSetting(kind, optsRef.current, idx, prev, bagRef.current, cycleStartRef.current);
    lastDraw[kind] = drawn;
    const r = buildRound(kind, optsRef.current, drawn);
    roundErrorsRef.current = 0;
    setRevealed([]);
    roundRef.current = r;
    roundIdxRef.current = idx;
    foundRef.current = [];
    lastCellRef.current = null;
    sinceFindErrors.current = 0;
    lastFindAt.current = Date.now();
    stable.current = { midi: -1, count: 0, clear: 0 };
    busyRef.current = false;
    setRound(r);
    setRoundIdx(idx);
    setFound([]);
    setWrong(null);
    setMessage(null);
  };

  const pauseChrono = () => {
    if (pausedAtRef.current === null) pausedAtRef.current = Date.now();
  };
  const resumeChrono = () => {
    if (pausedAtRef.current === null) return;
    startRef.current += Date.now() - pausedAtRef.current;
    pausedAtRef.current = null;
  };

  const finish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    busyRef.current = true;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    const o = optsRef.current;
    resumeChrono();
    const ms = o.sprintSec > 0 ? o.sprintSec * 1000 : Date.now() - startRef.current;
    const errs = errorsRef.current;
    const done = completedRef.current;
    setFinalMs(ms);
    setScore(done);
    setSuspended(false);
    setPhase("done");
    gameFinished(`find-${kind}`); // Mon parcours
    saveSession({ t: Date.now(), s: challengeSection(kind), count: o.sprintSec > 0 ? done : o.rounds, score: errs, ms });
    const better = isNewRecord(best, { sprint: o.sprintSec > 0, ms, errors: errs, done, failed: failedRef.current });
    setIsRecord(better);
    if (better) {
      const next = { timeMs: ms, errors: errs, at: Date.now(), score: done };
      setBest(next);
      storage.setItem(challengeBestKey(kind, variant, o.sprintSec > 0 ? "sprint" : o.rounds), JSON.stringify(next));
    }
  };
  finishRef.current = finish;

  const ensureMic = async () => {
    if (optsRef.current.input === "touch" || Platform.OS === "web") return true;
    try {
      const cur = await getRecordingPermissionsAsync();
      if (cur.granted) return true;
      const r = cur.canAskAgain ? await requestRecordingPermissionsAsync() : cur;
      return r.granted;
    } catch {
      return false;
    }
  };

  const start = async () => {
    const ok = await ensureMic();
    setMicDenied(!ok);
    if (!ok && optsRef.current.input === "mic") return;
    preloadFeedback();
    timers.current.forEach(clearTimeout);
    timers.current = [];
    errorsRef.current = 0;
    completedRef.current = 0;
    finishedRef.current = false;
    failedRef.current = 0;
    bagRef.current = [];
    // “positions 1 → 5” start anywhere, then go round; not where the last game started (FS-49).
    lastStart = cycleStartRef.current = lastStart === null ? Math.floor(Math.random() * 5) : (lastStart + 1 + Math.floor(Math.random() * 4)) % 5;
    pausedAtRef.current = null;
    setFailed(0);
    awayRef.current = false;
    revealPendingRef.current = false;
    setAway(false);
    setErrors(0);
    setElapsed(0);
    startRef.current = Date.now();
    setPhase("running");
    startRound(0, lastDraw[kind]);
  };

  // Too many mistakes: show the missing notes (chrono paused), then the next round.
  const revealRound = () => {
    const r = roundRef.current;
    if (!r || busyRef.current) return;
    busyRef.current = true;
    pauseChrono();
    const missing = missingOnReveal(r, foundRef.current);
    const now = Date.now();
    missing.forEach((c) =>
      saveAttempt({ t: now, s: challengeSection(kind), key: `b${c.string}-${c.fret}`, label: c.label, sub: r.scaleId, string: c.string, fret: c.fret, ms: now - lastFindAt.current, errors: 2 }),
    );
    failedRef.current += 1;
    setFailed(failedRef.current);
    setRevealed(missing);
    revealPendingRef.current = true;
    setWrong(null);
    setMessage({ text: tr("Trop d’erreurs : voici les notes à retenir"), bad: true });
    const idx = roundIdxRef.current;
    let gone = false;
    const go = () => {
      if (gone) return;
      gone = true;
      revealPendingRef.current = false;
      resumeChrono();
      if (awayRef.current) pauseChrono();
      if (afterRound(idx, optsRef.current, Date.now() - startRef.current) === "finish") finish();
      else startRound(idx + 1, r);
    };
    advanceRef.current = go;
    later(() => {
      if (!awayRef.current) go(); // away: the answer waits for the player's return
    }, 5000);
  };

  // Whole-neck games are played in landscape: ask to turn the phone, start as soon as it is turned.
  const requestStart = () => {
    if (optsRef.current.scope === "neck" && !landscapeRef.current) setPhase("rotate");
    else start();
  };

  // Back to the game's settings: on its own page — or, set up on the Défis card, back to the library.
  const backRef = useRef(onBack);
  backRef.current = onBack;
  const toSetup = useCallback(() => (autoStart ? backRef.current() : setPhase("setup")), [autoStart]);
  const stop = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    pausedAtRef.current = null;
    setSuspended(false);
    toSetup();
  }, [toSetup]);
  // Started from the Défis card: straight into the game.
  useEffect(() => {
    if (autoStart) requestStart();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // FS-36: pressing a tab during a round pauses it (the pause screen) and asks before leaving.
  useLeaveGuard(phase === "running", { pause: goAway, resume: comeBack, quit: stop });

  const onFound = (c: Cell, fromTouch: boolean) => {
    const now = Date.now();
    saveAttempt({
      t: now,
      s: challengeSection(kind),
      key: `b${c.string}-${c.fret}`,
      label: c.label,
      sub: roundRef.current?.scaleId ?? optsRef.current.scaleId,
      string: c.string,
      fret: c.fret,
      ms: now - lastFindAt.current,
      errors: Math.min(2, sinceFindErrors.current),
    });
    lastFindAt.current = now;
    lastCellRef.current = c;
    sinceFindErrors.current = 0;
    foundRef.current = [...foundRef.current, c];
    setFound(foundRef.current);
    setWrong(null);
    setMessage(null);
    const r = roundRef.current!;
    const last = roundComplete(r, foundRef.current);
    // A light tick for each note found (the round's last note gets the “success” sound instead).
    // Touched: hear the note itself. Played on the guitar: a very short tick (the guitar is still ringing).
    if (fromTouch) withMicPause(() => playNote(c.midi, settingsRef.current.volume), 700);
    else if (!last || optsRef.current.sprintSec > 0) sound("tick");
    if (last) {
      busyRef.current = true;
      completedRef.current += 1;
      const sprinting = optsRef.current.sprintSec > 0;
      if (!sprinting) sound("success");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      const idx = roundIdxRef.current;
      setMessage({ text: tr("Tour réussi !"), bad: false });
      later(
        () => {
          if (afterRound(idx, optsRef.current, Date.now() - startRef.current) === "next") startRound(idx + 1, r);
          else if (!sprinting) finish(); // time trial: the clock ends the game
        },
        sprinting ? 350 : 1100, // time trial: no time lost between rounds
      );
    }
  };

  const onMistake = (id: string | null, text: string, fromTouch: boolean) => {
    errorsRef.current += 1;
    sinceFindErrors.current += 1;
    roundErrorsRef.current += 1;
    setErrors(errorsRef.current);
    setWrong(id);
    setMessage({ text, bad: true });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    if (fromTouch) sound("error");
    later(() => setWrong((w) => (w === id ? null : w)), 700);
    const r = roundRef.current;
    if (r && tooManyMistakes(roundErrorsRef.current, r.scope)) later(revealRound, 700);
  };

  const notHere = () => (kind === "degree" ? tr("Pas ici : ce n’est pas le degré demandé") : tr("Pas ici : cette note n’est pas dans la gamme"));

  // A touch or a played note that matches `cands` (cells of the same pitch / place).
  const tryCells = (cands: Cell[], id: string | null, fromTouch: boolean) => {
    const r = roundRef.current;
    if (busyRef.current || !r) return;
    const v = judge(r, foundRef.current, cands, lastCellRef.current, optsRef.current.order === "up" && kind === "scale");
    if (v.kind === "found") onFound(v.cell, fromTouch);
    else if (v.kind === "mistake") onMistake(id, v.reason === "order" ? tr("Dans l’ordre : du grave vers l’aigu") : notHere(), fromTouch);
  };

  const onTouch = (string: number, fret: number) => {
    if (phase !== "running" || play.input === "mic") return;
    const id = `${string}-${fret}`;
    const r = roundRef.current;
    if (!r) return;
    const cell = r.targets.find((c) => cellId(c) === id);
    tryCells(cell ? [cell] : [], id, true);
  };

  // Mic. A right note is accepted quickly and with a looser clarity (some notes of a classical guitar, high on the
  // D or G string, are soft and short); a mistake needs a clear, longer note so noise is never counted.
  const onFrame = (f: PitchFrame) => {
    if (!f || f.clarity < 0.7 || Date.now() < ignoreUntil.current) {
      stable.current = { midi: -1, count: 0, clear: 0 };
      return;
    }
    const r = roundRef.current;
    if (!r) return;
    const { midi, cands, landmark } = micTargets(r, Math.round(freqToMidiFloat(f.freq, settingsRef.current.a4)));
    if (stable.current.midi === midi) stable.current.count += 1;
    else stable.current = { midi, count: 1, clear: 0 };
    if (f.clarity >= 0.85) stable.current.clear += 1;
    if (landmark) return; // playing the shown tonic to find one's bearings is fine
    if (cands.length && stable.current.count === 2) tryCells(cands, null, false);
    else if (!cands.length && stable.current.clear === 6) onMistake(null, notHere(), false);
  };
  const { mic } = usePitchDetector(listening, onFrame);

  return {
    phase, setPhase, round, roundIdx, found, wrong, message, errors, elapsed, finalMs, best, isRecord, micDenied, score, revealed, failed,
    roundErrors: roundErrorsRef.current, away, useMic, mic, sprint, landscape,
    requestStart, stop, toSetup, comeBack, onTouch, advance: () => advanceRef.current(),
  };
}
export type FindRun = ReturnType<typeof useFindRun>;
