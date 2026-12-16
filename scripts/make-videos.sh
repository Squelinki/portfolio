#!/usr/bin/env bash
# Rebuilds the two Francofolies clips of the "Off stage" section (public/media/videos) from the
# original files: small silent H.264 MP4s plus a poster image each. Metadata (date, phone model,
# GPS position) and the sound are removed: the site never plays sound.
#
# Usage: bash scripts/make-videos.sh <radio clip (portrait)> <stage clip (landscape)>
# e.g.   bash scripts/make-videos.sh ~/Downloads/IMG_3709.mov ~/Downloads/MONTEE-_V1-0025.mp4
# Needs ffmpeg (https://ffmpeg.org) and Python 3 with Pillow for the posters.
set -euo pipefail

radio_src=${1:?radio clip missing}
stage_src=${2:?stage clip missing}
out="$(cd "$(dirname "$0")/.." && pwd)/public/media/videos"
mkdir -p "$out"

# libx264 when ffmpeg has it (best quality for the size), OpenH264 otherwise.
if ffmpeg -hide_banner -encoders 2>/dev/null | grep -q libx264; then
  radio_codec=(-c:v libx264 -profile:v high -preset slow -crf 30 -maxrate 800k -bufsize 1600k)
  stage_codec=(-c:v libx264 -profile:v high -preset slow -crf 28 -maxrate 1300k -bufsize 2600k)
else
  radio_codec=(-c:v libopenh264 -profile:v high -coder cabac -rc_mode bitrate -b:v 520k -maxrate 800k)
  stage_codec=(-c:v libopenh264 -profile:v high -coder cabac -rc_mode bitrate -b:v 900k -maxrate 1300k)
fi

# Radio clip: portrait 432 × 768, 30 fps, no sound (the France Bleu sound stays off the site).
ffmpeg -hide_banner -v error -y -i "$radio_src" -map 0:v:0 -an \
  -vf "scale=432:768:flags=lanczos,fps=30,format=yuv420p" "${radio_codec[@]}" -g 60 \
  -map_metadata -1 -map_chapters -1 -movflags +faststart \
  "$out/francos-radio.mp4"

# Stage clip: landscape 960 × 540, 25 fps, no sound (the concert music is not ours to publish).
ffmpeg -hide_banner -v error -y -i "$stage_src" -map 0:v:0 -an \
  -vf "scale=960:540:flags=lanczos,fps=25,format=yuv420p" "${stage_codec[@]}" -g 50 \
  -map_metadata -1 -map_chapters -1 -movflags +faststart \
  "$out/francos-stage.mp4"

# Posters (shown before the clips load, and with reduced motion).
ffmpeg -hide_banner -v error -y -ss 7.5 -i "$radio_src" -frames:v 1 -vf "scale=432:768:flags=lanczos" "$out/radio-poster.png"
ffmpeg -hide_banner -v error -y -ss 1.0 -i "$stage_src" -frames:v 1 -vf "scale=960:540:flags=lanczos" "$out/stage-poster.png"
python3 - "$out" <<'EOF'
import sys
from pathlib import Path
from PIL import Image
out = Path(sys.argv[1])
for name, quality in (('radio', 76), ('stage', 74)):
    png = out / f'{name}-poster.png'
    Image.open(png).convert('RGB').save(out / f'francos-{name}-poster.webp', 'WEBP', quality=quality, method=6)
    png.unlink()
EOF

ls -la "$out"
