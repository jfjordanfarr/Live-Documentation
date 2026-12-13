# Why did a browser reveal move the entire map?

The [comparison between scans](spacing.tsv) measures row order. The blank page in the failing check had a separate cause. Tuning's hidden descriptions and the words for its changed-settings count were positioned relative to the page. Opening Tuning and Colour in an 800 px window gave the page 2,108 px of scrollable height. A browser could then scroll the entire application to reveal a control or a match for Find.

On the hosted estate, [pressing Zoom Out](mode.tsv) with the mouse at the button's centre or pressing Enter kept the page still. Playwright could retry a click while the button moved up two pixels on hover. Its retries can ask the browser to put the button at the top of the window. In the failing run this moved every card up by 742 px before the second press.

A second check uses Chromium’s `window.find("What frames the map: the sidebar")` while Tuning and Colour are open. It finds the screen reader description for Frame and shifts the original page 1,308 px at 800 px tall or 1,568 px at 540 px tall. Both windows go blank. With the fix, Find still matches and neither page moves. No zoom or retried click is involved.

| Before | After |
| --- | --- |
| [Three Zoom Out clicks](before-locator-800.jpg) | [Three Zoom Out clicks](after-locator-800.jpg) |
| [Find at 1280 × 800](before-find-800.jpg) | [Find at 1280 × 800](after-find-800.jpg) |
| [Find at 1280 × 540](before-find-540.jpg) | [Find at 1280 × 540](after-find-540.jpg) |

Giving [the whole Tuning section](../../../../../../../packages/explorer/src/client/styles/shell.css#L1590) relative positioning keeps its descriptions within the sidebar. Restricting that change to the controls alone still let the count in the heading add 49 px to a 540 px page. The [browser reveal test](../../../../../../../tests/e2e/explorer-navigation.spec.ts#L219) asks the browser to reveal Zoom Out with Tuning open. The [badge test](../../../../../../../tests/e2e/doorway-symbols.spec.ts#L246) checks the edges of both badges against the window and identifies which element would receive a press at each centre.

## Replay

From the repository root, build the Explorer samples with `npm run e2e:bundles`. Supply two site directories to [the comparison](mode.cjs), each holding `samples/estate`. The original was built before the CSS change. To recreate it, copy the current sample and replace only its `static/styles/shell.css` with the version from `1a5fbb517`. The two original samples differed by that one line. Browser retry timing can vary.

```sh
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Research/routes
work=$(mktemp -d AI-Agent-Workspace/tmp/route-check.XXXXXX)
mkdir -p "$work/before/samples"
cp -R dist/explorer/samples/estate "$work/before/samples/"
git show 1a5fbb517:packages/explorer/src/client/styles/shell.css > "$work/before/samples/estate/static/styles/shell.css"
node scripts/browser-lane.mjs --label route-check --max-seconds 120 -- env TSX_TSCONFIG_PATH=./tsconfig.base.json node --import tsx "$study/mode.cjs" "$work/out" "$work/before" dist/explorer
```
