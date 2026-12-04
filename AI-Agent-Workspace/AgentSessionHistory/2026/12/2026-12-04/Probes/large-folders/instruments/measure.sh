#!/usr/bin/env bash
# Opens one saved scan in the page as it stood (before/) and as mended (TREE), at a number of cores, slowed four times.
# Usage: measure.sh <file.fpk> <label> <cores> <after-tree> [seconds]
S=/tmp/claude-1000/builder-scale-1204
TREE=$S/before CORES=$3 SLOW=4 node $S/page.mjs open "$1" "$2-before-$3c" ${5:-140} | grep -v "^\[.*\] *[0-9.]* s  (?)" | tail -4
TREE=$4 CORES=$3 SLOW=4 node $S/page.mjs open "$1" "$2-after-$3c" ${5:-140} | tail -4
