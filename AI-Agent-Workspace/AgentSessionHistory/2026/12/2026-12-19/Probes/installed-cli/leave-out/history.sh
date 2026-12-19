#!/usr/bin/env bash
# A deleted filename in history must still obey the leave-out list passed to pack.
set -euo pipefail
cli=$(realpath "${1:-dist/cli/live-documentation.cjs}")
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
run() { node "$cli" "$@"; }
mkdir "$work/source"
cd "$work/source"
git init -q -b main
git config user.name Example
git config user.email local@example.invalid
git config core.hooksPath /dev/null
printf 'export const number = 3;\n' >Retired.ts
printf 'export const kept = 1;\n' >app.ts
git add Retired.ts app.ts
git commit -qm 'First step'
git rm -q Retired.ts
git commit -qm 'Second step'
printf 'retired.ts\n' >../list
run scan --workspace . --leave-out ../list --ignore-case >../scan.log
run scan history --jobs 1 --no-authors >../history.log
run pack --case-sensitive --leave-out ../list --no-scanner --output ../site >../allowed.log
test -s ../site/explorer-history.fpk
echo 'Exact case permits the original two-step history.'
for flag in "" "--ignore-case"; do
  if run pack ${flag:+"$flag"} --leave-out ../list --output ../site --no-scanner >../pack.log 2>&1; then
    echo 'Unexpected success' >&2
    exit 1
  fi
  grep -q 'names 1 file' ../pack.log
  ! grep -qi retired ../pack.log || exit 1
  test ! -e ../site/explorer-history.fpk
  echo "${flag:-default} refused one path, reported no name and left no history."
done
run pack --leave-out ../list --output ../site --history none --no-scanner >../no-history.log
test -s ../site/explorer-data.json
test ! -e ../site/explorer-history.fpk
echo 'Packing without history succeeded.'
