#!/usr/bin/env bash
# Place synchronised views side by side. Allow time at each stop before turning again.
set -eo pipefail
export MAGICK_THREAD_LIMIT=1
capture=$1
dest=$2
frame=$(mktemp)
trap 'rm "$frame"' EXIT
node - "$capture" <<'JS' | while read -r id copies; do
const dir=process.argv[2]
const frames=require('node:fs').readdirSync(dir).filter(f=>/^f\d{3}\.png$/.test(f))
const held=new Map(JSON.parse(require('node:fs').readFileSync(dir+'/holds.json')))
for (let i=0;i<frames.length;i++)console.log(String(i).padStart(3,'0'),held.get(i)||1)
JS
  convert "$capture/f$id.png" "$capture/c$id.png" +repage -bordercolor '#535963' -border 1x0 +append \
    -gravity North -background '#161a21' -splice 0x46 -font DejaVu-Sans -pointsize 20 -fill white \
    -annotate -371+10 Frost -annotate +371+10 Cutaway -quality 97 jpeg:"$frame"
  for ((j=0;j<copies;j++)); do cat "$frame"; done
done | "${FFMPEG:-ffmpeg}" -hide_banner -loglevel error -f image2pipe -c:v mjpeg -framerate 31.25 -i pipe:0 -an \
    -c:v libvpx -b:v 3600k -deadline realtime -cpu-used 5 -pix_fmt yuv420p "$dest"
