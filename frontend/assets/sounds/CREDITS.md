# Guitar sounds

`E2.mp3` … `D5.mp3` (35 notes): the `guitar-acoustic` samples of **tonejs-instruments** by Nicholaus P. Brosowsky,
https://github.com/nbrosowsky/tonejs-instruments, licensed under
[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). First recorded by the
[University of Iowa Electronic Music Studios](http://theremin.music.uiowa.edu/).

Changes: the mp3 files are the originals; `scripts/build-pcm.py` trims, fades and resamples them to 22 050 Hz
(`src/audio/pcm.native.ts`).

# Electric bass sounds

`src/audio/bassPcm.ts`: ten notes (E1 to G3) of the `bass-electric` samples of tonejs-instruments (same author, same
licence), first recorded by [Karoryfer](https://www.karoryfer.com/karoryfer-samples). Changes: `scripts/build-bass.py`
trims, fades, levels and resamples them to 22 050 Hz.

Drums: see `drums/CREDITS.md`.
