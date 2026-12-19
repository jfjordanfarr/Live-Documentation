# Returning from Get on the estate board

Open the estate with Gateway pinned. Open **Offers**, press **Get**, then go Back. Each mouse replay used the visible control’s centre, recorded before moving to it. The script scrolls that control into view first. Each pair of pictures below has the same Get link at the same height on return. The complete link lies inside the panel’s scrolling area and holds focus. The visit adds one entry and returning adds none.

| Chromium viewport | Offers | Scroll top, before and after | Leave | Local Map | Back |
|---|---:|---:|---|---|---|
| 390 × 844 | 2 | 163 px | [before](narrow-leave.jpg) | [file](narrow-local.jpg) | [after](narrow-back.jpg) |
| 1366 × 768 | 2 | 109 px | [before](desktop-leave.jpg) | [file](desktop-local.jpg) | [after](desktop-back.jpg) |
| 1366 × 768, keyboard | 2 | 109 px | [before](keys-leave.jpg) | [file](keys-local.jpg) | [after](keys-back.jpg) |
| 390 × 680 | 32 | 1,080 px | [before](deep-leave.jpg) | [file](deep-local.jpg) | [after](deep-back.jpg) |

The keyboard check uses the same sample and a freshly bundled private copy of the client after matching door kind as well as name and file. Press Enter on **Offers**, Tab down to **Get**, press Enter, then press Enter on the top bar's **Back** button. The probe targets the two controls directly and uses actual Tab stops to find Get.

Only the 32-offer stress test adds synthetic data. The probe intercepts the sample data within its own browser page, adding 30 more routes on the same Get method. The other cases use the served estate unchanged. Each picture has a matching JSON with address, link bounds, focus, scroll, entry count and script errors.

To repeat the [walk](offers.cjs), build the samples first. From the repository root run the following.

```sh
probe=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-19/Screenshots/door-return/offers
out=$(mktemp -d)
export TSX_TSCONFIG_PATH="$PWD/tsconfig.base.json"
node scripts/browser-lane.mjs --label offers --max-seconds 60 -- node --import tsx "$probe/offers.cjs" "$out" dist/explorer
node scripts/browser-lane.mjs --label offers-keys --max-seconds 30 -- node --import tsx "$probe/offers.cjs" "$out" dist/explorer keys
```
