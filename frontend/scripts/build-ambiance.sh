#!/bin/bash
# La musique d'ambiance : de la partition (src/audio/homeScore.ts) à assets/sounds/ambiance.mp3.
# À relancer quand la partition, les sons du groupe ou leur réglage changent. Demande ffmpeg.
set -e
cd "$(dirname "$0")/.."
raw="$(mktemp -d)/ambiance.f32"
AMBIANCE_RAW="$raw" npx jest src/audio/homeScore
# Un peu de pièce autour du groupe, puis un niveau discret (c'est un fond), le même du début à la fin : un gain fixe,
# pour que la partie sans thème ne soit pas remontée. Les 50 dernières ms (du silence) compensent le trou de la boucle.
room="aecho=0.9:0.8:37|61|89:0.10|0.07|0.05"
in="-f f32le -ar 22050 -ac 1 -i $raw"
loud=$(ffmpeg $in -af "$room,loudnorm=print_format=json" -f null - 2>&1 | sed -n 's/.*"input_i" : "\(.*\)".*/\1/p')
gain=$(awk "BEGIN { print -22 - ($loud) }")
length=$(awk "BEGIN { print $(stat -c %s "$raw") / 4 / 22050 - 0.05 }")
ffmpeg -y -loglevel error $in -af "$room,volume=${gain}dB,alimiter=limit=0.8:level=false,atrim=0:$length,aresample=44100" -ac 1 -b:a 80k assets/sounds/ambiance.mp3
echo "niveau d'origine $loud LUFS, gain $gain dB, durée $length s"
ls -la assets/sounds/ambiance.mp3
