# Live Documentation itself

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

## Stories

### How it came to be

#### October 16, 2025

1. `live-documentation`: Thirty files of plans and prompts, and no program yet. It is to be an extension for VS Code that warns when linked files drift apart.

#### November 10, 2025

2. `live-documentation`: Every source file gets a page that says what it offers and what it uses, written by the tool. About 260 pages in one day.

#### November 21, 2025

3. `live-documentation`: The first picture. An agent was free to choose its own project, and drew the pages as a graph in 3D.

#### February 18, 2026

4. `live-documentation`: Whatever cannot say why it exists has to go. The language models inside it and the warnings in the editor leave: 146 files in two days.

#### April 2, 2026

5. `live-documentation`: Here it rests for half a year. The agents that built it could not see what they had built.

#### September 28, 2026

6. `packages/engine/`: It is taken up again and put in order. One package reads the code, another shows it.

#### October 18, 2026

7. `packages/explorer/src/client/history/`: From now on it can show how it grew. This story is told with it.

#### December 4, 2026

8. `tests/integration/programs/`: Small programs in every language, some made to trip it up. What it says of them is held against compilers, and against answers worked out by hand.

#### December 9, 2026

9. `live-documentation`: Nearly 2,000 pages leave in one day. All they said fits into one small file, and a page is written only for whoever asks for it.

#### December 31, 2026

10. `packages/explorer/src/client/scene/`: One space, from the whole town down to a single function. You are in it.
