#!/usr/bin/env bash
# Scans a folder into /tmp and prints lint's row-address line. Usage: measure.sh <label> <folder> [leave-out file]
set -u
cd /workspaces/Live-Documentation
label="$1"; folder="$2"; leave="${3:-}"
out="/tmp/w2a-scans/$label.fpk"
args=(--workspace "$folder" --stored-form "$out" --no-cache)
if [ -n "$leave" ]; then args+=(--leave-out "$leave"); fi
if ! npx tsx --tsconfig ./tsconfig.base.json scripts/live-documentation/generate.ts "${args[@]}" > "/tmp/w2a-scans/$label.generate.txt" 2>&1; then
  echo "$label: generate FAILED"; tail -3 "/tmp/w2a-scans/$label.generate.txt"; exit 1
fi
npx tsx --tsconfig ./tsconfig.base.json scripts/live-documentation/lint.ts --from-stored-form "$out" > "/tmp/w2a-scans/$label.lint.out.txt" 2> "/tmp/w2a-scans/$label.lint.err.txt"
echo "$label: exit $? | $(grep 'file(s) validated' "/tmp/w2a-scans/$label.lint.out.txt" | sed 's/live-documentation:lint — //') | $(grep 'address of their own' "/tmp/w2a-scans/$label.lint.out.txt" | sed 's/live-documentation:lint — //')"
