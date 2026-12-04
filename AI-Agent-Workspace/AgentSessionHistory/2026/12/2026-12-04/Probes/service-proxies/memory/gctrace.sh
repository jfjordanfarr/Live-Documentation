#!/usr/bin/env bash
# Runs the generator of a tree over WebsitePanel's trunk with V8's GC trace, the standing run's heap cap and leave-out
# list, and prints: tree, wall seconds, the largest heap a mark-compact left live (MB), the largest heap before one (MB),
# the number of mark-compacts, and the process's peak resident memory (VmHWM, from GNU time's maximum resident set).
# Usage: gctrace.sh <tree> <label>
set -u
tree=$1; label=$2
dir=/tmp/claude-1000/builder-proxies-1204
corpus=$dir/cache/websitepanel-trunk/WebsitePanel/Trunk
out=$dir/gc-$label.txt
start=$(date +%s)
cd "$tree" && TSX_TSCONFIG_PATH=./tsconfig.base.json node --max-old-space-size=2048 --trace-gc --expose-gc --import /tmp/claude-1000/builder-proxies-1204/maxrss.mjs --import tsx scripts/live-docs/generate.ts --workspace "$corpus" --leave-out "$dir/wp-leave-out.txt" --stored-form "$dir/scan-$label.fpk" --stored-form-only > "$out" 2>&1
end=$(date +%s)
live=$(grep -o "Mark-Compact[^,]*" "$out" | sed -E 's/.* -> ([0-9.]+) \(.*/\1/' | sort -n | tail -1)
before=$(grep -o "Mark-Compact [0-9.]*" "$out" | awk '{print $2}' | sort -n | tail -1)
count=$(grep -c "Mark-Compact" "$out")
rss=$(grep -o "maxrss_kb [0-9]*" "$out" | awk '{printf "%d", $2/1024}')
ext="$(grep -o "peak_external_MB [0-9]*" "$out" | head -1) $(grep -o "at_peak.*" "$out" | head -1) $(grep -o "exit_live_after_gc_MB [0-9]*" "$out" | head -1)"
echo "$label seconds $((end-start)) live_after_mark_compact_MB $live heap_before_MB $before mark_compacts $count maxrss_MB $rss $ext load $(cut -d' ' -f1 /proc/loadavg)"
