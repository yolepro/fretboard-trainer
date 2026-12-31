#!/usr/bin/env python3
"""Builds src/audio/bandPcm.ts: the jazz band — a double bass (pizzicato), a hollow-body guitar and a jazz drum kit —
as IMA ADPCM (4 bits a sample, mono, base64). The sources are CC0:
  bass    https://github.com/sfzinstruments/karoryfer.meatbass            Samples/pizz
  guitar  https://github.com/sfzinstruments/karoryfer.black-and-green-guitars   Samples/black (a Hofner Club)
  drums   https://github.com/sfzinstruments/virtuosity_drums              Samples/{oh,room,mid,snaremic,kickmic}
  nylon   https://github.com/freepats/spanish-classical-guitar            samples
The tone (filters) and the balance between the three were set with the user on a mock-up (« All of Me », 180 bpm,
31/12/2026) and are baked into the samples here: backing.ts only plays them.
Run from frontend/ (needs ffmpeg, numpy, scipy): python3 scripts/build-band.py <meatbass> <black-and-green> <virtuosity> <classical>"""
import base64, glob, os, re, subprocess, sys

import numpy as np
from scipy.signal import butter, resample_poly, sosfilt, sosfiltfilt

SR = 44100
BASS_DIR, GUITAR_DIR, DRUMS_DIR, NYLON_DIR = sys.argv[1:5]
PC = dict(c=0, db=1, d=2, eb=3, e=4, f=5, gb=6, g=7, ab=8, a=9, bb=10, b=11)

def read(p):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(float)

def filt(x, kind, f, order=2):
    return sosfilt(butter(order, f, kind, fs=SR, output="sos"), x, axis=0)

def peak(x, f, g, q):
    A = 10 ** (g / 40); w = 2 * np.pi * f / SR; a = np.sin(w) / (2 * q)
    b = np.array([1 + a * A, -2 * np.cos(w), 1 - a * A]); c = np.array([1 + a / A, -2 * np.cos(w), 1 - a / A])
    return sosfilt(np.r_[b, c][None] / c[0], x, axis=0)

def start(x):  # from just before the hit
    e = abs(x).max(1); return x[max(0, int(np.argmax(e > 0.06 * e.max())) - 30):]

def pluck_start(x):  # every note's attack at the same place: 6 ms before the string really sounds
    m = abs(x[: SR // 4]).max(1); e = np.sqrt(np.convolve(m ** 2, np.ones(132) / 132, "same"))
    y = x[max(0, int(np.argmax(e > 0.5 * e.max())) - 265):].copy(); y[:88] *= np.linspace(0, 1, 88)[:, None]; return y

def level(x, sec):
    return x / np.sqrt((x[: int(sec * SR)] ** 2).mean())

def bass(x):
    x = np.r_[x[: int(1.8 * SR)], np.zeros((200, 1))]
    x = filt(filt(x, "highpass", 38), "lowpass", 3200, 1)
    for f, g, q in ((85, 3, 0.8), (700, -4, 0.7), (2500, -5, 0.7)): x = peak(x, f, g, q)
    # the low end's 2nd and 3rd harmonics, so a phone's speaker lets it be heard
    lo = filt(filt(x, "lowpass", 220), "highpass", 45) / 3.72486; h = np.tanh(1.6 * lo + 0.35) - np.tanh(0.35)
    h = filt(filt(h, "highpass", 140), "lowpass", 700)
    return (x / 1.36102 + 0.8 * h / 0.160047 * 0.45) * 0.138772

EQ = [(113.1, 2.29), (226.3, 2.57), (452.5, -0.21), (894.4, -4.9), (1767.8, -3.48), (3535.5, -4.9),
      (113.1, -0.14), (226.3, 0.69), (452.5, 0.03), (894.4, -3.2), (1767.8, 0.6), (3535.5, -4.9)]
def guitar(x):
    x = filt(filt(x, "highpass", 75), "lowpass", 3600)
    for f, g in EQ: x = peak(x, f, g, 1.0)
    return x * 0.0587416

NYLON_EQ = [(113.1, -2.51), (226.3, 1.23), (452.5, -0.91), (894.4, -4.9), (1767.8, -4.54), (3535.5, -4.9),
            (113.1, -2.22), (226.3, 0.66), (452.5, -0.61), (894.4, -1.93), (1767.8, -0.33), (3535.5, -4.9)]
def nylon(x):  # played with the fingers: the flesh of the fingertip rounds the start and hushes its click
    x = x.copy(); n = int(0.014 * SR); x[:n] *= (0.5 - 0.5 * np.cos(np.pi * np.arange(n) / n))[:, None]
    dull = sosfiltfilt(butter(1, 1000, fs=SR, output="sos"), x, axis=0); k = 0.95 * np.exp(-np.arange(len(x)) / (0.14 * SR))[:, None]
    x = filt(filt(x * (1 - k) + dull * k, "highpass", 75), "lowpass", 3500, 1)
    for f, g in NYLON_EQ: x = peak(x, f, g, 1.0)
    return x * 0.0832717

STEPS = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767]
def adpcm(v):
    p = i = 0; out = []
    for s in v:
        st = STEPS[i]; d = int(s) - p; c = 0
        if d < 0: c = 8; d = -d
        q = st >> 3
        for bit, h in ((4, st), (2, st >> 1), (1, st >> 2)):
            if d >= h: c |= bit; d -= h; q += h
        p = max(-32768, min(32767, p - q if c & 8 else p + q)); i = max(0, min(88, i + (-1, -1, -1, -1, 2, 4, 6, 8)[c & 7])); out.append(c)
    return out + [0] * (len(out) % 2)

def pack(x, rate, sec, fade):
    up, down = {12000: (40, 147), 22050: (1, 2)}[rate]
    y = resample_poly(np.r_[x.mean(1), np.zeros(4410)], up, down)[: int(sec * rate)].copy()
    n = min(len(y), int(fade * rate)); y[-n:] *= np.linspace(1, 0, n); top = abs(y).max()
    c = adpcm(np.round(y / top * 30000))
    return f'[{top:.4f}, "{base64.b64encode(bytes(c[i] | c[i + 1] << 4 for i in range(0, len(c), 2))).decode()}"]'

out = {"BASS": {}, "GUITAR": {}, "NYLON": {}, "KIT": {}}
for name in ("gb1", "a1", "c2", "eb2", "gb2", "a2", "c3", "eb3"):
    m = PC[name[:-1]] + 12 * (int(name[-1]) + 1)
    for v, n in ((2, "p"), (3, "f")):
        for r in (1, 2):
            x = read(f"{BASS_DIR}/Samples/pizz/{name}_vl{v}_rr{r}.wav").mean(1, keepdims=True)
            out["BASS"][f"{m}{n}{r - 1}"] = pack(bass(level(start(x), 0.3)), 12000, 1.75, 0.25)
for f in sorted(glob.glob(f"{GUITAR_DIR}/Samples/black/ord/twang_*_rr[12].wav")):
    a = re.match(r"twang_([a-g]b?)(\d)_(p|mf)_rr(\d)", os.path.basename(f))
    m = a and PC[a[1]] + 12 * int(a[2])  # the files are named an octave up
    if a and 40 <= m <= 78 and m % 2 == 0:  # one note in two: the others are shifted a half step
        out["GUITAR"][f"{m}{a[3][0]}{int(a[4]) - 1}"] = pack(guitar(level(pluck_start(read(f).mean(1, keepdims=True)), 0.2)), 12000, 2.4, 0.5)
for f in sorted(glob.glob(f"{NYLON_DIR}/samples/*.flac")):
    a = re.match(r"([A-G])(#?)(\d)", os.path.basename(f)); m = PC[a[1].lower()] + len(a[2]) + 12 * (int(a[3]) + 1)
    if 40 <= m <= 76:
        out["NYLON"][f"{m}"] = pack(nylon(level(pluck_start(read(f).mean(1, keepdims=True)), 0.2)), 12000, 2.4, 0.5)
MICS = (("oh", 1.0), ("room", 0.9), ("mid", 0.35), ("snaremic", 0.25), ("kickmic", 0.5))
def hit(key, name, sec, fade):
    t = None
    for m, g in MICS:
        for f in glob.glob(f"{DRUMS_DIR}/Samples/{m}/*/{m}_{name}.*"):
            x = read(f) * g; t = x if t is None else t[: len(x)] + x[: len(t)]
    out["KIT"][key] = pack(filt(start(t) * 2.41725, "lowpass", 9000, 1), 22050, sec, fade)
for r in range(1, 5):
    hit(f"ride{r - 1}", f"ride_ride_vl1_rr{r}", 2.4, 1); hit(f"rideHard{r - 1}", f"ride_ride_vl2_rr{r}", 2.4, 1)
    hit(f"foot{r - 1}", f"hh_pedal_vl2_rr{r}", 0.35, 0.1); hit(f"kick{r - 1}", f"kick_snoff_vl1_rr{r}", 0.45, 0.2)
for v in range(1, 4): hit(f"snare{v - 1}", f"snareoff_center_vl{v}", 0.45, 0.2)
# Bossa nova: the hi-hat closed, and the stick laid across the snare drum
for r in range(1, 5): hit(f"hat{r - 1}", f"hh_closed_vl2_rr{r}", 0.25, 0.1)
for v in range(5, 8): hit(f"stick{v - 5}", f"snareoff_crossstick_vl{v}", 0.35, 0.15)

T = "Record<string, [number, string]>"
lines = ["// Generated by scripts/build-band.py — do not edit. The jazz band (CC0: Karoryfer Meatbass, Karoryfer Black And",
         "// Green Guitars, Virtuosity Drums, FreePats Spanish classical guitar), IMA ADPCM, mono, base64. Each sound: [its peak, its samples].",
         "export const STRING_RATE = 12000; // the bass and the guitar: nothing above 5 kHz", "export const KIT_RATE = 22050;",
         "/** « midi, p soft or f / m firm, take »: 36p0, 52m1… */"]
for k, d in out.items():
    lines += [f"export const {k}: {T} = {{"] + [f'  "{n}": {v},' for n, v in d.items()] + ["};"]
open("src/audio/bandPcm.ts", "w").write("\n".join(lines) + "\n")
print({k: len(d) for k, d in out.items()}, os.path.getsize("src/audio/bandPcm.ts") // 1024, "Ko")
