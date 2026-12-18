/**
 * Rhythm patterns (« grooves ») for every screen that plays a chord progression: Rock and Jazz (swing). A groove is a
 * bass and drums part plus the way the guitar strikes the chords; it can be played with or without the guitar.
 * The whole progression is mixed ahead into one sound (backing.ts; iOS / Android: the guitar too), looped, and the
 * screen follows the player's clock. useGroove() does all of it for a screen.
 */
import { useEffect, useRef, useState } from "react";

import { renderSwing } from "@/src/audio/backing";
import { PATTERNS, guitarHits, swingHits, type GrooveId, type GuitarHit } from "@/src/audio/patterns";
import { playPads, type PadPlayback } from "@/src/audio/pad";
import { playChordNotes, stopChordNotes } from "@/src/audio/sampler";
import { resumeWebAudio } from "@/src/audio/webAudio";
import { chordAt } from "@/src/music/improTiming";

export type GrooveStyle = GrooveId;
/** none: the screen's own playback (each chord once, or its pad). */
export type GrooveChoice = GrooveStyle | "none";
/** The grooves, as the rhythm panel shows them (name, then style · time signature). */
export const GROOVES: { id: GrooveChoice; name: string; meta: string; hint: string }[] = [
  { id: "jazz", name: "Jazz", meta: "swing · 4/4", hint: "En swing : walking bass, ride (« ding, ding-da ding »), charley sur 2 et 4 ; la guitare en Charleston (le 1 et le « et » du 2)." },
  { id: "blues", name: "Blues", meta: "shuffle · 4/4", hint: "Le shuffle : chaque temps « long-court », charley en shuffle, caisse claire sur 2 et 4 ; basse boogie (1 3 5 6 ♭7 6 5 3), la guitare en riff 5-6 sur les cordes graves, étouffée." },
  { id: "bossa", name: "Bossa nova", meta: "latin · 4/4", hint: "Contrebasse sur la fondamentale et la quinte, cross-stick en clave bossa, shaker en croches ; la guitare en « batida » de João Gilberto, accords courts." },
  { id: "valse", name: "Valse", meta: "jazz · 3/4", hint: "Valse jazz : chaque mesure de la progression devient une mesure à 3 temps ; ride « ding, ding-da, ding », walking bass, la guitare sur le 2 et le 3." },
  { id: "ballade", name: "Ballade", meta: "lent · 12/8", hint: "Ballade en 12/8 : chaque temps divisé en trois croches (le tempo compte les temps) ; caisse claire sur 2 et 4, basse ronde, la guitare en arpèges." },
  { id: "funk", name: "Funk", meta: "16es · 4/4", hint: "Doubles croches : charley et caisse claire en paradiddle (notes fantômes), basse en notes courtes, guitare « chicken scratch » — accords courts et grattés étouffés." },
  { id: "rock", name: "Rock", meta: "croches · 4/4", hint: "Basse sur la fondamentale en croches, grosse caisse sur 1 et 3, caisse claire sur 2 et 4, charley en croches ; la guitare gratte « 1, 2, 2-et, 3-et, 4 »." },
  { id: "none", name: "Sans rythmique", meta: "accords seuls", hint: "Les accords seuls, comme avant." },
];
/** The grooves in 4/4 — for the screens that keep their own bars of 4 (Shell voicings, Modes). */
export const FOUR_FOUR: GrooveChoice[] = ["jazz", "blues", "bossa", "funk", "rock", "none"];
/** The bars of a groove: 4 beats, or 3 (Valse). */
export const beatsPerBar = (style: GrooveChoice) => (style === "none" ? 4 : PATTERNS[style].beatsPerBar);

/**
 * The guitar's attacks in a chord of `beats` beats: [start, length] in beats — the groove's pattern (patterns.ts): Rock
 * « 1, 2, 2-and, 3-and, 4 », Jazz the Charleston, its « and » swung as the tempo wants it.
 */
export function grooveHits(style: GrooveStyle, beats: number, tempo = 120, startBeat = 0): GuitarHit[] {
  return guitarHits(PATTERNS[style], beats, tempo, startBeat);
}

/** 3rd, 5th and 7th of a chord from its pitch classes (for the walking bass): the closest to each. */
export function tonesOf(root: number, pcs: number[]): number[] {
  const rel = pcs.map((p) => (((p - root) % 12) + 12) % 12);
  const pick = (cands: number[], dflt: number) => cands.find((c) => rel.includes(c)) ?? dflt;
  return [pick([4, 3], 4), pick([7, 6, 8], 7), pick([10, 11, 9], 10)];
}

export type GrooveChord = {
  root: number; // pc
  tones: number[]; // 3rd, 5th, 7th (semitones above the root)
  beats: number;
  comp: number[]; // the guitar chord (midis)
  hits?: GuitarHit[]; // the screen's own attacks (else the groove's; Bossa and Funk always play their own)
};
export type GrooveOptions = {
  style: GrooveStyle;
  guitar: boolean;
  tempo: number;
  loop: boolean;
  volume: number;
  metronome?: boolean;
  countIn?: number;
  leadMs?: number; // onIndex this much ahead of the sound (Impro: the next scale shown just before the change)
};

/**
 * Plays a progression with a groove. start(chords, from, options, onIndex) — onIndex(i) when chord i is heard; stop().
 * `preparing` while the sound is being mixed (a second or two for a long progression).
 */
export function useGroove() {
  const pad = useRef<PadPlayback | null>(null);
  const poll = useRef<ReturnType<typeof setInterval> | null>(null);
  const token = useRef(0);
  const [preparing, setPreparing] = useState(false);
  const [active, setActive] = useState(false);

  const stop = () => {
    token.current += 1;
    pad.current?.stop();
    pad.current = null;
    if (poll.current) clearInterval(poll.current);
    poll.current = null;
    stopChordNotes();
    setPreparing(false);
    setActive(false);
  };
  useEffect(
    () => () => {
      token.current += 1;
      pad.current?.stop();
      if (poll.current) clearInterval(poll.current);
    },
    [],
  );

  /** onCount(1…4) during the count-in (o.countIn bars, mixed into the sound; first pass only), then null. */
  const start = async (
    chords: GrooveChord[],
    from: number,
    o: GrooveOptions,
    onIndex: (i: number, beat?: number) => void, // beat: the beat within chord i (from 0), once it is heard
    onEnd?: () => void,
    onCount?: (n: number | null) => void,
    ready?: ReturnType<typeof renderSwing>, // the loop, mixed during the first pass (after a count-in): no gap
  ) => {
    const my = ++token.current;
    resumeWebAudio();
    setActive(true);
    const beat = 60000 / o.tempo;
    // A waltz plays each bar of 4 beats as a bar of 3: every chord lasts 3/4 of its beats.
    const B = PATTERNS[o.style].beatsPerBar;
    const scaled = chords.map((c) => (B === 4 ? c : { ...c, beats: (c.beats * B) / 4, hits: undefined }));
    const starts: number[] = [];
    let total = 0;
    scaled.slice(from).forEach((c) => {
      starts.push(total);
      total += c.beats;
    });
    const own = o.style === "rock" || o.style === "jazz"; // the screen's attacks fit these two; Bossa and Funk have their own
    const part = scaled.slice(from).map((c, k) => ({
      ...c,
      hits: c.hits && own ? (o.style === "jazz" ? swingHits(c.hits, o.tempo) : c.hits) : grooveHits(o.style, c.beats, o.tempo, starts[k]),
      comp: o.guitar ? c.comp.slice().sort((a, b) => a - b) : null,
    }));
    if (!ready) {
      setPreparing(true);
      await new Promise((r) => setTimeout(r, 30));
      if (my !== token.current) return;
    }
    const swingSpec = (countIn: number) => renderSwing({ style: o.style, chords: part, tempo: o.tempo, metronome: !!o.metronome, volume: o.volume, countIn });
    const r = ready ?? swingSpec(o.countIn ?? 0);
    let loopMix: ReturnType<typeof renderSwing> | undefined;
    const pre = r.countInMs;
    // Looping natively — the count-in heard once (playPads' intro), the passes chained with no gap — only when the
    // guitar is in the mix: played live (web, or the samples not decoded yet), it is scheduled one pass at a time, so
    // each pass is started again — else the bass and drums looped on alone after the first passes.
    const nativeLoop = o.loop && from === 0 && (r.guitarMixed || !o.guitar);
    const durationMs = Math.ceil(total / B - 1e-6) * B * beat;
    const p = await playPads(
      r.mix,
      nativeLoop,
      () => {
        if (my !== token.current) return;
        if (o.loop) start(chords, 0, { ...o, countIn: 0 }, onIndex, onEnd, onCount, from === 0 ? loopMix : undefined);
        else {
          stop();
          onEnd?.();
        }
      },
      r.rate,
      nativeLoop ? pre : 0,
    );
    if (my !== token.current) {
      p?.stop();
      return;
    }
    setPreparing(false);
    if (!p) {
      stop();
      onEnd?.();
      return;
    }
    pad.current?.stop();
    pad.current = p;
    // After a count-in, the loop (without it) is mixed now, while the first pass plays: it starts right on time.
    if (o.loop && pre && from === 0 && !nativeLoop)
      setTimeout(() => {
        if (my === token.current) loopMix = swingSpec(0);
      }, 200);
    if (!r.guitarMixed && o.guitar) {
      // Web: no samples to mix — the guitar live, on the same grid (renderSwing lays out each note: when, how long, its tone).
      playChordNotes(r.live, o.volume * 0.85);
    }
    if (poll.current) clearInterval(poll.current);
    poll.current = setInterval(() => {
      const pos = p.positionMs();
      if (pos < pre) {
        onCount?.((Math.floor(pos / beat) % B) + 1);
        onIndex(from);
        return;
      }
      if (pre) onCount?.(null);
      const b = (nativeLoop && !pre ? pos % durationMs : pos - pre) / beat; // after an intro, positionMs counts it once
      // The chord heard — or, with leadMs, the one about to be heard (Impro shows the next scale just before the change).
      const { i, beat: into } = chordAt(b, scaled.map((c) => c.beats), from, (o.leadMs ?? 0) / beat, !!o.loop);
      onIndex(i, into);
    }, 100);
  };

  return { start, stop, preparing, active };
}
