# Isolating the wire-width change

The [second trial](width.json) kept the original pointer rule. Only the three selectors limiting inheritance of `--wire-band` changed. The [shared build](../replay/postdoor.json) updated 8,201 and 8,183 elements in two subsequent style tasks. The isolated run updated 5,972 and 5,954, saving 2,229 on each update as in the combined trial. These updates took 58.6 ms and 59 ms against 71.6 ms and 70.7 ms. The narrower rule is the one applied.

[Overview](width-far.png) and [reading](width-near.png) retained exactly the same measured bounds for all 34 cards in both poses, with zero card descendants taking pointer events at overview and 4,555 at reading. The initial change to overview took 174 ms, against 142 ms before. The longest individual task took 186 ms against 185 ms before. This shows a smaller repeated style update. A smooth crossing under heavier load is still an open question.

From the repository root after building the site, use the same tracing program as the [first trial](../README.md). Use the baseline folder created here for that comparison too.

```sh
probe=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-19/Probes/map-details/traced
out=$(mktemp -d)
export TSX_TSCONFIG_PATH="$PWD/tsconfig.base.json"
node "$probe/isolated/width.cjs" dist/explorer "$out"
node scripts/browser-lane.mjs --label trace-width --max-seconds 75 -- node --import tsx "$probe/trace-wheel.cjs" "$out/replay" "$out/postdoor" "$out/width"
```
