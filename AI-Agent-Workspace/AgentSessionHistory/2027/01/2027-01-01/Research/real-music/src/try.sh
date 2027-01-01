#!/bin/bash
# try.sh <name> <VAR=value ...>: one setting of the lab, on the six histories it is tuned on
n=$1; shift; env "$@" /tmp/claude-1000/s/791865081162/scratchpad/music-study/src/run.sh lab try/$n "ripgrep nvda online-boutique requests samtools utplsql"
