#!/usr/bin/env bash
# Show matched 1366 x 640 visits at their original pace, then enlarge the initial change of perspective.
set -eo pipefail
export MAGICK_THREAD_LIMIT=1
a=$1
b=$2
dest=$3
left=$4
right=$5
last=$6
slowEnd=$7
arrival=${8:-}
crop=858x402+254+151
if [[ -n "$arrival" ]]; then crop=1024x480+171+151; fi
# Compare the same stage and selected step at every instant before pairing the pictures.
node - "$a" "$b" "$last" <<'JS'
const assert=require('node:assert/strict')
const read=dir=>JSON.parse(require('node:fs').readFileSync(dir+'/frames.json')).rows.map(r=>[r.stage,r.step])
const [left,right,last]=process.argv.slice(2)
const rows=read(left)
assert.equal(rows.length,+last+1)
assert.deepEqual(rows,read(right))
JS
render(){
  local id
  printf -v id %03d "$1"
  shift
  convert "$a/$id.png" "$b/$id.png" "$@" +repage -resize 760x356! -bordercolor '#535963' -border 1x0 +append \
    -gravity North -background '#161a21' -splice 0x50 -font DejaVu-Sans -pointsize 20 -fill white \
    -annotate -381+12 "$left" -annotate +381+12 "$right" -quality 97 jpeg:-
}
{
  frame=$(mktemp)
  trap 'rm -f "$frame"' EXIT
  render 0 > "$frame"
  for i in {1..32}; do cat "$frame"; done
  for ((i=1;i<=last;i++)); do render "$i"; done
  if [[ -n "$arrival" ]]; then
    render "$last" > "$frame"
    for j in {1..22}; do cat "$frame"; done
  fi
  left="$left     ·     ¼ speed"
  right="$right     ·     ¼ speed"
  for start in 0 $arrival; do
    for ((i=start;i<=start+slowEnd;i++)); do
      render "$i" -crop "$crop" > "$frame"
      for j in {1..4}; do cat "$frame"; done
    done
    for j in {1..22}; do cat "$frame"; done
  done
} | "${FFMPEG:-ffmpeg}" -hide_banner -loglevel error -f image2pipe -c:v mjpeg -framerate 31.25 -i pipe:0 -an \
    -c:v libvpx -b:v 3600k -deadline realtime -cpu-used 5 -pix_fmt yuv420p "$dest"
