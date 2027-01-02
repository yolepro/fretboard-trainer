#!/usr/bin/env python3
"""The sax and the piano of the Défis music (src/audio/gameScore.ts), played over the band. Called by build-ambiance.sh.
Both are public domain; only the finished music goes into the app, not the samples:
  sax    https://github.com/sfzinstruments/karoryfer.weresax      CC0, an alto, every note at two dynamics, twice
  piano  https://github.com/sfzinstruments/SplendidGrandPiano     public domain (Akai), a Steinway
python3 scripts/mix-solos.py <band.f32> <band.f32.json> <weresax> <splendid grand> <out.f32 at 44100>   (ffmpeg, numpy, scipy)"""
import glob, json, os, re, subprocess, sys

import numpy as np
from scipy.ndimage import map_coordinates
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

SR = 44100
band_raw, score_json, SAX, PIANO, out = sys.argv[1:6]
score = json.load(open(score_json))
band = resample_poly(np.fromfile(band_raw, np.float32).astype(float), SR // score["rate"], 1)
rng = np.random.default_rng(7)
NAMES = dict(c=0, db=1, d=2, eb=3, e=4, f=5, gb=6, g=7, ab=8, a=9, bb=10, b=11)
SHARP = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11}

def read(p):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(float)
def filt(x, kind, f, order=2):
    return sosfilt(butter(order, f, kind, fs=SR, output="sos"), x)
def ramp(n):
    return 0.5 - 0.5 * np.cos(np.pi * np.arange(n) / max(1, n))
def onset(x):
    e = np.sqrt(np.convolve(x[: SR // 2] ** 2, np.ones(220) / 220, "same"))
    return max(0, int(np.argmax(e > 0.08 * e.max())) - 60)

cache = {}
def sax_sample(midi, dyn, rr):
    key = (midi, dyn, rr)
    if key not in cache:
        name = {v: k for k, v in NAMES.items()}[midi % 12]
        x = read(f"{SAX}/Samples/alto/{name}{midi // 12 - 2}_{dyn}_rr{rr}_cnd.wav")
        x = x[onset(x):]
        cache[key] = x / np.sqrt((x[int(0.1 * SR): int(0.6 * SR)] ** 2).mean())
    return cache[key]

def sax(notes):
    """A line: the off-beats are tongued, the note on the beat slurred to them — what makes eighths swing on a horn."""
    y = np.zeros(len(band) + SR)
    for i, n in enumerate(notes):
        prev, nxt = (notes[i - 1] if i else None), (notes[i + 1] if i + 1 < len(notes) else None)
        touches = lambda a, b: a and b and b["t"] - (a["t"] + a["d"]) < 0.03
        slur_in = touches(prev, n) and not n["off"]
        slur_out = touches(n, nxt) and not nxt["off"]
        long = n["d"] > 0.3
        top = (n["midi"] - 64) / 16
        force = np.clip(0.45 + 0.25 * top + (0.2 if long else 0) + (0.12 if n["off"] else -0.05) + rng.normal(0, 0.05), 0.15, 1)
        rr = 1 + i % 2
        soft, loud = sax_sample(n["midi"], "p", rr), sax_sample(n["midi"], "f", rr)
        dur = n["d"] - (0 if slur_out or long else 0.025)
        fade_in, rel = (0.022, 0.03) if slur_in else (0.004, 0.03)
        if not slur_out: rel = 0.07 if long else 0.045
        N = int((dur + rel) * SR); t = np.arange(N) / SR
        cents = np.zeros(N)
        if long and not slur_in: cents -= 70 * np.exp(-t / 0.035)  # scooped
        if n["d"] > 0.45:  # a vibrato that comes late, at the end of the long notes
            depth = 22 * np.clip((t - 0.28) / 0.35, 0, 1)
            cents += depth * np.sin(2 * np.pi * 5.3 * (t - 0.28))
        last = nxt is None
        if last: cents -= 260 * np.clip((t - dur + 0.25) / 0.3, 0, 1) ** 2  # the last note falls away
        where = (0.075 * SR if slur_in else 0) + np.cumsum(2 ** (cents / 1200))
        a, b = (map_coordinates(s, [where], order=3, mode="constant") for s in (soft, loud))
        v = a * np.sqrt(1 - force) * 0.8 + b * np.sqrt(force)
        v *= 0.6 + 0.55 * force
        k = int(fade_in * SR); v[:k] *= ramp(k)
        k = min(N, int((rel + (0.2 if last else 0)) * SR)); v[-k:] *= ramp(k)[::-1]
        at = int((n["t"] + 0.014 - (0.008 if slur_in else 0)) * SR); y[at: at + N] += v
    y = filt(filt(y[: len(band)], "highpass", 130), "lowpass", 7000, 1)
    return y

files = {}
for p in glob.glob(f"{PIANO}/Samples/*.flac"):
    layer, note, octave = re.match(r"(\w+) ([A-G]#?)(-?\d)\.flac", os.path.basename(p)).groups()
    files[(layer.upper(), SHARP[note] + (int(octave) + 2) * 12)] = p
def piano_sample(midi, layer):
    have = [m for l, m in files if l == layer]
    root = min(have, key=lambda m: abs(m - midi))
    key = (layer, root)
    if key not in cache:
        x = read(files[key]); x = x[onset(x): onset(x) + 3 * SR]
        cache[key] = x * (0.05 / np.sqrt((x[: SR // 5] ** 2).mean())) ** 0.85  # the recordings are uneven from one note to the next
    return cache[key], 2 ** ((midi - root) / 12)
def piano(groups):
    y = np.zeros(len(band) + 4 * SR)
    for notes, gain, layer in groups:
        for i, n in enumerate(notes):
            s, ratio = piano_sample(n["midi"], layer)
            N = int((n["d"] + 0.12) * SR)
            v = map_coordinates(s, [np.arange(N) * ratio], order=3, mode="constant")
            k = int(0.11 * SR); v[-k:] *= np.exp(-np.arange(k) / (0.03 * SR)) * ramp(k)[::-1]  # the damper
            accent = 1.1 if n["off"] else 0.92
            at = int((n["t"] + 0.006 + abs(rng.normal(0, 0.003))) * SR); y[at: at + N] += v * gain * accent * (1 + rng.normal(0, 0.06))
    return filt(y[: len(band)], "highpass", 90)

def loud(x, a, b):  # where a phone is heard
    return np.sqrt((filt(x[int(a * SR): int(b * SR)], "highpass", 300) ** 2).mean())
def over(x, notes, db):  # so many dB above the band, over the whole solo
    a, b = notes[0]["t"], notes[-1]["t"] + notes[-1]["d"]
    return x * loud(band, a, b) * 10 ** (db / 20) / loud(x, a, b)

s = over(sax(score["sax"]), score["sax"], 4)
p = over(piano([(score["piano"], 1, "FF"), (score["right"], 0.55, "MF"), (score["left"], 0.5, "MF")]), score["piano"], 4)
# A small room around both, so that they stand with the band.
ir = rng.normal(0, 1, int(0.45 * SR)) * np.exp(-np.arange(int(0.45 * SR)) / (0.09 * SR)); ir[: int(0.012 * SR)] = 0
ir = filt(ir, "lowpass", 4500); ir /= np.sqrt((ir ** 2).sum())
solo = s + p
mix = band + solo + 0.16 * fftconvolve(solo, ir)[: len(band)]
beat = 60 / 200
mix[-int(1.5 * beat * SR):] = 0
mix = np.where(abs(mix) > 0.7, np.sign(mix) * (0.7 + 0.28 * np.tanh((abs(mix) - 0.7) / 0.28)), mix)  # the few highest peaks, rounded
mix.astype(np.float32).tofile(out)
for name, x, n in (("sax", s, score["sax"]), ("piano", p, score["piano"])):
    print(f"{name}: {len(n)} notes, de {n[0]['t']:.1f} à {n[-1]['t'] + n[-1]['d']:.1f} s, crête {abs(x).max():.2f}")
if os.environ.get("STEMS"): s.astype(np.float32).tofile(os.environ["STEMS"] + "/sax.f32"); p.astype(np.float32).tofile(os.environ["STEMS"] + "/piano.f32")
