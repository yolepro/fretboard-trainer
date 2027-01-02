// Les échantillons embarqués : sans perte (16 bits) et en 44,1 kHz, pour que rien ne soit compressé avant le mixage.
import { decodePcm, openPcm } from "@/src/audio/pcmCodec";
import { BASS, GUITAR, KIT, KIT_RATE, NYLON, STRING_RATE } from "@/src/audio/bandPcm";
import { CLICK_RATE } from "@/src/audio/clickPcm";
import { DRUMS, DRUM_RATE } from "@/src/audio/drums";
import { NOTES, PCM_RATE } from "@/src/audio/pcm.native";

test("le décodage rend exactement les échantillons d’origine : silence, maximum, bruit, son pur", () => {
  // Écrit par scripts/pcmpack.py : 300 échantillons, de quoi passer d'un bloc à l'autre.
  const want = Array.from({ length: 300 }, (_, i) => (i < 20 ? 0 : i < 22 ? 32767 : i < 24 ? -32768 : i < 150 ? Math.round(20000 * Math.sin(i / 7)) : ((i * 7919) % 65536) - 32768));
  expect(Array.from(decodePcm(SAMPLE))).toEqual(want);
});

test("décodé au fur et à mesure, le son est le même qu’en une fois ; on n’en décode pas plus que demandé", () => {
  const data = GUITAR["56m0"][1];
  const whole = decodePcm(data);
  const s = openPcm(data);
  expect(s.length).toBe(whole.length);
  for (const n of [1, 300, 300, 5000, 20000, 20001, s.length, s.length + 999]) expect(Array.from(s.upTo(n).slice(0, Math.min(n, s.length)))).toEqual(Array.from(whole.slice(0, n)));
  expect(openPcm(data).upTo(1000).length).toBeLessThan(2000);
});

test("tous les sons du mixage sont en 44,1 kHz", () => {
  expect({ STRING_RATE, KIT_RATE, CLICK_RATE, DRUM_RATE, PCM_RATE }).toEqual({ STRING_RATE: 44100, KIT_RATE: 44100, CLICK_RATE: 44100, DRUM_RATE: 44100, PCM_RATE: 44100 });
});

test("chaque son embarqué se décode, sonne et finit sans coupure", () => {
  const all = { ...DRUMS, ...NOTES, ...Object.fromEntries(Object.entries({ BASS, GUITAR, NYLON, KIT }).flatMap(([k, b]) => Object.entries(b).map(([n, [, d]]) => [k + n, d]))) };
  for (const [name, data] of Object.entries(all)) {
    const s = decodePcm(data);
    const top = s.reduce((t, x) => Math.max(t, Math.abs(x)), 0);
    expect([name, s.length > 2000, top > 1000, Math.abs(s[s.length - 1]) < 0.03 * top]).toEqual([name, true, true, true]);
  }
});

/** La part du son au-dessus de 11 kHz, en dB : ce qu'un mixage en 22 kHz ne peut pas rendre. */
const air = (s: Int16Array) => {
  let all = 0, high = 0;
  const N = 1024;
  for (let k = 1; k < N / 2; k += 3) {
    let re = 0, im = 0;
    for (let i = 0; i < N; i++) {
      const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
      re += s[i + 200] * w * Math.cos((2 * Math.PI * k * i) / N);
      im += s[i + 200] * w * Math.sin((2 * Math.PI * k * i) / N);
    }
    all += re * re + im * im;
    if ((k * 44100) / N > 11025) high += re * re + im * im;
  }
  return 10 * Math.log10(high / all);
};
test("les cymbales ont retrouvé leurs aigus, au-dessus de 11 kHz", () => {
  for (const n of ["hat_a", "hat_b", "hat_open", "crash", "ride_a", "ride_b", "ride_skip"] as const) expect([n, air(decodePcm(DRUMS[n])) > -25]).toEqual([n, true]);
});
const SAMPLE = "AAABLHYACAAgAIACAAgAIACAAgAIACAAgAIACAAgAIACAAgAIACAAAf/0AAAAP/2AAAzxtOHOPx1b721Vqp58GSzhi4aKTKn1qrq1ovzseLOa06tc7ZA2PNcjTgzjMdK+6tUKqCe8krIYaGpkz59urBta79PHlzndOvXP2P9j3XF0284fHNvs7Umqbns5KWF9hspNafkqxrXS/Yx7M6DTu10tkDY+1xNNrOGxyL7C1EqlJ66SeheIbeTdn6as215v28e/Oj08ddHY/2PdcHTXzgccO+ptPao+elkl4W+HAk5J/KrUtfr+LH0zqNPTXU2QtjzXA01s37HAvpLTqqInoJJCFohxZOuf3q2bYO/nAEpy93nu893nu893nu893gACIhe7z3ee7z3ee7z3ee7wABEQvd57vPd57vPd57vPd4AAiIXu893nu893nu893nu893gACIhe7z3ee7z3ee7z3ee7wABEQvd57vPd57vPd57vPd4AAiIXu893nu893nu893nu8AAREL3ee7z3ee7z3ee7z3ee7wABEQvd57vPd57vPd57vPd4AAiIXu893nu893nu893nu8AAREL3ee7z3ee7z3ee7z3eAAIiF7vPd57vPd57vPd57vPd4AAiIXu893nu893nu893nvu8AhEP3e+733e+733e+733eAQiH7vfd77vfd77vfd77vfd4BCIfu993vu993vu993vu8AhEP3e+733e+733e+733eAQiH7vfd77vfd77vfd77vAIRD93g";
