# Two ways to the same system

Open `dist/Connections/Start.html`. Choose SFTP in each column. Both links use one real Share code. The receiving boards have the same lines in the opposite order. Both name SFTP.

The [original comparison](../README.md#an-independent-loss) found an author could declare HTTPS and SFTP, then lose whichever came first. In the earlier reader the same pin silently changed from SFTP to HTTPS on a reordered board. See [each opening of a link](share.tsv), including the reverse direction.

The change in `eab66a3b9` keeps one wire for each distinct statement, including the verb, any named destination and any transport. Repeating the same statement adds no evidence. The format of a board and the scan stay the same. The earlier and repaired readers used identical scans. The two versions of an authored pin differ. An old view code can still open the board but lose its selected declaration or regional crossing. It would be wrong to guess which statement was intended. A saved copy with its own reader still behaves as it did when saved.

## What can be selected

- The first six boards produced the same [counts](board.tsv) and [visible marks](mapped.tsv) as before. In the last two, the panel now lists [both wires](portal-1366.jpg). They share one position on the wall. Click the line, then choose the other under [Also here](alternatives.jpg). Sharing that view carries one selection.
- The same [CLI join](prepare.tsv) kept all nine statements on a third board. Seven connect [the client and Portal](choices-1366.jpg). Two describe the [boundary between regions](boundary.jpg). An IPsec tunnel between two regions does not prove that a particular call takes the tunnel. The panel lists both regional declarations separately.
- [Offline replay](visit.tsv) checks the two declaration orders, keyboard selection of all seven statements, a crossing and the downloaded board. The CLI and the reader keep quotes, punctuation and non-ASCII characters. [The start page](open.tsv) was exercised with mouse and emulated taps at three widths. No physical phone test.
- On the repository board, repeating a long address in the [Browser panel](dock-final.jpg) cost [80 pixels of scrolling](height.tsv) at 390 × 844. With one address to that neighbour the list shows its transport and the wire gives both. With [two addresses over the same transport](dock-pair.jpg) the list needs 189 pixels of scrolling. Both remain selectable.

This fixes a loss of data. The wall still changes when an author attaches a source folder. It still treats an unnamed incoming connection like an extra square. The [meaning of that square](../README.md#a-proposed-default-to-test) remains open.

## Repeat

Keep the earlier eight pages and their screenshots from [the first replay](../README.md#repeat) in a separate directory named by `old`. Run the following in the built repaired checkout with the study present. Run the last command after building the repository and example Explorer bundles. Browser commands use the single-machine lane.

```bash
export TSX_TSCONFIG_PATH=./tsconfig.base.json
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Research/door-meaning
out=$(mktemp -d AI-Agent-Workspace/tmp/connections-XXXXXX)
node --import tsx "$study/compare.cjs" "$out" > "$out/board.tsv"
cmp "$old/estate.fpk" "$out/estate.fpk"
node scripts/browser-lane.mjs --label marks --max-seconds 150 -- node --import tsx "$study/look.cjs" "$out" > "$out/mapped.tsv"
node --import tsx "$study/repair/prepare.cjs" "$out" > "$out/prepare.tsv"
node scripts/browser-lane.mjs --label wires --max-seconds 170 -- node --import tsx "$study/repair/visit.cjs" "$out" > "$out/visit.tsv"
node scripts/browser-lane.mjs --label share --max-seconds 150 -- node --import tsx "$study/repair/share.cjs" "$old" "$out" > "$out/share.tsv"
node "$study/repair/pack.cjs" "$old" "$out" dist/Connections
node scripts/browser-lane.mjs --label links --max-seconds 130 -- node --import tsx "$study/repair/open.cjs" dist/Connections "$out" > "$out/open.tsv"
node scripts/browser-lane.mjs --label dock --max-seconds 130 -- node --import tsx "$study/repair/height.cjs" "$out" > "$out/height.tsv"
```
