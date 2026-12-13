// The metronome and count-in click, the same everywhere (FS-65 — 1.119).
//
// Two sounds, chosen in Réglages › Audio › Son du métronome: the claves (wood, the default) or an electronic « tick ».
// Whatever the screen, a click is:
//   - the accented sound on the 1 of the bar, the soft one on the other beats;
//   - at the level CLICK_LEVEL × Réglages › Volume × Mixage › Métronome.
// Live clicks (sampler.playClick) use the WAV files of CLICK_ASSETS; clicks mixed into a rendered sound (render.ts,
// backing.ts, the pads) use the same sounds as PCM (clickPcm.ts, on every platform), so both are heard alike.
import { CLAVE_HIGH, CLAVE_LOW, CLICK_RATE, TICK_HIGH, TICK_LOW } from "@/src/audio/clickPcm";
import { mixLevels } from "@/src/audio/mix";

export type ClickSound = "clave" | "tick";

export const CLICK_ASSETS: Record<ClickSound, { high: number; low: number }> = {
  clave: { high: require("../../assets/sounds/clave_high.wav"), low: require("../../assets/sounds/clave_low.wav") },
  tick: { high: require("../../assets/sounds/tick_high.wav"), low: require("../../assets/sounds/tick_low.wav") },
};

/** The level of every click, before the volume and the mix. */
export const CLICK_LEVEL = 0.8;

let current: ClickSound = "clave";
export function setClickSound(s: ClickSound) {
  current = s;
}
export function clickSound(): ClickSound {
  return current;
}

/** The asset to play live for a beat of the bar (0: the 1, accented). */
export function clickAsset(beatInBar: number) {
  return beatInBar === 0 ? CLICK_ASSETS[current].high : CLICK_ASSETS[current].low;
}

// ---- PCM, for the mixed sounds ----
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function decode(b64: string): Float32Array {
  const clean = b64.replace(/=+$/, "");
  const bytes = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const a = B64.indexOf(clean[i]);
    const b = B64.indexOf(clean[i + 1]);
    const c = i + 2 < clean.length ? B64.indexOf(clean[i + 2]) : 0;
    const d = i + 3 < clean.length ? B64.indexOf(clean[i + 3]) : 0;
    const n = (a << 18) | (b << 12) | (c << 6) | d;
    if (o < bytes.length) bytes[o++] = (n >> 16) & 255;
    if (o < bytes.length) bytes[o++] = (n >> 8) & 255;
    if (o < bytes.length) bytes[o++] = n & 255;
  }
  const out = new Float32Array(bytes.length >> 1);
  for (let i = 0; i < out.length; i++) {
    const v = bytes[2 * i] | (bytes[2 * i + 1] << 8);
    out[i] = (v >= 32768 ? v - 65536 : v) / 32768;
  }
  return out;
}

const pcmCache = new Map<string, Float32Array>();
/** The click (accented or not) of the chosen sound, at `rate`. */
export function clickPcm(rate: number, accent: boolean): Float32Array {
  const key = `${current}:${accent ? 1 : 0}:${rate}`;
  let s = pcmCache.get(key);
  if (!s) {
    const src = decode(current === "tick" ? (accent ? TICK_HIGH : TICK_LOW) : accent ? CLAVE_HIGH : CLAVE_LOW);
    if (rate === CLICK_RATE) s = src;
    else {
      const n = Math.floor((src.length * rate) / CLICK_RATE);
      s = new Float32Array(n);
      const step = CLICK_RATE / rate;
      for (let i = 0; i < n; i++) {
        const x = i * step;
        const j = x | 0;
        const a = src[j];
        const b = j + 1 < src.length ? src[j + 1] : a;
        s[i] = a + (b - a) * (x - j);
      }
    }
    pcmCache.set(key, s);
  }
  return s;
}

/** Adds a click at `at` (samples) to a mix at `rate`: the 1 of the bar if `accent`. `volume`: Réglages › Volume. */
export function mixClick(mix: Float32Array, rate: number, at: number, accent: boolean, volume: number) {
  const src = clickPcm(rate, accent);
  const gain = volume * mixLevels.click * CLICK_LEVEL;
  const end = Math.min(src.length, mix.length - at);
  for (let i = Math.max(0, -at); i < end; i++) mix[at + i] += src[i] * gain;
}
