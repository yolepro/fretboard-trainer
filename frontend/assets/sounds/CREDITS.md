# Guitar sounds

`E2.mp3` … `D5.mp3` (35 notes): the `guitar-acoustic` samples of **tonejs-instruments** by Nicholaus P. Brosowsky,
https://github.com/nbrosowsky/tonejs-instruments, licensed under
[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). First recorded by the
[University of Iowa Electronic Music Studios](http://theremin.music.uiowa.edu/).

Changes: the mp3 files are the originals; `scripts/build-pcm.py` trims, fades and resamples them to 44 100 Hz
(`src/audio/pcm.native.ts`).

# The jazz band

`src/audio/bandPcm.ts`, built by `scripts/build-band.py`. All are CC0 (public domain); changes: filtered, levelled,
trimmed (44 100 Hz, 16 bits, packed without loss).

- Double bass (pizzicato): [Meatbass](https://github.com/sfzinstruments/karoryfer.meatbass), Karoryfer.
- Guitar, a hollow-body Hofner Club: [Black And Green Guitars](https://github.com/sfzinstruments/karoryfer.black-and-green-guitars), Karoryfer, recorded by Brian Wood.
- Jazz drums: [Virtuosity Drums](https://github.com/sfzinstruments/virtuosity_drums), Versilian Studios, played by Austin McMahon.

- Classical guitar (bossa nova): [Spanish classical guitar](https://github.com/freepats/spanish-classical-guitar), FreePats, recorded by Roberto (zenvoid.org).

Drums: see `drums/CREDITS.md`.

# The Défis music

`defis.mp3`, written for the app and built by `scripts/build-ambiance.sh`. The sax and the piano are only mixed into it:
their recordings are not shipped.

- Alto sax: [Weresax](https://github.com/sfzinstruments/karoryfer.weresax), Karoryfer, CC0.
- Piano: [Splendid Grand Piano](https://github.com/sfzinstruments/SplendidGrandPiano), Akai, public domain.
