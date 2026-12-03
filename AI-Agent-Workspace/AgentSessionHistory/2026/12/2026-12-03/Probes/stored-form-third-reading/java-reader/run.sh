#!/bin/sh
# Builds (when needed) and runs the reader: sh run.sh read|name|graph <file>
D=$(cd "$(dirname "$0")" && pwd)
B="$D/build"
need=0
[ -f "$B/Main.class" ] || need=1
if [ $need -eq 0 ]; then
  for f in "$D"/src/*.java; do [ "$f" -nt "$B/Main.class" ] && need=1; done
fi
if [ $need -eq 1 ]; then
  T="$D/build.tmp.$$"
  rm -rf "$T" && mkdir -p "$T" || exit 2
  javac -encoding UTF-8 -nowarn -d "$T" "$D"/src/*.java >&2 || { rm -rf "$T"; echo "refused: the program could not be built"; exit 2; }
  rm -rf "$B" && mv "$T" "$B" 2>/dev/null || rm -rf "$T"
fi
exec java $FPK_JAVA_OPTS -Xss16m -XX:+UseSerialGC -cp "$B" Main "$@"
