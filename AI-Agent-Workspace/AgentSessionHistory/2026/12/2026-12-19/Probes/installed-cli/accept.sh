#!/bin/bash
# Try the actual archive with empty npm caches and a two-file project outside Git.
# From a built checkout run bash <this file>. Prints the scratch path for the browser check.
set -euo pipefail
probe=$(realpath "$(dirname "$0")")
work=$(mktemp -d "${TMPDIR:-/tmp}/Live Documentation install.XXXXXX")
echo "$work"
export npm_config_cache="$work/empty cache"
export npm_config_update_notifier=false
npm pack --offline --ignore-scripts --pack-destination "$work" --json >"$work/packed.json"
cd "$work"
mkdir tools 'A first project' 'Browser copy'
npm install --offline --prefix tools --no-save --no-audit --ignore-scripts --no-fund ./*.tgz
export PATH="$work/tools/node_modules/.bin:$PATH"
test "$(command -v live-documentation)" = "$work/tools/node_modules/.bin/live-documentation"
live-documentation --version
live-documentation --help >installed-help
cd 'A first project'
mkdir src
cat >src/app.ts <<'TS'
/** Prints the total for a new order. */
import { total } from "./price";
export function receipt() {
  return total(4, 12);
}
TS
cat >src/price.ts <<'TS'
/** Calculates the price of several items. */
export function total(count: number, price: number) {
  return count * price;
}
TS
cp -R src '../Browser copy/'
live-documentation scan --workspace . --dry-run
test ! -f .live-documentation/scan.fpk
live-documentation scan --workspace .
live-documentation scan --check
live-documentation scan lint
live-documentation inspect --from src/app.ts --to src/price.ts
# Accept stronger evidence if a later scanner can establish the caller.
live-documentation inspect --from 'src/app.ts#receipt' --to 'src/price.ts#total' || test "$?" = 2
live-documentation link --pin src/app.ts --to src/price.ts --view-code --connections shown |
  tee ../code | live-documentation inspect --view --json >../result.json
live-documentation export --file src/price.ts >../price.md
grep -q 'total' ../price.md
live-documentation pack --from-stored-form .live-documentation/scan.fpk --single-file '../my map.html' --read-only
live-documentation pack --blank --output '../scan a folder.html'
live-documentation pack --output '../the site'
echo src/omitted.ts >.gitignore
echo 'export const omittedPrivateName = 0;' >src/omitted.ts
live-documentation scan leave-out --workspace . --use-found --propose --write ../leave-out.txt
live-documentation scan leave-out --workspace . --leave-out ../leave-out.txt --explain src/omitted.ts
live-documentation scan --workspace . --leave-out ../leave-out.txt
live-documentation pack --workspace . --leave-out ../leave-out.txt --output ../filtered --history none
cd "$work"
node "$probe/verify.mjs"
