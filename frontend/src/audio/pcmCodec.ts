/**
 * The recorded sounds in the code, with nothing lost: 16-bit samples packed as FLAC does (a fixed predictor, then Rice
 * codes — half the size of the plain samples, or less), base64. Written by scripts/pcmpack.py.
 */
const CODES = new Uint8Array(128);
"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/".split("").forEach((c, i) => (CODES[c.charCodeAt(0)] = i));
const BLOCK = 256;

/** A sound, unpacked as far as it is needed: a short chord does not pay for the two seconds its strings could ring. */
export type Packed = { length: number; upTo: (n: number) => Int16Array };

export function openPcm(b64: string): Packed {
  const chars = b64.length;
  let at = 0;
  let acc = 0; // the next bits, from the top of a 32-bit word
  let have = 0;
  const take = (n: number) => {
    while (have < n) {
      acc |= CODES[b64.charCodeAt(at++)] << (26 - have);
      have += 6;
    }
    const v = acc >>> (32 - n);
    acc <<= n;
    have -= n;
    return v;
  };
  const length = take(16) * 65536 + take(16);
  let out = new Int16Array(0);
  let done = 0;
  let p1 = 0, p2 = 0, p3 = 0; // the last three samples
  const upTo = (wanted: number) => {
    const goal = Math.min(length, Math.ceil(wanted / BLOCK) * BLOCK);
    if (goal <= done) return out;
    if (goal > out.length) {
      const more = new Int16Array(Math.min(length, Math.max(goal, out.length * 2)));
      more.set(out);
      out = more;
    }
    let bits = acc, n = have, c = at, a = p1, b = p2, d = p3;
    while (done < goal) {
      acc = bits;
      have = n;
      at = c;
      const order = take(2);
      const k = take(4);
      bits = acc;
      n = have;
      c = at;
      const to = Math.min(length, done + BLOCK);
      for (let i = done; i < to; i++) {
        // The high part: zeros, up to a 1.
        let u = 0;
        while (bits === 0) {
          if (c >= chars) throw new Error("pcmCodec: not a packed sound");
          u += n;
          bits = CODES[b64.charCodeAt(c++)] << 26;
          n = 6;
        }
        const zeros = Math.clz32(bits);
        u += zeros;
        bits = zeros === 31 ? 0 : bits << (zeros + 1);
        n -= zeros + 1;
        if (k) {
          while (n < k) {
            bits |= CODES[b64.charCodeAt(c++)] << (26 - n);
            n += 6;
          }
          u = (u << k) | (bits >>> (32 - k));
          bits <<= k;
          n -= k;
        }
        const r = u & 1 ? -((u + 1) >> 1) : u >> 1;
        const v = order === 0 ? r : order === 1 ? r + a : order === 2 ? r + 2 * a - b : r + 3 * (a - b) + d;
        d = b;
        b = a;
        a = v;
        out[i] = v;
      }
      done = to;
    }
    acc = bits;
    have = n;
    at = c;
    p1 = a;
    p2 = b;
    p3 = d;
    return out;
  };
  return { length, upTo };
}

export const decodePcm = (b64: string): Int16Array => {
  const s = openPcm(b64);
  return s.upTo(s.length);
};
/** The same between -1 and 1, for the sounds that are filtered before they are mixed. */
export function decodeFloat(b64: string): Float32Array {
  const s = decodePcm(b64);
  const out = new Float32Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s[i] / 32768;
  return out;
}
