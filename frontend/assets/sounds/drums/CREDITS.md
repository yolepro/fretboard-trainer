# Drum sounds

Hits of the **DRS Kit** by DrumGizmo, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/):
https://github.com/sfzinstruments/DrumGizmo.DRSKit

Changes: each hit is a mono mix of its close mic(s), the overheads and the room mics, trimmed and faded, at
44 100 Hz (`scripts/restore-drums.py`). `scripts/build-drums.py` turns them into `src/audio/drums.ts`.

`xstick`, `shaker_a/b/c` and `crash_big` (bossa, funk) are made by `scripts/make-drum-extras.py`: the cross-stick and
the big crash from the kit's own snare and crash (filtered, pitched lower, with a noise wash); the shaker synthesized
(PhISEM, after Perry Cook).
