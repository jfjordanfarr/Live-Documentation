#!/usr/bin/env bash
# Enlarge a fixed part of Cells, with a still lead-in marking the dots and a replay of their return.
set -eo pipefail
export MAGICK_THREAD_LIMIT=1
src=$1
dest=$2
picture(){
  local file
  printf -v file '%04d' "$1"
  shift
  convert "$src/$file.jpg" -crop 560x550+265+150 +repage -resize 1120x1100! \
    -gravity north -background '#121317' -splice 0x68 -font DejaVu-Sans -pointsize 26 -fill white "$@" -quality 97 jpeg:-
}
{
  for i in {1..13}; do
    picture 3 -annotate +0+18 '3 / 23     GatewayClient.cs      ·      Look just below Portal' \
      -gravity northwest -stroke '#ffda79' -strokewidth 4 -fill none -draw 'roundrectangle 622,151 839,202 10,10'
  done
  for ((i=4;i<=39;i++)); do picture "$i" -annotate +0+18 '3 → 4      Leaving Portal      ·      ⅕ speed'; done
  for i in {1..7}; do picture 39 -annotate +0+18 '3 → 4      Leaving Portal      ·      ⅕ speed'; done
  for ((i=356;i<=391;i++)); do picture "$i" -annotate +0+18 '20 → 21      Returning to Portal      ·      ⅕ speed'; done
  for i in {1..10}; do picture 391 -annotate +0+18 '21 / 23      Back under Portal'; done
} | "${FFMPEG:-ffmpeg}" -hide_banner -loglevel error -f image2pipe -c:v mjpeg -framerate 6.25 -i pipe:0 -an \
    -c:v libvpx -b:v 2600k -deadline good -cpu-used 4 -pix_fmt yuv420p "$dest"
