#!/bin/sh
# timeit.sh mode file: runs the reader, prints milliseconds and the first 150 bytes of its answer.
# Set FPK_JAVA_OPTS=-Xmx... to run under a memory ceiling.
mode=$1; f=$2
s=$(date +%s%N)
sh "$(dirname "$0")/../run.sh" $mode "$f" > "$TMPDIR/timeit.out" 2>&1
code=$?
e=$(date +%s%N)
printf '%-34s %-5s %6dms exit %d  %s\n' "$(basename "$f")" "$mode" $(( (e - s) / 1000000 )) $code "$(head -c 150 "$TMPDIR/timeit.out" | tr '\n' ' ')"
