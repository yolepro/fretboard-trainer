#!/usr/bin/env python3
"""The drum hits of assets/sounds/drums/ at 44 100 Hz (1.184.0). They were kept at 22 050 Hz: everything above 11 kHz was
gone, half of what a cymbal is. Each one was found again in the DRS Kit (CC BY 4.0), with the mics it was mixed from
(at 40 to 80 dB from the file). The sound set with the user is kept as it was up to 8 kHz — the rides had been filtered —
and the kit gives back what is above, mixed from the same mics, at the same level, with the same end.
Run once, from frontend/:  python3 scripts/restore-drums.py <DrumGizmo.DRSKit>   then make-drum-extras.py and build-drums.py."""
import io, subprocess, sys, wave

import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.signal import butter, firwin, oaconvolve, resample_poly, sosfiltfilt

SR = 44100
KIT = sys.argv[1] + "/DrumGizmo/DRSKit/Samples/"
OLD = "a4aafa1"  # the last version with the hits at 22 050 Hz
CROSS = 8000
HITS = {"kick_a": ("Kdrum_with_contact", 20), "kick_b": ("Kdrum_with_contact", 22), "kick_bomb": ("Kdrum_without_contact", 14),
        "kick_feather": ("Kdrum_without_contact", 5), "snare_a": ("Snare", 45), "snare_b": ("Snare", 49), "snare_ghost": ("Snare", 12),
        "comp_a": ("Snare", 9), "comp_b": ("Snare", 14), "hat_a": ("Hihat_closed", 16), "hat_b": ("Hihat_closed", 13),
        "hat_open": ("Hihat_open", 12), "hat_foot": ("Hihat_foot", 6), "crash": ("Crash_right_tip", 9), "ride_a": ("Ride_tip", 8),
        "ride_b": ("Ride_tip", 11), "ride_skip": ("Ride_tip", 5)}
KICK = dict(AmbL=.3, AmbR=.3, Kdrum_back=.6, Kdrum_front=1, OHL=.35, OHR=.35)
SNARE = dict(AmbL=.4, AmbR=.4, OHL=.5, OHR=.5, Snare_bottom=.35, Snare_top=1)
HAT = dict(AmbL=.15, AmbR=.15, Hihat=1, OHL=.5, OHR=.5)
MICS = dict(kick=KICK, snare=SNARE, comp=SNARE, hat=HAT, crash=dict(AmbL=.35, AmbR=.35, Hihat=.2, OHL=1, OHR=1),
            ride=dict(AmbL=.35, AmbR=.35, OHL=1, OHR=1, Ride=1))

def mic(path, n):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.pad(np.frombuffer(raw, np.float32).astype(float), (0, n))[:n]

for name, (folder, k) in HITS.items():
    w = wave.open(io.BytesIO(subprocess.run(["git", "show", f"{OLD}:./assets/sounds/drums/{name}.wav"], capture_output=True, check=True).stdout))
    assert w.getframerate() == SR // 2
    old = resample_poly(np.frombuffer(w.readframes(w.getnframes()), "<i2") / 32768, 2, 1)
    n = len(old)
    full = sum(g * mic(f"{KIT}{folder}/{k}-{folder}-{m}.flac", n) for m, g in MICS[name.split("_")[0]].items())
    # How loud the kit's mix was in the file, and how it was faded: read where both have the sound.
    band = butter(4, (5000, 8800), "band", fs=SR, output="sos")
    a, b = sosfiltfilt(band, old), sosfiltfilt(band, full)
    head = slice(0, n // 2)
    gain = (a[head] @ b[head]) / (b[head] @ b[head])
    left = 10 * np.log10(((a[head] - gain * b[head]) ** 2).sum() / (a[head] ** 2).sum())
    s = 0.006 * SR
    env = np.clip(gaussian_filter1d(a * b, s) / np.maximum(gaussian_filter1d(b * b, s), 1e-15) / gain, 0, 1)
    env[: n // 2] = 1
    env = np.minimum(np.minimum.accumulate(env), np.linspace(n / (0.01 * SR), 0, n))
    low = firwin(801, CROSS, fs=SR)
    high = gain * full - oaconvolve(hi, low, "valid")
    x = oaconvolve(np.pad(old, 400), low, "valid") + high * env
    if abs(x).max() > 0.999: x *= 0.999 / abs(x).max()
    top = lambda y: 10 * np.log10((np.abs(np.fft.rfft(y))[int(11025 * n / SR):] ** 2).sum() / (np.abs(np.fft.rfft(y)) ** 2).sum())
    print(f"{name:13s} niveau {gain:6.3f}, écart au fichier {left:6.1f} dB ; au-dessus de 11 kHz : {top(old):6.1f} -> {top(x):6.1f} dB ; maximum {abs(x).max():.3f}")
    with wave.open(f"assets/sounds/drums/{name}.wav", "wb") as o:
        o.setnchannels(1); o.setsampwidth(2); o.setframerate(SR)
        o.writeframes((x * 32767).round().astype("<i2").tobytes())
