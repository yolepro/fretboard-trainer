import { useEffect, useRef, useState } from "react";

import { addMetronome, renderSwing, withCountIn } from "@/src/audio/backing";
import { grooveHits, type GrooveStyle } from "@/src/audio/groove";
import { loopTick, type LoopState } from "@/src/audio/loop";
import { mixLevels } from "@/src/audio/mix";
import { RATE as PAD_RATE, playPads, synthPads, type PadPlayback } from "@/src/audio/pad";
import { PATTERNS, swingRatio } from "@/src/audio/patterns";
import { mixNoteInto, pcmRate } from "@/src/audio/render";
import { playChordNotes, stopChordNotes, type ChordNote } from "@/src/audio/sampler";
import { resumeWebAudio } from "@/src/audio/webAudio";
import type { GrooveValue } from "@/src/components/GroovePicker";
import { useKeepAwakeWhile } from "@/src/keepAwake";
import { PHRASE_BEATS, lineOf, noteAt, soundOf, type ChromaExample } from "@/src/music/chromaLines";

const COMP = { maj7: [52, 55, 59], dom7: [52, 55, 58] }; // C∆7 and C7 without their root: the bass has it

const DISPLAY_LEAD_MS = 90; // as render.ts

/**
 * A phrase over its accompaniment, mixed into ONE sound (the metronome and the count-in too): what falls on the beat is
 * on the beat. The screen follows the sound's own clock. On the web the guitar is played live, on the same clock.
 */
export function useChromaPlayback(o: { tempo: number; loop: boolean; metronome: boolean; groove: GrooveValue; volume: number; countIn: number }) {
  const [playing, setPlaying] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [count, setCount] = useState<number | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const pad = useRef<PadPlayback | null>(null);
  const raf = useRef<ReturnType<typeof requestAnimationFrame> | null>(null);
  const token = useRef(0); // a newer start or a stop cancels the sound being prepared
  useKeepAwakeWhile(playing);

  const silence = () => {
    token.current += 1;
    pad.current?.stop();
    pad.current = null;
    if (raf.current !== null) cancelAnimationFrame(raf.current);
    raf.current = null;
    stopChordNotes();
  };
  const stop = () => {
    silence();
    setPlaying(false);
    setPreparing(false);
    setCount(null);
    setActive(null);
  };
  useEffect(() => silence, []);
  useEffect(() => stop, [o.tempo, o.loop, o.metronome, o.groove, o.volume, o.countIn]); // eslint-disable-line react-hooks/exhaustive-deps

  const play = async (example: ChromaExample) => {
    stop();
    const my = token.current;
    resumeWebAudio();
    setPlaying(true);
    setPreparing(true);
    await new Promise((r) => setTimeout(r, 30)); // the button turns first
    if (my !== token.current) return;
    const { tempo, loop, metronome, groove, volume } = o;
    const beat = 60000 / tempo;
    const dom = example.chord === "dom7";
    const comp = dom ? COMP.dom7 : COMP.maj7;
    let mix: Float32Array;
    let rate: number;
    let preMs: number;
    const live: ChordNote[] = [];
    if (groove.style === "none") {
      rate = pcmRate() || PAD_RATE;
      const pads = synthPads([{ bass: 36, notes: comp, ms: PHRASE_BEATS * beat }], volume * 0.7, rate);
      if (metronome) addMetronome(pads, rate, beat, volume);
      const counted = withCountIn(pads, rate, beat, o.countIn, volume);
      mix = counted.mix;
      preMs = counted.preMs;
    } else {
      const style = groove.style as GrooveStyle;
      const r = renderSwing({
        style,
        chords: [{ root: 0, tones: [4, 7, dom ? 10 : 11], beats: PHRASE_BEATS, hits: grooveHits(style, PHRASE_BEATS, tempo), comp: groove.guitar ? comp : null }],
        tempo,
        metronome,
        volume: volume * 0.8, // under the phrase
        countIn: o.countIn,
        guitarLevel: 0.6,
      });
      mix = r.mix;
      rate = r.rate;
      preMs = r.countInMs;
      if (!r.guitarMixed) live.push(...r.live);
    }
    const off = groove.style !== "none" && PATTERNS[groove.style as GrooveStyle].swing ? swingRatio(tempo) : 0.5;
    const notes = soundOf(lineOf(example), off);
    const mixed = pcmRate() === rate; // iPhone, Android: the phrase is in the sound too
    notes.forEach((n) => {
      const at = preMs + n.beat * beat;
      if (mixed) mixNoteInto(mix, n.midi, Math.round((at * rate) / 1000), 0.9 * volume * mixLevels.guitar, Math.round((n.beats * beat * rate) / 1000));
      else live.push({ midi: n.midi, at, len: n.beats * beat });
    });
    const p = await playPads(mix, loop, () => my === token.current && stop(), rate, loop ? preMs : 0);
    if (my !== token.current) return p?.stop();
    setPreparing(false);
    if (!p) return stop();
    pad.current = p;
    if (live.length) playChordNotes(live, volume);
    const loopMs = PHRASE_BEATS * beat;
    const again = live.map((x) => ({ ...x, at: x.at - preMs }));
    let state: LoopState = { pass: 0, last: 0, scheduled: 0 };
    // Followed at every frame, between two looks at the player's clock (4 a second), and lit a little ahead: the time to
    // draw it, so that it is seen when it is heard (as in S'exercer).
    let seen = { pos: p.positionMs(), at: Date.now() };
    const frame = () => {
      if (my !== token.current) return;
      const now = Date.now();
      if (now - seen.at > 250) {
        seen = { pos: p.positionMs(), at: now };
        if (loop && again.length) {
          const t = loopTick(state, seen.pos, preMs, loopMs, 1500);
          state = t.state;
          if (t.scheduleIn !== undefined) playChordNotes(again.map((x) => ({ ...x, at: x.at + t.scheduleIn! })), volume, true);
        }
      }
      const pos = seen.pos + (now - seen.at) + DISPLAY_LEAD_MS;
      setCount(pos < preMs ? (Math.floor(pos / beat) % 4) + 1 : null);
      setActive(pos < preMs ? null : noteAt(notes, (pos - preMs) / beat, loop));
      raf.current = requestAnimationFrame(frame);
    };
    raf.current = requestAnimationFrame(frame);
  };
  return { play, stop, playing, preparing, count, active };
}
