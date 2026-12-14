#!/usr/bin/env python3
"""Makes the drum sounds the DRS kit lacks (FS-77), into assets/sounds/drums/, from its own hits:
  xstick.wav      cross-stick (bossa): the snare's crack without its body, plus the « tock » of the shell
  shaker_a/b/c    a shaker (PhISEM, Perry Cook): grains knocking together, filtered by the tube; three takes
  crash_big.wav   a big crash (funk): the kit's crash a major third lower (a bigger cymbal), doubled, with a long wash
Then run scripts/build-drums.py. Run from frontend/: python3 scripts/make-drum-extras.py   (needs ffmpeg, numpy, scipy)."""
import subprocess, wave
import numpy as np
from scipy.signal import butter, lfilter, sosfilt

SR = 44100
D = "assets/sounds/drums/"
rng = np.random.default_rng(77)


def load(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(float)


def save(name, x, peak=0.95):
    x = np.asarray(x, float)
    x = x / (np.abs(x).max() + 1e-9) * peak
    with wave.open(D + name + ".wav", "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())


def pitch(x, cents):
    k = 2 ** (cents / 1200)  # < 1: lower and longer
    return np.interp(np.arange(0, len(x) - 1, k), np.arange(len(x)), x)


# cross-stick
snare = load(D + "snare_a.wav")
n = int(0.09 * SR)
t = np.arange(n) / SR
x = sosfilt(butter(2, 900 / (SR / 2), "high", output="sos"), snare[:n]) * np.exp(-t / 0.018)
x += 0.35 * np.abs(x).max() * np.sin(2 * np.pi * 560 * t) * np.exp(-t / 0.02)
save("xstick", x)

# shaker
for name, energy in (("shaker_a", 1.0), ("shaker_b", 0.8), ("shaker_c", 0.9)):
    n = int(0.11 * SR)
    t = np.arange(n) / SR
    env = np.minimum(t / 0.018, 1) * np.exp(-np.maximum(t - 0.018, 0) / 0.03) * energy
    hits = (rng.random(n) < 0.12 * env) * rng.uniform(0.3, 1, n)
    grains = lfilter([1], [1, -0.6], hits * rng.standard_normal(n))
    b, a = butter(2, [3200 / (SR / 2), 9500 / (SR / 2)], "band")
    save(name, lfilter(b, a, grains), 0.95 * energy)

# big crash
crash = load(D + "crash.wav")
low = pitch(crash, -420)[: int(1.5 * SR)]
mid = pitch(crash, -150)[: int(1.5 * SR)]
n = int(1.5 * SR)
t = np.arange(n) / SR
mix = np.zeros(n)
mix[: len(low)] += 1.2 * low
mix[: len(mid)] += 0.5 * mid
wash = rng.standard_normal(n) * np.minimum(t / 0.004, 1) * np.exp(-t / 0.4)
wash = sosfilt(butter(2, [1300 / (SR / 2), 11000 / (SR / 2)], "band", output="sos"), wash)
mix += 0.45 * np.abs(mix).max() * wash / np.abs(wash).max()
fade = int(0.4 * SR)
mix[-fade:] *= np.linspace(1, 0, fade) ** 2
save("crash_big", mix)
print("ok")
