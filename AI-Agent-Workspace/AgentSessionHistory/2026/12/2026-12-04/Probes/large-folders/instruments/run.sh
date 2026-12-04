#!/usr/bin/env bash
# One generator run of a tree over a workspace, the stored form only, with live.mjs loaded.
# Usage: run.sh <tree> <workspace> <label> [heapMB] [extra node flags...]
set -u
tree=$1; ws=$2; label=$3; heap=${4:-4096}; shift 4 || shift $#
S=/tmp/claude-1000/builder-scale-1204
: > $S/empty-leave-out.txt
start=$(date +%s)
cd "$tree" && TSX_TSCONFIG_PATH=./tsconfig.base.json node --max-old-space-size=$heap --expose-gc "$@" --import $S/live.mjs --import tsx scripts/live-docs/generate.ts --workspace "$ws" --leave-out ${LEAVE:-$S/empty-leave-out.txt} --stored-form "$S/out/scan-$label.fpk" --stored-form-only > "$S/out/run-$label.txt" 2>&1
code=$?
end=$(date +%s)
echo "$label exit $code seconds $((end-start)) $(grep '\[live\] exit' $S/out/run-$label.txt) load $(cut -d' ' -f1 /proc/loadavg)"
