# 2D Structure on Pinned Files & Updated Structure / Flow Icons (2026-12-05)

Visual verification on this repository in both **Graphite Vivid** (dark) and **Paper** (light) at `1280×800`, after shipping the chosen **2×2 rounded-square grid** (`Structure`) and **two open-ring pins with horizontal-tangent S-curve wire** (`Flow`) icons and enabling 2D **Structure** on pinned files.

## Toolbar Icons at 1×

| View | Graphite Vivid | Paper |
| --- | --- | --- |
| Active **Flow**, **Structure** enabled | `07-toolbar-flow-graphite.jpg` | `07-toolbar-flow-paper.jpg` |
| Active **Structure**, **Flow** showing its neutral hidden-connections dot | `08-toolbar-structure-graphite.jpg` | `08-toolbar-structure-paper.jpg` |

**Visual check:** Both icons sit centered and crisp at `1×` in both themes. The neutral dot on **Flow** sits in the top-right corner clear of the S-curve and both open rings.

## Journey 1 — Opening a File-Pin Link (`scripts/live-docs/cli.ts`), Toggling to Structure, Hovering, and Returning to Flow

1. **Arrival in 2D Flow** (`01-cli-flow-arrival-{graphite,paper}.jpg`): Opening a shared link that pins `scripts/live-docs/cli.ts` lands in wired left-to-right **Flow**, with **Structure** immediately clickable (no longer greyed out).
2. **Switched to 2D Structure at rest** (`02-cli-structure-rest-{graphite,paper}.jpg`): Clicking **Structure** drops all permanent file-to-file wires (`0` `.connection-path` elements) and regroups only the currently shown cards into their folder boxes — no unasked sibling files added. Folded subfolders (`inspect +2`, `link +2`) sit cleanly side by side at the top of `scripts/live-docs`, `cli.ts` wears the bright pinned frame and pressed pin button, and **Flow** lights its quiet neutral corner dot with the hidden connection count.
3. **Hovering `cli.ts` in 2D Structure** (`03-cli-structure-hover-{graphite,paper}.jpg`): Hovering `cli.ts` fades unrelated cards, illuminates its connected partners, lights its folded-folder conduits, and draws clean Offers → Uses hover wires routed strictly through empty row and column gutters (zero card-text or directory-label crossings).
4. **Hovering a pulled-in neighbour (`leave-out.ts`)** (`03b-cli-neighbour-hover-{graphite,paper}.jpg`): Hovering any neighbour card immediately shows why it is on screen by drawing its clean gutter connection straight back to `cli.ts` while fading the rest.
5. **Returning to 2D Flow** (`04-cli-flow-return-{graphite,paper}.jpg`): Clicking **Flow** restores the full left-to-right wired neighbourhood cleanly.

## Journey 2 — Pinning a File (`palette.ts`) While Already in 2D Structure (`packages/explorer/src/client`)

1. **At rest after pinning `palette.ts`** (`05-client-structure-pin-rest-{graphite,paper}.jpg`) and **reading-size close-up** (`05b-client-structure-pin-reading-{graphite,paper}.jpg`): Starting inside `packages/explorer/src/client` in 2D **Structure** and pinning `palette.ts` keeps the view in calm **Structure** (`0` permanent file-to-file wires) without scrambling the open folder into a hairball. `palette.ts` stands out unmistakably with its pressed pin button and outer selected frame (cleanly outside the documentation-backed inset edge and inside the test-backed halo), while pulled-in neighbours (like `packages/explorer/tsconfig.json`) wear no pin mark.
2. **Hovering `palette.ts`** (`06-client-structure-pin-hover-{graphite,paper}.jpg`): Hovering `palette.ts` immediately explains every card and folded folder it pulled in, routing 4 card-to-card hover wires through empty gutters with zero text overlap while lighting all 6 closed-folder conduits simultaneously.
