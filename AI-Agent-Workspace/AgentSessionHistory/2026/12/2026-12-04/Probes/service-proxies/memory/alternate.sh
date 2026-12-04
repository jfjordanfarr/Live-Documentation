#!/usr/bin/env bash
# Runs the standing run's WebsitePanel trunk scan from each tree in turn, N rounds, and prints one line per run:
# tree, round, load average at the start, the run's own "finished" line (time and peak resident memory).
# Usage: alternate.sh <rounds> <tree>...
set -u
rounds=$1; shift
cache=/tmp/claude-1000/builder-proxies-1204/cache
for round in $(seq 1 "$rounds"); do
  for tree in "$@"; do
    load=$(cut -d' ' -f1 /proc/loadavg)
    line=$(cd "$tree" && npm run proof:real-repositories -- --cache "$cache" --only websitepanel-trunk --output "/tmp/claude-1000/builder-proxies-1204/tables-$(basename "$tree")-$round" 2>&1 | grep "websitepanel-trunk: finished\|rror" | tail -1)
    echo "$(basename "$tree") round $round load $load :: $line"
  done
done
