#!/usr/bin/env bash
# For each corpus, scans it with the baseline tree and with the mended tree, one after the other so that both meet the
# same load, with the standing run's own leave-out list, and prints: corpus, whether the stored forms are the same
# bytes, and each run's seconds, CPU seconds, peak resident memory and live heap at exit.
# Usage: compare.sh <corpus>...
set -u
S=/tmp/claude-1000/builder-scale-1204
C=/home/node/.cache/live-documentation/real-repositories
mkdir -p $S/cmp
one() { # tree label corpus
  local start end
  start=$(date +%s)
  (cd "$1" && LIVE_EVERY=100000 TSX_TSCONFIG_PATH=./tsconfig.base.json node --max-old-space-size=${HEAP:-2048} --expose-gc --import $S/live.mjs --import tsx scripts/live-docs/generate.ts --workspace "$C/$3" --leave-out "$C/runs/$3/leave-out.txt" --stored-form "$S/cmp/$3-$2.fpk" --stored-form-only > "$S/cmp/$3-$2.txt" 2>&1)
  end=$(date +%s)
  printf "%s %ss %s" "$2" "$((end - start))" "$(grep -o 'live_MB=[0-9]* .*' $S/cmp/$3-$2.txt | sed 's/max_sampled_live_MB=[0-9]* //')"
}
for corpus in "$@"; do
  a=$(one $S/base base "$corpus")
  b=$(one /workspaces/Live-Documentation/.claude/worktrees/agent-a1b2479509000a14e mended "$corpus")
  if cmp -s "$S/cmp/$corpus-base.fpk" "$S/cmp/$corpus-mended.fpk"; then same=SAME; else same=DIFFERENT; fi
  echo "$corpus $same | $a | $b | load $(cut -d' ' -f1 /proc/loadavg)"
done
