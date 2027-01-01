#!/bin/bash
# La musique d'ambiance : de la partition (src/audio/homeScore.ts) à assets/sounds/ambiance.mp3.
# À relancer quand la partition, les sons du groupe ou leur réglage changent. Demande ffmpeg.
set -e
cd "$(dirname "$0")/.."
raw="$(mktemp -d)/ambiance.f32"
AMBIANCE_RAW="$raw" npx jest src/audio/homeScore
# Un peu de pièce autour du groupe, puis un niveau discret (c'est un fond) et constant.
ffmpeg -y -loglevel error -f f32le -ar 22050 -ac 1 -i "$raw" -af "aecho=0.9:0.8:37|61|89:0.10|0.07|0.05,loudnorm=I=-22:TP=-3:LRA=9,aresample=44100" -ac 1 -b:a 80k assets/sounds/ambiance.mp3
ls -la assets/sounds/ambiance.mp3
