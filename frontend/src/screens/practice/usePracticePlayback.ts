// S'exercer : la lecture d'un exercice (décompte, notes, métronome, boucle, pause, note touchée, entraîneur de vitesse).
// Code déplacé tel quel de app/(tabs)/doigte.tsx ; les calculs sont dans src/music/practicePlan.ts (testés).
import * as Haptics from "expo-haptics";
import { useCallback, useEffect, useRef, useState } from "react";

import { useBusyWhile } from "@/src/busy";
import { playRendered, prerender, renderedPlayback, type RenderSpec } from "@/src/audio/render";
import { initAudio, playClick, playNote, preloadClicks, preloadNotes } from "@/src/audio/sampler";
import { runSequence } from "@/src/audio/sequencer";
import { resumeWebAudio, stopWebNotes, webAudioScheduling } from "@/src/audio/webAudio";
import { useKeepAwakeWhile } from "@/src/keepAwake";
import { passPlayed } from "@/src/path/session";
import { beatStart, nextPassTempo, tapTarget } from "@/src/music/practicePlan";
import type { PathStep } from "@/src/music/theory";

type Pulse = { barPulses: number; notesPerPulse: number };

export function usePracticePlayback(o: {
  sequence: PathStep[];
  bpm: number;
  maxBpm: number;
  slow: boolean;
  pulse: Pulse;
  countBeats: number;
  countOffset: number;
  loop: boolean;
  metronome: boolean;
  speedOn: boolean;
  speedStep: number;
  volume: number;
  soundOnTap: boolean;
  recordKey: string | null;
  setRecords: (f: (r: Record<string, number>) => Record<string, number>) => void;
  commitBpm: (text: string) => void;
}) {
  const { sequence, bpm, maxBpm, slow, pulse, countBeats, countOffset, loop, metronome, speedOn, speedStep, volume, recordKey, setRecords, commitBpm } = o;
  const cancelRef = useRef<(() => void) | null>(null);
  const noCount = useRef(false); // the next start goes on without a count-in (speed trainer)
  const autoStart = useRef(false); // start again once the new tempo is set
  const [beat, setBeat] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [preparing, setPreparing] = useState(false); // the sound is being mixed
  useBusyWhile(preparing, 120);
  useKeepAwakeWhile(playing); // FS-52: the screen stays on while it plays
  const [stepIdx, setStepIdx] = useState<number | null>(null);
  // Pause: the note (group start) where the exercise stopped — Play goes on from there; Stop, a change or leaving
  // the exercise go back to the start.
  const [pausedAt, setPausedAt] = useState<number | null>(null);
  const fromPause = useRef(false); // the place comes from Pause (not a tapped note): it goes on at once, no count-in
  const [active, setActive] = useState<{ midi: number; string: number; fret: number } | null>(null);

  useEffect(() => {
    initAudio();
    preloadClicks();
    return () => cancelRef.current?.();
  }, []);

  // Load the audio players of every note of the exercise ahead of time: no delay when it starts.
  useEffect(() => {
    preloadNotes(sequence.map((st) => st.midi));
  }, [sequence]);

  const stop = useCallback(() => {
    cancelRef.current?.();
    cancelRef.current = null;
    setPlaying(false);
    setActive(null);
    setStepIdx(null);
    setBeat(null);
  }, []);

  // Any change of the exercise stops what is playing (and forgets a pause) — except the speed trainer's own tempo
  // step while its passes go on (chainBpm).
  const chainBpm = useRef<number | null>(null);
  const passBpm = useRef(bpm); // the tempo of the pass playing
  useEffect(() => {
    if (chainBpm.current !== null && chainBpm.current === bpm) {
      chainBpm.current = null;
      return;
    }
    stop();
    setPausedAt(null);
  }, [sequence, bpm, slow, loop, metronome, stop]);
  // Stop: back to the start.
  const stopAll = () => {
    stop();
    setPausedAt(null);
  };
  // Speed trainer: the tempo went up at the end of a pass — the next pass starts at once (after the stop above).
  const togglePlayRef = useRef<() => void>(() => undefined);
  useEffect(() => {
    if (!autoStart.current) return;
    autoStart.current = false;
    togglePlayRef.current();
  }, [bpm]);

  const showStep = useCallback(
    (i: number, silent = false) => {
      const step = sequence[i];
      if (!step) return;
      if (!silent) playNote(step.midi, volume);
      setStepIdx(i);
      setActive(step.loc ? { midi: step.midi, string: step.loc.string, fret: step.loc.fret } : null);
    },
    [sequence, volume],
  );

  // iPhone / Android: the whole sequence is mixed ahead into one sound file (render.ts) — the rhythm no longer depends on
  // the JavaScript thread. It is mixed while nothing plays, a moment after each change, so Play starts at once.
  const renderSpec = (skipCount = false, atBpm = bpm): RenderSpec => ({
    midis: sequence.map((st) => st.midi),
    noteMs: 60000 / atBpm / pulse.notesPerPulse,
    beatMs: 60000 / atBpm,
    beats: skipCount ? 0 : countBeats,
    firstBeat: countOffset,
    loop: loop && !speedOn,
    volume,
    metronome: metronome ? { barPulses: pulse.barPulses, volume } : null,
  });
  useEffect(() => {
    if (!renderedPlayback || playing || !sequence.length) return;
    let drop: (() => void) | null = null;
    const id = setTimeout(() => (drop = prerender(renderSpec())), 700);
    return () => {
      clearTimeout(id);
      drop?.(); // changed before the end: this mix is no longer needed
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sequence, bpm, loop, metronome, volume, countBeats, playing]);

  const togglePlay = () => {
    if (playing) {
      // Pause: stop the sound, keep the place (the start of the beat being played), shown on the neck and the score.
      const at = beatStart(stepIdx ?? 0, pulse.notesPerPulse, sequence.length);
      stop();
      setPausedAt(at);
      fromPause.current = true;
      showStep(at, true);
      return;
    }
    if (!sequence.length) return;
    const from = pausedAt ?? 0; // after a pause: from where it stopped
    setPausedAt(null);
    // Speed trainer (the next pass) or after a pause: on without a count-in.
    const skip = noCount.current || (pausedAt !== null && fromPause.current);
    noCount.current = false;
    fromPause.current = false;
    begin(from, skip);
  };
  togglePlayRef.current = togglePlay;
  const begin = (base: number, skip: boolean) => {
    // The end of a pass played through: the record (M5), then — speed trainer — the next pass, faster.
    passBpm.current = bpm;
    const finish = () => {
      cancelRef.current = null;
      setPlaying(false);
      setActive(null);
      setStepIdx(null);
      setBeat(null);
      const b = passBpm.current; // the tempo of the pass that ended (the speed trainer's chain may have raised it)
      if (recordKey) setRecords((r) => (b > (r[recordKey] ?? 0) ? { ...r, [recordKey]: b } : r));
      if (speedOn && b < maxBpm) {
        noCount.current = true;
        autoStart.current = true;
        commitBpm(String(Math.min(maxBpm, b + speedStep)));
      }
    };
    // A resume plays on from `base` in the same run (the loop then plays the whole pass): no gap, no new start.
    if (renderedPlayback) {
      let cancelled = false;
      cancelRef.current = () => {
        cancelled = true;
        setPreparing(false);
      };
      setPlaying(true);
      setPreparing(true);
      // The screen follows the sound itself (its position in the file), not a separate timer.
      // A resume plays the same mixed file (count-in skipped) from the note it resumes on: a seek, nothing to mix.
      const spec = renderSpec(skip);
      playRendered(
        spec,
        {
          onBeat: (bt) => setBeat(((countOffset + bt) % pulse.barPulses) + 1),
          onNote: (n) => {
            setBeat(null);
            showStep(n, true);
            if (n === sequence.length - 1) passPlayed(passBpm.current); // Mon parcours: played to its last note
          },
          onEnd: finish,
          cancelled: () => cancelled,
        },
        // Where the file starts: a resume (no count-in in its spec) seeks to its note; a fresh start plays from 0, so its
        // count-in is heard (1.120.1 — it was skipped since 1.110.8: the seek jumped over it).
        spec.beats ? 0 : base * spec.noteMs,
        // Speed trainer: each next pass, faster, starts right after the one before (mixed while it plays).
        speedOn
          ? {
              next: (k) => {
                const t = nextPassTempo(bpm, k, speedStep, maxBpm);
                return t === null ? null : renderSpec(true, t);
              },
              onPass: (k) => {
                const held = Math.min(maxBpm, bpm + (k - 1) * speedStep);
                const now = Math.min(maxBpm, bpm + k * speedStep);
                if (recordKey) setRecords((r) => (held > (r[recordKey] ?? 0) ? { ...r, [recordKey]: held } : r));
                chainBpm.current = now;
                passBpm.current = now;
                commitBpm(String(now));
              },
            }
          : undefined,
      ).then((h) => {
        if (cancelled) {
          h?.stop();
          return;
        }
        setPreparing(false);
        if (!h) {
          startLive(finish, skip, base); // could not load the mixed file: the live sampler plays it
          return;
        }
        cancelRef.current = h.stop;
      });
      return;
    }
    startLive(finish, skip, base);
  };

  const startLive = (finish: () => void, skipCount = false, base = 0) => {
    resumeWebAudio();
    cancelRef.current = runSequence({
      length: sequence.length,
      from: base,
      noteMs: 60000 / bpm / pulse.notesPerPulse,
      beatMs: 60000 / bpm, // a beat = the pulse (quarter note, or half note for the slow triplets)
      beats: skipCount ? 0 : countBeats,
      loop: loop && !speedOn,
      onBeat: (b) => {
        if (!webAudioScheduling) playClick((countOffset + b) % pulse.barPulses, volume);
        setBeat(((countOffset + b) % pulse.barPulses) + 1);
      },
      onNote: (n) => {
        setBeat(null);
        showStep(n, webAudioScheduling);
        if (n === sequence.length - 1) passPlayed(passBpm.current); // Mon parcours: played to its last note
      },
      onClick: metronome ? (k) => playClick(k % pulse.barPulses, volume) : undefined,
      // Web: sounds scheduled ahead on the audio clock (notes, count-in and metronome stay exactly together).
      audio: webAudioScheduling
        ? {
            beat: (b, at) => playClick((countOffset + b) % pulse.barPulses, volume, at),
            note: (n, at) => playNote(sequence[n].midi, volume, at),
            click: metronome ? (k, at) => playClick(k % pulse.barPulses, volume, at) : undefined,
            cancel: stopWebNotes,
          }
        : undefined,
      onEnd: finish,
    });
    setPlaying(true);
  };

  // A note tapped on the score (stopped or paused): it stays lit (and is heard), and Play goes on from it exactly as
  // after a pause — from the start of its beat, at once, no count-in. Stop goes back to the start of the exercise.
  const tapNote = useCallback(
    (i: number) => {
      if (playing) return;
      setPausedAt(beatStart(i, pulse.notesPerPulse, sequence.length));
      fromPause.current = true;
      showStep(i);
    },
    [playing, showStep, pulse.notesPerPulse, sequence.length],
  );

  // A note tapped on the neck: heard; when it belongs to the exercise (stopped or paused), it is also the place
  // Play goes on from — like a note tapped on the score (its next occurrence after the current place, else the first).
  const press = (midi: number, s: number, f: number) => {
      Haptics.selectionAsync().catch(() => {});
      const idx = playing ? -1 : tapTarget(sequence, s, f, stepIdx);
      if (idx >= 0) {
        tapNote(idx);
        return;
      }
      setActive({ midi, string: s, fret: f });
      if (o.soundOnTap) playNote(midi, volume);
  };
  // Always the same function for the neck: a new one at each note would redraw every fret instead of the two that change.
  const pressRef = useRef(press);
  useEffect(() => {
    pressRef.current = press;
  });
  const onNotePress = useCallback((midi: number, s: number, f: number) => pressRef.current(midi, s, f), []);

  return { beat, playing, preparing, stepIdx, pausedAt, active, stop, stopAll, togglePlay, tapNote, onNotePress };
}
