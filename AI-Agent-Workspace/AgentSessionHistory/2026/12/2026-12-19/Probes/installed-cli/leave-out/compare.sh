#!/usr/bin/env bash
# Compare what the leave-out preview promises with the documents in a site or saved HTML.
set -eu
root="$PWD"
cli=$(realpath "${1:-dist/cli/live-documentation.cjs}")
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
run() { node "$cli" "$@"; }
node --version
sha256sum "$cli" | cut -d' ' -f1
run --help | tail -2
(cd "$(dirname "$cli")" && find . -type f -print0 | LC_ALL=C sort -z | xargs -0 sha256sum | sha256sum)
mkdir -p "$out/src/docs"
cd "$out/src"
printf '%s\n' '{"exclude":["docs/**"]}' >.live-documentation.config.json
printf '%s\n' '/** See [the guide](./docs/Guide.md). */' '' 'export function hello() {}' >app.ts
printf '# Guide\n\nThis is a guide.\n\n## Experiments\n\nTEXT_EXAMPLE_MARKER\n' >docs/Guide.md
printf 'docs/guide.md\n' >../list
printf 'docs/Guide.md\n' >../exact
run scan leave-out --workspace . --leave-out ../list --ignore-case --explain docs/Guide.md >../preview.log
tail -1 ../preview.log
run scan --workspace . --leave-out ../list --ignore-case >../scan.log
scan=.live-documentation/scan.fpk
(cd "$root" && node --import tsx --input-type=module - "$out/src/$scan" <<'JS'
import {readFileSync} from 'node:fs';
import {readScan} from './packages/stored-form/src/storedForm.ts';
const decoded = await readScan(readFileSync(process.argv[2]));
if (!decoded.ok) throw new Error(decoded.reason);
console.log(JSON.stringify(decoded.value.head));
JS
)
sha256sum "$scan"
failures=0
pack() {
  if [ "${AFTER:-0}" = 1 ]; then
    strace -f -qq -e trace=open,openat,openat2 -e status=successful -o ../opens.log \
      node "$cli" pack --history none "$@"
  else
    run pack --history none "$@"
  fi
}
check() {
  local name=$1 file=$2 marker opened expected
  shift 2
  if pack "$@" >../pack.log 2>&1; then
    test -s "$file"
    if grep -q 'TEXT_EXAMPLE_MARKER' "$file"; then
      marker=yes
    elif [ "$?" = 1 ]; then
      marker=no
    else
      return 2
    fi
    if [ "${AFTER:-0}" = 1 ]; then
      if grep -q 'Guide\.md"' ../opens.log; then opened=yes; else opened=no; fi
      case "$name" in
        case-sensitive|exception-ignore-case|exact-exception) expected=yes ;;
        *) expected=no ;;
      esac
      printf '%s: guide opened=%s marker in copy=%s expected both=%s\n' "$name" "$opened" "$marker" "$expected"
      if [ "$opened" != "$expected" ] || [ "$marker" != "$expected" ]; then failures=$((failures + 1)); fi
      if [[ "$name" = no-list* ]]; then
        grep -i -- 'leave-out' ../pack.log || failures=$((failures + 1))
      fi
    elif [ "$marker" = yes ]; then
      printf '%s: full text present\n' "$name"
    else
      printf '%s: marker absent\n' "$name"
    fi
  else
    printf '%s: ' "$name"
    head -1 ../pack.log
    if [ "${AFTER:-0}" = 1 ]; then failures=$((failures + 1)); fi
  fi
}
check explicit ../site/explorer-data.json --workspace . --leave-out ../list --output ../site
check inferred ../auto/explorer-data.json --leave-out ../list --output ../auto
check scan-and-workspace ../both/explorer-data.json --workspace . --from-stored-form "$scan" --leave-out ../list --output ../both
check read-only ../book.html --workspace . --from-stored-form "$scan" --leave-out ../list --single-file ../book.html --read-only
check portable ../full.html --workspace . --from-stored-form "$scan" --leave-out ../list --single-file ../full.html
check scan-only ../scan.html --from-stored-form "$scan" --leave-out ../list --single-file ../scan.html --read-only
check same-case ../exact-site/explorer-data.json --workspace . --leave-out ../exact --output ../exact-site
check ignore-case ../case/explorer-data.json --workspace . --leave-out ../list --ignore-case --output ../case
check case-sensitive ../sensitive/explorer-data.json --workspace . --leave-out ../list --case-sensitive --output ../sensitive
for option in --leave-out --ignore-case --case-sensitive; do
  run scan history "$option" --help 2>&1 | sed -n '1p'
done
if [ "${AFTER:-0}" = 1 ]; then
  check no-list ../omitted/explorer-data.json --workspace . --output ../omitted
  check no-list-scan ../missing.html --workspace . --from-stored-form "$scan" --single-file ../missing.html --read-only
  printf 'docs/*.md\n!docs/guide.md\n' >../exception
  printf 'docs/*.md\n!docs/Guide.md\n' >../permitted
  run scan --workspace . --leave-out ../exception --case-sensitive >../scan.log
  check exception-default ../default/explorer-data.json --leave-out ../exception --output ../default
  check exception-ignore-case ../match/explorer-data.json --leave-out ../exception --ignore-case --output ../match
  check exception-case-sensitive ../different/explorer-data.json --leave-out ../exception --case-sensitive --output ../different
  check exact-exception ../exactly/explorer-data.json --leave-out ../permitted --output ../exactly
  printf 'Checks with unexpected results: %s\n' "$failures"
  test "$failures" = 0
fi
