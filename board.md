# Browser scanner

## Metadata
- Layer: 3

## Authored
### Purpose
How the scanning page reaches a computer and reads a folder there. This checkout is one system. Open `live-documentation` to explore the code, including the command line, tests and examples.

### Notes
The [Pages workflow](.github/workflows/pages.yml) checks out this repository, generates its scan and publishes the Explorer. The [site builder](scripts/live-documentation/visualize-static.ts) includes a second page, `live-documentation-scanner.html`. The download ends at the browser. Save that file and you can disconnect before choosing a folder.

The [scanner builder](packages/explorer/src/shared/scannerBuilder.ts) packs the Tree-sitter runtime in WebAssembly and eight language grammars into that file. C# and PowerShell come from this repository, the other six from `@vscode/tree-sitter-wasm`. The computer reads the selected files locally. It sends neither the files nor the scan to Pages.

Only the repository has a folder in this scan. The other pieces and their connections describe this delivery path by hand. A package named in a repository manifest need not ship in the page.

## Declared

### Things

#### `GITHUB`
- Kind: cloud
- Holds: `live-documentation`, `github-actions`, `github-pages`
- Links: [GitHub Actions](https://github.com/jfjordanfarr/Live-Documentation/actions)

#### `LOCAL`
- Holds: `browser`, `selected-folder`, `web-tree-sitter`, `grammars`

#### `live-documentation`
- Kind: repository
- From: `.`
- Links: [GitHub repository](https://github.com/jfjordanfarr/Live-Documentation), [Main branch](https://github.com/jfjordanfarr/Live-Documentation/tree/main)

#### `github-actions`
- Kind: runner

#### `github-pages`
- Kind: site
- Serves: `https://jfjordanfarr.github.io/Live-Documentation/live-documentation-scanner.html` (address)
- Links: [Live Explorer](https://jfjordanfarr.github.io/Live-Documentation/)

#### `browser`
- Kind: local-scanner

#### `selected-folder`
- Kind: input

#### `web-tree-sitter`
- Kind: library
- Links: [Tree-sitter docs](https://tree-sitter.github.io/tree-sitter/)

#### `grammars`
- Kind: library

### Connections
- `github-actions` to `live-documentation` over `actions/checkout`
- `github-actions` to `github-pages` over `actions/deploy-pages`
- `browser` to `github-pages.https://jfjordanfarr.github.io/Live-Documentation/live-documentation-scanner.html` over `initial HTML download`
- `browser` to `selected-folder` over `local file reads`
- `browser` depends on `web-tree-sitter` over `bundled Tree-sitter runtime (.wasm)`
- `browser` depends on `grammars` over `eight bundled WebAssembly grammars`

## Legend
- `repository` as cube
- `runner` as cube
- `site` as sheet
- `local-scanner` as cube
- `input` as sheet

## Layout
- `live-documentation` at 3, 4
- `github-actions` at 8, 9
- `github-pages` at 13, 4
- `browser` at 21, 4
- `selected-folder` at 27, 4
- `web-tree-sitter` at 18, 10
- `grammars` at 24, 10
