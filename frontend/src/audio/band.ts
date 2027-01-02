/**
 * The jazz band (31/12/2026, set with the user on a mock-up): a double bass, a hollow-body guitar and a jazz drum kit,
 * recorded (bandPcm.ts, CC0), mixed ahead by backing.ts. The samples carry their tone and their balance: a gain of 1
 * is the mock-up's level. Each sound is decoded on first use; the strings are read straight into the mix at the pitch
 * asked, so nothing is kept per note.
 */
import { biquad } from "@/src/audio/dsp";
import { openPcm, type Packed } from "@/src/audio/pcmCodec";

type Bank = typeof import("@/src/audio/bandPcm");
let bank: Bank | null = null;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const B = (): Bank => (bank ??= require("@/src/audio/bandPcm") as Bank);

/** A recording, kept in 16 bits and only as far as it is played: a sample is sound.upTo(…)[i] × g. */
type Recording = { sound: Packed; g: number };

const opened = new Map<string, Recording>();
function sound(kind: "BASS" | "GUITAR" | "NYLON" | "KIT", name: string): Recording {
  const key = kind + name;
  let s = opened.get(key);
  if (!s) {
    const [peak, data] = B()[kind][name];
    s = { sound: openPcm(data), g: peak / 32000 };
    opened.set(key, s);
  }
  return s;
}

const BASS_NOTES = [30, 33, 36, 39, 42, 45, 48, 51];
/** A string stopped: how it dies (seconds), and the little that rings on in the room. */
const ROOM = 0.06;
const ROOM_SEC = 0.11;

export type Pluck = {
  at: number; // samples
  end: number; // when it is stopped, in samples
  tau: number; // how fast it dies then, in seconds
  gain: number;
  firm: boolean; // the firm or the soft recording
  take: number; // two recordings of each note take turns
  wrap?: number; // what rings past the end goes on from that sample (the start of the loop)
};

export type PluckedBy = "bass" | "guitar" | "nylon";
let nylonNotes: number[] | null = null;
/** The recording to play a note from: its name and its pitch. */
function recording(who: PluckedBy, midi: number, firm: boolean, take: number): { src: Recording; base: number } {
  if (who === "guitar") {
    const base = Math.max(40, Math.min(78, midi - (midi % 2)));
    return { src: sound("GUITAR", `${base}${firm ? "m" : "p"}${take % 2}`), base };
  }
  if (who === "nylon") {
    // One recording a note: every other time, the neighbour's, shifted — never the same sound twice in a row.
    nylonNotes ??= Object.keys(B().NYLON).map(Number);
    const near = nylonNotes.slice().sort((a, b) => Math.abs(a - midi) - Math.abs(b - midi) || a - b);
    const base = take % 2 && Math.abs(near[1] - midi) <= 1 ? near[1] : near[0];
    return { src: sound("NYLON", `${base}`), base };
  }
  const base = BASS_NOTES.reduce((a, b) => (Math.abs(b - midi) < Math.abs(a - midi) ? b : a));
  return { src: sound("BASS", `${base}${firm ? "f" : "p"}${take % 2}`), base };
}

/** Adds a note of the bass or of a guitar. */
export function pluck(mix: Float32Array, rate: number, who: PluckedBy, midi: number, o: Pluck) {
  const guitar = who !== "bass";
  const { src: rec, base } = recording(who, midi, o.firm, o.take);
  const level = o.gain * rec.g;
  const k = (Math.pow(2, (midi - base) / 12) * B().STRING_RATE) / rate;
  const held = Math.max(0, o.end - o.at);
  const n = Math.min(Math.floor((rec.sound.length - 3) / k), held + Math.round((guitar ? ROOM_SEC * 4 : o.tau * 7) * rate));
  const src = rec.sound.upTo(Math.ceil(n * k) + 3);
  const die = Math.exp(-1 / (o.tau * rate));
  const fade = Math.exp(-1 / (ROOM_SEC * rate));
  let string = guitar ? 1 - ROOM : 1;
  let room = guitar ? ROOM : 0;
  const last = 60; // no click where the sound is cut
  for (let i = 0; i < n; i++) {
    let p = o.at + i;
    if (p >= mix.length) {
      if (o.wrap === undefined || mix.length <= o.wrap) break;
      p = o.wrap + ((p - mix.length) % (mix.length - o.wrap));
    }
    const x = i * k;
    const j = x | 0;
    const f = x - j;
    // Four points (Catmull-Rom): a straight line between two samples would dull and grain the notes.
    const a = j ? src[j - 1] : 0;
    const b = src[j];
    const c = src[j + 1];
    const d = src[j + 2];
    const y = b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
    if (i >= held) {
      string *= die;
      room *= fade;
    }
    const g = level * (string + room);
    mix[p] += y * (n - i < last ? (g * (n - i)) / last : g);
  }
}

export type KitName = "ride" | "rideHard" | "foot" | "kick" | "snare" | "hat" | "stick";
const TAKES: Record<KitName, number> = { ride: 4, rideHard: 4, foot: 4, kick: 4, snare: 3, hat: 4, stick: 3 };
/** Adds a hit of the jazz kit. */
export function kitHit(mix: Float32Array, rate: number, name: KitName, take: number, at: number, gain: number, wrap?: number) {
  const rec = sound("KIT", `${name}${take % TAKES[name]}`);
  const src = rec.sound.upTo(rec.sound.length);
  const level = gain * rec.g;
  const k = B().KIT_RATE / rate;
  const n = Math.floor((src.length - 1) / k);
  for (let i = 0; i < n; i++) {
    let p = at + i;
    if (p >= mix.length) {
      if (wrap === undefined || mix.length <= wrap) break;
      p = wrap + ((p - mix.length) % (mix.length - wrap));
    }
    const x = i * k;
    const j = x | 0;
    mix[p] += level * (src[j] + (src[j + 1] - src[j]) * (x - j));
  }
}

export type StrumNote = { at: number; nextAt: number; lenMs: number; notes: number[]; gain: number; touch: "short" | "held" | "ghost" | "approach"; soft?: boolean; spreadMs?: number; nylon?: boolean };
/**
 * Adds a chord of the guitar — `nylon`: the classical guitar, its strings plucked together by the fingers. Its strings a few ms apart, then all stopped by one gesture — always before the next
 * chord (`nextAt`), never one note cut while another rings over it. `take`: grows by one each time a note is played.
 */
export function strum(mix: Float32Array, rate: number, s: StrumNote, rnd: () => number, take: (midi: number) => number, wrap?: number) {
  const ms = rate / 1000;
  const ghost = s.touch === "ghost";
  const free = s.at + (s.lenMs + 50) * ms < s.nextAt;
  const end = Math.round(free ? s.at + s.lenMs * ms : Math.max(s.at + 20 * ms, s.nextAt - 30 * ms));
  const tau = Math.min(free ? { short: 0.03, held: 0.05, ghost: 0.012, approach: 0.02 }[s.touch] * (s.nylon ? 1.45 : 1) : 0.017, Math.max(0.006, (s.nextAt - end) / rate / 1.75));
  const spread = ghost ? 4 : ([6, 14, 14, 22][Math.floor(rnd() * 4)] * (s.spreadMs ?? 14)) / 14; // first string to last
  const fingers = s.nylon;
  const n = s.notes.length;
  const at0 = ghost ? 0 : s.at;
  const to = ghost ? new Float32Array(Math.round(0.3 * rate)) : mix;
  s.notes.forEach((midi, i) => {
    // The melody on top; the fingers weigh the strings more evenly.
    const voice = fingers ? (i === n - 1 ? 1.05 : i === 0 ? 0.98 : 0.8 + rnd() * 0.12) : i === n - 1 ? 1.1 : i === 0 ? 0.9 : 0.72 + rnd() * 0.16;
    const late = fingers ? rnd() * 3.5 : n > 1 ? (spread * i) / (n - 1) : 0;
    pluck(to, rate, fingers ? "nylon" : "guitar", midi, {
      at: at0 + Math.round(late * ms),
      end: at0 + end - s.at,
      tau,
      gain: s.gain * voice,
      firm: !s.soft && !ghost && s.touch !== "approach",
      take: take(midi),
      wrap: ghost ? undefined : wrap,
    });
  });
  if (!ghost) return;
  biquad(to, "lp", 1200, 0.7, rate);
  for (let i = 0; i < to.length && s.at + i < mix.length; i++) mix[s.at + i] += to[i];
}

/** Nothing above full scale: loud peaks are rounded off (from 0.75). */
export function softPeaks(mix: Float32Array) {
  for (let i = 0; i < mix.length; i++) {
    const x = mix[i];
    if (x > 0.75) mix[i] = 0.75 + 0.25 * Math.tanh((x - 0.75) * 4);
    else if (x < -0.75) mix[i] = -0.75 + 0.25 * Math.tanh((x + 0.75) * 4);
  }
}
