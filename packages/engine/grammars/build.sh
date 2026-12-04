#!/usr/bin/env bash
# Builds one of the engine's own tree-sitter grammars, `<name>/tree-sitter-<name>.wasm`,
# from the upstream grammar at the commit `<name>/upstream.env` pins, with
# `<name>/grammar.patch` applied. Each folder's notes say what its patch teaches
# the grammar: `powershell` (Airbus CERT's grammar) and `c-sharp` (tree-sitter's).
#
# Before building, the script runs the grammar's own corpus and the folder's
# test/corpus, which prove what the patch teaches; the build stops on any
# failure. The patch and its tests are what to offer upstream, and once upstream
# has them the folder can go, the engine then loading the bundled grammar.
#
# Needs git, node (which runs grammar.js for `tree-sitter generate`), a C compiler
# (cc) for the native parser `tree-sitter test` builds, and the tree-sitter CLI
# pinned in the root package.json, which `npm ci` installs. The CLI compiles the
# wasm with its own toolchain, wasi-sdk 34 and binaryen 132 for tree-sitter-cli
# 0.27.1, downloaded into ~/.cache/tree-sitter the first time; it needs no
# Emscripten. The same CLI and the same patch give the same bytes.
#
# Usage: packages/engine/grammars/build.sh <name>     (powershell, c-sharp)
set -euo pipefail

grammars="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(cd "$grammars/../../.." && pwd)"
# Found by Node's own resolution from the checkout, as the rest of the build finds its packages: a git worktree has no
# node_modules of its own.
tree_sitter="$(cd "$root" && node -e 'const path = require("node:path"); try { console.log(path.join(path.dirname(require.resolve("tree-sitter-cli/package.json")), "tree-sitter")); } catch { console.log(""); }')"

name="${1:-}"
here="$grammars/$name"
if [[ -z "$name" || ! -f "$here/upstream.env" ]]; then
  echo "usage: build.sh <name>, where packages/engine/grammars/<name>/upstream.env pins the upstream grammar" >&2
  exit 2
fi
# shellcheck source=/dev/null
source "$here/upstream.env"

if [[ ! -x "$tree_sitter" ]]; then
  echo "build.sh: $tree_sitter is missing; run npm ci at the repository root" >&2
  exit 1
fi

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
grammar="$work/tree-sitter-$name"

# Fetch exactly the pinned commit. autocrlf is off so that a host configured for Windows
# line endings cannot change the grammar's text, or the corpus files' expected output.
git init --quiet "$grammar"
git -C "$grammar" -c core.autocrlf=false fetch --quiet --depth 1 "$UPSTREAM_REPOSITORY" "$UPSTREAM_COMMIT"
git -C "$grammar" -c core.autocrlf=false -c advice.detachedHead=false checkout --quiet FETCH_HEAD
git -C "$grammar" apply "$here/grammar.patch"

# This folder's corpus files sit beside the grammar's own; none may replace one of them.
for corpus in "$here"/test/corpus/*.txt; do
  if [[ -e "$grammar/test/corpus/$(basename "$corpus")" ]]; then
    echo "build.sh: test/corpus/$(basename "$corpus") would replace a corpus file of the grammar's own" >&2
    exit 1
  fi
  cp "$corpus" "$grammar/test/corpus/"
done

cd "$grammar"
echo "Building $name with $("$tree_sitter" --version)"
"$tree_sitter" generate
"$tree_sitter" test
"$tree_sitter" build --wasm --output "$here/tree-sitter-$name.wasm" .
# The CLI writes the wasm executable; it is data, committed as such.
chmod 644 "$here/tree-sitter-$name.wasm"
cp LICENSE "$here/LICENSE"
echo "Wrote ${here#"$root"/}/tree-sitter-$name.wasm"
