#!/bin/bash
# run.sh <repo copy> <out dir name> [pages] [speed]: writes the pieces of a copy, six at a time. Variables set before it reach the code.
S=/tmp/claude-1000/s/791865081162/scratchpad/music-study; export STUDY_REPO=$S/$1; cd $S/$1
P=${3:-ripgrep nvda online-boutique requests samtools utplsql t3code libuv grape tsqlt json-net commons-lang bedtools bugnet}
for p in $P; do echo $p; done | xargs -P 6 -I{} npx tsx --tsconfig ./tsconfig.base.json ../src/dump.mts ../data/$2 {} ${4:--}
