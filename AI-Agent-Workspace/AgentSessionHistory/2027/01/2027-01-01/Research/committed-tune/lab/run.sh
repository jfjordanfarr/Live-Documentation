#!/bin/bash
# run.sh <tune> <times> <LOW> <HIGH> <bytes...>: repository, scan, history, map, notes, sound
cd /tmp/claude-1000/s/791865081162/scratchpad/jan1b/riff; t=$1; shift; node make.mjs $t.json $PWD/repo-$t "$@" || exit 1; C="node /workspaces/Live-Documentation/dist/cli/live-documentation.cjs"; cd repo-$t; git config core.autocrlf false
$C scan --workspace . 2>&1 | tail -1; $C scan history --workspace . --step day --no-authors 2>&1 | tail -1; $C pack --from-stored-form .live-documentation/scan.fpk --workspace . --single-file ../$t.html --read-only --scene --history all 2>&1 | tail -1
for f in mid mp3; do $C export song ../$t.html --speed days -o ../$t.$f; done
