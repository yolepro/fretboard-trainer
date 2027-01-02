#!/bin/bash
# La musique de fond : des partitions (src/audio/homeScore.ts, gameScore.ts) à assets/sounds/ambiance.mp3 et defis.mp3.
# À relancer quand une partition, les sons du groupe ou leur réglage changent. Demande ffmpeg.
set -e
cd "$(dirname "$0")/.."
dir="$(mktemp -d)"
AMBIANCE_RAW="$dir/ambiance.f32" DEFIS_RAW="$dir/defis.f32" npx jest src/audio/homeScore src/audio/gameScore
# Un peu de pièce autour du groupe, puis un niveau discret (c'est un fond), le même du début à la fin : un gain fixe,
# pour que la partie sans thème ne soit pas remontée. Les 50 dernières ms (du silence) compensent le trou de la boucle.
room="aecho=0.9:0.8:37|61|89:0.10|0.07|0.05"
for name in ambiance defis; do
  raw="$dir/$name.f32"
  in="-f f32le -ar 22050 -ac 1 -i $raw"
  loud=$(ffmpeg $in -af "$room,loudnorm=print_format=json" -f null - 2>&1 | sed -n 's/.*"input_i" : "\(.*\)".*/\1/p')
  gain=$(awk "BEGIN { print -22 - ($loud) }")
  length=$(awk "BEGIN { print $(stat -c %s "$raw") / 4 / 22050 - 0.05 }")
  ffmpeg -y -loglevel error $in -af "$room,volume=${gain}dB,alimiter=limit=0.8:level=false,atrim=0:$length,aresample=44100" -ac 1 -b:a 80k "assets/sounds/$name.mp3"
  echo "$name : $loud LUFS au départ, gain $gain dB, durée $length s"
done
ls -la assets/sounds/ambiance.mp3 assets/sounds/defis.mp3
