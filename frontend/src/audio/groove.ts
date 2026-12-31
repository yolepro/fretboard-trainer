/**
 * Rhythm patterns (« grooves ») for every screen that plays a chord progression: Rock and Jazz (swing). A groove is a
 * bass and drums part plus the way the guitar strikes the chords; it can be played with or without the guitar.
 * The whole progression is mixed ahead into one sound (backing.ts; iOS / Android: the guitar too), looped, and the
 * screen follows the player's clock. useGroove() does all of it for a screen.
 */
import { useEffect, useRef, useState } from "react";

import { renderSwing } from "@/src/audio/backing";
import { PATTERNS, guitarHits, swingHits, type GrooveId, type GuitarHit } from "@/src/audio/patterns";
import { fromTheOne, type Stroke } from "@/src/audio/phrasing";
import { handOver, type BarGrid } from "@/src/audio/handover";
import { preparePads, type PadPlayback } from "@/src/audio/pad";
import { playChordNotes, stopChordNotes } from "@/src/audio/sampler";
import { resumeWebAudio } from "@/src/audio/webAudio";
import { chordAt } from "@/src/music/improTiming";
import { heardPosition, loopTick, type LoopState } from "@/src/audio/loop";

export type GrooveStyle = GrooveId;
/** none: the screen's own playback (each chord once, or its pad). */
export type GrooveChoice = GrooveStyle | "none";
/** The grooves, as the rhythm panel shows them (name, then style · time signature). */
export const GROOVES: { id: GrooveChoice; name: string; meta: string; hint: string }[] = [
  { id: "jazz", name: "Jazz", meta: "swing · 4/4", hint: "En swing : walking bass, ride (« ding, ding-da ding »), charley sur 2 et 4 ; vraie contrebasse, batterie jazz et guitare à caisse creuse." },
  { id: "blues", name: "Blues", meta: "shuffle · 4/4", hint: "Le shuffle : chaque temps « long-court », charley en shuffle, caisse claire sur 2 et 4 ; basse boogie (1 3 5 6 ♭7 6 5 3), la guitare en riff 5-6 sur les cordes graves, étouffée." },
  { id: "bossa", name: "Bossa nova", meta: "latin · 4/4", hint: "Contrebasse sur la fondamentale et la quinte, cross-stick en clave bossa, charley en croches ; guitare classique jouée aux doigts, l’accord suivant souvent une croche en avance." },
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
  strokes?: Stroke[]; // phrasing.ts, jazz and bossa: instead of comp and hits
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
  guitarLevel?: number; // the guitar in the band (comping.ts)
  leadMs?: number; // onIndex this much ahead of the sound (Impro: the next scale shown just before the change)
  /** While something plays: this one takes over at the end of the bar heard, without a break (called then). */
  onTakeOver?: () => void;
};

/**
 * Plays a progression with a groove. start(chords, from, options, onIndex) — onIndex(i) when chord i is heard; stop().
 * `preparing` while the sound is being mixed (a second or two for a long progression).
 */
export function useGroove() {
  const pad = useRef<PadPlayback | null>(null);
  const grid = useRef<BarGrid>({ preMs: 0, barMs: 1 }); // the bars of what is heard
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
  ) => {
    const my = ++token.current;
    resumeWebAudio();
    setActive(true);
    const beat = 60000 / o.tempo;
    // A waltz plays each bar of 4 beats as a bar of 3: every chord lasts 3/4 of its beats.
    const B = PATTERNS[o.style].beatsPerBar;
    const scaled = chords.map((c) => (B === 4 ? c : { ...c, beats: (c.beats * B) / 4, hits: undefined }));
    const own = o.style === "rock" || o.style === "jazz"; // the screen's attacks fit these two; Bossa and Funk have their own
    // The sound of the chords from `fromIdx` to the end (`countIn` bars of clicks before).
    const build = (fromIdx: number, countIn: number) => {
      const starts: number[] = [];
      let total = 0;
      scaled.slice(fromIdx).forEach((c) => {
        starts.push(total);
        total += c.beats;
      });
      const part = scaled.slice(fromIdx).map((c, k) => ({
        ...c,
        // A chord struck just before its bar (comping.ts): on the 1 when nothing comes before it.
        hits: c.hits && own ? (o.style === "jazz" ? swingHits(k ? c.hits : c.hits.map((h) => (h[0] < 0 ? ([0, h[1], h[2] ?? "o"] as GuitarHit) : h)), o.tempo) : c.hits) : grooveHits(o.style, c.beats, o.tempo, starts[k]),
        comp: o.guitar ? c.comp.slice().sort((a, b) => a - b) : null,
        strokes: o.guitar && (o.style === "jazz" || o.style === "bossa") ? (k ? c.strokes : fromTheOne(c.strokes)) : undefined,
      }));
      return renderSwing({ style: o.style, chords: part, tempo: o.tempo, metronome: !!o.metronome, volume: o.volume, countIn, guitarLevel: o.guitarLevel });
    };
    const old = o.onTakeOver ? pad.current : null; // it plays on while the next one is mixed
    if (!old) setPreparing(true);
    await new Promise((r) => setTimeout(r, 30));
    if (my !== token.current) return;
    // FS-97: looping, the sound loops by itself — a start in the middle of the grid is an intro heard once (as the
    // count-in), followed by the whole grid, which loops. Before, every pass was mixed again and started over at the
    // end of the one before: a pause at every repeat.
    const first = build(from, o.countIn ?? 0);
    const whole = o.loop && from > 0 ? build(0, 0) : null;
    const msOf = (r: { mix: Float32Array; rate: number }) => (r.mix.length / r.rate) * 1000;
    let mix = first.mix;
    if (whole) {
      mix = new Float32Array(first.mix.length + whole.mix.length);
      mix.set(first.mix);
      mix.set(whole.mix, first.mix.length);
    }
    const pre = first.countInMs;
    const introMs = whole ? msOf(first) : pre;
    const loopMs = whole ? msOf(whole) : msOf(first) - pre;
    const ready = await preparePads(
      mix,
      !!o.loop,
      () => {
        if (my !== token.current) return;
        // Not looping: the end. Looping, only when the phone could not load the loop's second player: started again.
        if (o.loop) start(chords, 0, { ...o, countIn: 0, onTakeOver: undefined }, onIndex, onEnd, onCount);
        else {
          stop();
          onEnd?.();
        }
      },
      first.rate,
      o.loop ? introMs : 0,
    );
    const delay = ready && old ? await handOver(old, grid.current, ready.leadMs, () => my === token.current) : 0;
    if (my !== token.current || delay === null) {
      ready?.cancel();
      return;
    }
    const p = ready?.begin(delay);
    setPreparing(false);
    if (!p) {
      stop();
      onEnd?.();
      return;
    }
    if (old) {
      old.stop(Math.max(0, delay - 25), 30); // silent just as the next 1 falls
      onCount?.(null);
    } else pad.current?.stop();
    pad.current = p;
    grid.current = { preMs: pre, barMs: B * beat };
    o.onTakeOver?.();
    // The guitar played note by note (web, or its samples not decoded yet), on the same grid as the mix: the first
    // pass (and the whole grid after a start in the middle) now, then each pass of the loop 1.5 s before it starts.
    const live = !first.guitarMixed && o.guitar;
    const loopNotes = live ? (whole ? whole.live : first.live.map((n) => ({ ...n, at: n.at - pre })).filter((n) => n.at >= 0)) : [];
    if (live) playChordNotes((whole ? [...first.live, ...whole.live.map((n) => ({ ...n, at: n.at + introMs }))] : first.live).map((n) => ({ ...n, at: n.at + delay })), o.volume * 0.85);
    let loopState: LoopState = { pass: 0, last: 0, scheduled: 0 };
    if (poll.current) clearInterval(poll.current);
    poll.current = setInterval(() => {
      const pos = p.positionMs();
      if (live && o.loop) {
        const t = loopTick(loopState, pos, introMs, loopMs, 1500);
        loopState = t.state;
        if (t.scheduleIn !== undefined) playChordNotes(loopNotes.map((n) => ({ ...n, at: n.at + t.scheduleIn! })), o.volume * 0.85, true);
      }
      if (pos < pre) {
        onCount?.((Math.floor(pos / beat) % B) + 1);
        onIndex(from);
        return;
      }
      if (pre) onCount?.(null);
      // The chord heard — or, with leadMs, the one about to be heard (Impro shows the next scale just before the change).
      const h = heardPosition(pos, { preMs: pre, introMs, beatMs: beat, partFrom: from });
      const { i, beat: into } = chordAt(h.beat, scaled.map((c) => c.beats), h.from, (o.leadMs ?? 0) / beat, !!o.loop);
      onIndex(i, into);
    }, 100);
  };

  return { start, stop, preparing, active };
}
