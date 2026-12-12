#!/usr/bin/env bash
# Lay equal-time frames beside one another. Omit the identical middle of each crossing.
set -eo pipefail
timed=$1
room=$2
out=$3
export MAGICK_THREAD_LIMIT=1
for n in {0000..0044} {0150..0243} {0349..0397}; do
  convert "$timed/$n.jpg" "$room/$n.jpg" -crop 1100x598+0+152 +repage \
    -bordercolor '#26272a' -border 2x0 +append -gravity north -background '#26272a' -splice 0x44 \
    -font DejaVu-Sans -pointsize 21 -fill '#f7f8f9' -annotate -552+9 'Timing only' -annotate +552+9 'Follow the filename' \
    -quality 95 jpeg:-
done | "${FFMPEG:-ffmpeg}" -hide_banner -loglevel error -f image2pipe -c:v mjpeg -framerate 16 -i pipe:0 -an \
  -c:v libvpx -b:v 1600k -deadline good -cpu-used 4 -pix_fmt yuv420p "$out"
