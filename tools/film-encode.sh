#!/bin/zsh
# Encodes renders/film/frames + soundtrack.wav into renders/film/north-pole-lane-4k.mp4:
# H.264 High 3840x2160 60 fps (bt709, capped at 24 Mb/s so a 2½-minute film stays under the 512 MB upload limit on X) with AAC audio normalised to -14 LUFS / -1 dBTP.
# MASTER=1 writes north-pole-lane-4k-master.mp4 instead: about 50 Mb/s (capped at 60) so the 4K detail
# holds, for YouTube and archiving.
# Only measures and writes files; nothing is played.
set -e
if [[ -n "$MASTER" ]]; then RATE=(-crf 13 -maxrate 60M -bufsize 120M); OUT=north-pole-lane-4k-master.mp4
else RATE=(-crf 16 -maxrate 24M -bufsize 48M); OUT=north-pole-lane-4k.mp4; fi
cd "$(dirname "$0")/../renders/film"
[[ -n "$SUFFIX" ]] && OUT=${OUT:r}$SUFFIX.mp4      # write beside an older film until the new one is checked
J=$(ffmpeg -hide_banner -nostats -i soundtrack.wav -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')
v() { echo "$J" | grep "\"$1\"" | sed 's/.*: "\(.*\)".*/\1/'; }
AF="loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=$(v input_i):measured_TP=$(v input_tp):measured_LRA=$(v input_lra):measured_thresh=$(v input_thresh):offset=$(v target_offset):linear=true,aresample=48000"
# shots already encoded as they were drawn (SEG=1 node tools/film.mjs): join them untouched, add the sound
if [[ -d seg ]]; then
  K=x; [[ -n "$MASTER" ]] && K=m
  for f in seg/*-$K.mp4; do echo "file '$f'"; done > seg-$K.txt
  ffmpeg -hide_banner -v warning -y -f concat -safe 0 -i seg-$K.txt -i soundtrack.wav -map 0:v -map 1:a -c:v copy -af "$AF" -c:a aac -b:a 320k -shortest -movflags +faststart $OUT
  rm -f seg-$K.txt; exit 0
fi
ffmpeg -hide_banner -y -framerate 60 -i frames/f_%05d.jpg -i soundtrack.wav \
  -af "$AF" \
  -c:v libx264 -preset slow $RATE -profile:v high -level 5.2 -g 120 -pix_fmt yuv420p \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -bsf:v h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1 \
  -c:a aac -b:a 320k -shortest -movflags +faststart $OUT
