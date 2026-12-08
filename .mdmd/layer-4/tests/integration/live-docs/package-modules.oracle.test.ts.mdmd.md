# `tests/integration/live-docs/package-modules.oracle.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/integration/live-docs/package-modules.oracle.test.ts`
- File Bytes: 7268
- Generated At: 2026-12-08T20:42:27.538Z

## Authored
### Purpose
Holds the reader of `package.json` to Node's own resolver over real manifests rather than made ones: every package installed under this repository's `node_modules`, nested ones among them. For each, Node is asked to resolve the package's name from the folder that holds it, both by `require.resolve` and by `import.meta.resolve`. The files the reader takes as the package's module entries are set beside Node's. A package either agrees or disagrees by a cause named against Node's documented algorithm, and the count of each is the committed register `expected/package-modules.json`. A count that moves fails the test.

### Notes
- Written on 2026-11-22 at root's ask, after the reader was mended to read `exports` as Node does (`json.exports.test.ts` holds eleven made shapes). Of 281 packages, 229 agreed with the reader as it then was. It read `main` as written, with no `index.js` when a package had no `main`, no completion of a `main` that leaves off its extension or names a folder, and no fall-back when `main` names no file. Following Node's legacy resolution of `main` made 273 agree.
- The disagreements left are registered, each with its reason: two packages named as Node's own modules (`punycode`, `string_decoder`).
- The ESM side is asked with `--experimental-import-meta-resolve`, without which Node ignores `import.meta.resolve`'s parent. Until that was found later on 2026-11-22, six nested copies were registered as answered with the top-level copy's file; asked with the flag, they agree, and 279 of 281 packages agree.
- Files are compared as files on the disk, as the reader takes the first of Node's candidates that its listing holds; Node's ESM resolver may name a file an export names that is not there.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The files a package's own name loads, as the reader of `package.json` takes them (`packageModules` in
`packages/engine/src/live-docs/adapters/json.ts`), held to Node's own resolver over real manifests: every package
installed under this repository's `node_modules`, nested ones among them. For each, Node is asked to resolve the
package's name from the folder that holds it, by `require.resolve` and by `import.meta.resolve`, and the reader's
files are set beside Node's. Each package is then one of: the two agree, or a disagreement of a cause named in
Node's documented algorithm. The count of each is the committed register
(`expected/package-modules.json`), and a count that moves fails the test, as the oracles' registers are kept, so that
a mend shows as a count that falls and a new kind of package as one that appears.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:child_process` - `execFileSync`
- `node:fs` - `fs`
- `node:module` - `createRequire`, `isBuiltin`
- `node:path` - `path`
- `node:url` - `fileURLToPath`, `pathToFileURL`
- [`json.packageModules`](../../../packages/engine/src/live-docs/adapters/json.ts.mdmd.md#symbol-packagemodules)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
