#!/usr/bin/env bash
# The trunk scanned at the command line and in the page, one after the other, so that both meet the same load.
# Usage: scan-compare.sh <tree> <label> [cores]
S=/tmp/claude-1000/builder-scale-1204; C=/home/node/.cache/live-documentation/real-repositories; T=$C/websitepanel-svn/WebsitePanel/Trunk
: > $S/empty.txt
start=$(date +%s.%N); (cd /workspaces/Live-Documentation/.claude/worktrees/agent-a1b2479509000a14e && TSX_TSCONFIG_PATH=./tsconfig.base.json ${3:+taskset -c 0-$(($3-1))} node --import tsx scripts/live-docs/generate.ts --workspace $T --leave-out $S/empty.txt --stored-form $S/out/cli-$2.fpk --stored-form-only > $S/out/cli-$2.txt 2>&1); end=$(date +%s.%N)
echo "[$2] command line: $(node -e "console.log((($end)-($start)).toFixed(1))") s, load $(cut -d" " -f1 /proc/loadavg)"
TREE=$1 CORES=${3:-0} node $S/page.mjs scan $T "$2" 270 | grep -v "(?)" | tail -12
