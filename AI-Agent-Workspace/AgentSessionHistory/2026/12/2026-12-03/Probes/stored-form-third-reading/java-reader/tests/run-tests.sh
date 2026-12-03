#!/bin/sh
# Runs every test of the reader. Needs java; python3 for the graph comparison; perl for the text mutants.
# Usage: sh tests/run-tests.sh      (from the folder holding run.sh)
set -u
D=$(cd "$(dirname "$0")/.." && pwd)
T="$D/tests"
W="${TMPDIR:-/tmp}/fpk-tests.$$"
mkdir -p "$W/classes" "$W/rt"
fail=0
say() { printf '%s\n' "$*"; }
javac -encoding UTF-8 -nowarn -d "$W/classes" "$D"/src/*.java "$T"/*.java || exit 2

say "== samples: read gives the text, name gives the binary's name, graph agrees with the Python reference"
for s in made-empty made-every-fact made-seeded-5-30; do
  sh "$D/run.sh" read "$D/$s.fpk" > "$W/$s.out"; cmp -s "$W/$s.out" "$D/$s.txt" || { say "FAIL read $s"; fail=1; }
  a=$(sh "$D/run.sh" name "$D/$s.txt"); b=$(sh "$D/run.sh" binname "$D/$s.fpk")
  [ "$a" = "$b" ] || { say "FAIL name $s"; fail=1; }
  sh "$D/run.sh" graph "$D/$s.fpk" > "$W/$s.graph.json"
  python3 "$T/graph_ref.py" "$D/$s.txt" "$W/$s.graph.json" | grep -q "differ 0" || { say "FAIL graph $s"; fail=1; }
done

say "== binary files that must be refused"
rm -rf "$W/refuse"; java -cp "$W/classes" Make mutants "$W/refuse" > /dev/null
n=0; for f in "$W"/refuse/*.fpk; do n=$((n+1)); out=$(sh "$D/run.sh" read "$f"); case "$out" in refused:*) [ $(printf '%s\n' "$out" | wc -l) -eq 1 ] || { say "FAIL $f"; fail=1; };; *) say "FAIL accepted $f"; fail=1;; esac; done
say "   $n refused-files checked"
for f in "$W"/valid-*.fpk; do sh "$D/run.sh" read "$f" > /dev/null || { say "FAIL valid $f"; fail=1; }; done

say "== texts that must be refused"
perl "$T/text-mutants.pl" "$D/made-every-fact.txt" "$W/refuse-text" > /dev/null
n=0; for f in "$W"/refuse-text/*.txt; do n=$((n+1)); out=$(sh "$D/run.sh" name "$f"); case "$out" in refused:*) ;; *) say "FAIL accepted $f"; fail=1;; esac; done
say "   $n refused-texts checked"

say "== the link rule: fast form against the rule as written"
java -cp "$W/classes" LinkTest 1 2000 || fail=1
java -cp "$W/classes" LinkTest 2 2000 0 || fail=1

say "== round trips of random facts, and their graphs against the Python reference"
java -cp "$W/classes" RoundTrip 1 200 "$W/rt" || fail=1
ls "$W"/rt/rt-*.txt | while read f; do echo "$f"; echo "${f%.txt}.graph.json"; done | xargs python3 "$T/graph_ref.py" | tail -1

say "== mutation fuzzing: refused cleanly, or accepted with text -> same name"
java -cp "$W/classes" Fuzz 10000 1 "$D"/made-*.fpk "$W"/valid-*.fpk || fail=1

rm -rf "$W"
[ $fail -eq 0 ] && say "ALL PASSED" || say "SOME FAILED"
exit $fail
