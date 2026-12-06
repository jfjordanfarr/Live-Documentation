# 2D Performance-Budget Folder Folding & Sunlit/Moonlit Doorway Styling

_Historical capture, December 6, 2026._ Matched `1280×800` screenshots capturing the Wave 2 Builder A implementation of:

1. **Performance-budget 2D folder folding (`HUB_LIMIT = 48`, `EXPLICIT_UNFOLD_DIRECT_LIMIT = 96`)** with redesigned self-evident `Show` / `Show … more` / `Fold` folder header controls, zero dead `opensNothing` spans, corrected chevron orientation (`>` collapsed, `v` expanded), and explicit `"Fold connected (N)"` / `"Show N connected"` backup actions in the directory `⋯` menu.
2. **Sunlit (Paper light theme) and Moonlit (Graphite Vivid dark theme) external doorway symbol rows** on the 2D local map, driven exclusively by semantic `--doorway-*` tokens in `palette.ts` (zero hardcoded hues in CSS) and threading `kind`, `openings`, and `contracts` through both static bundles and `.fpk` browser scans.

## Screenshots

### Part 1 — 2D Folder Folding & Unfolding
- **`01-shelf-folded-fit.png`** — Folded hub initial view on `shelf` (`src/commands/core/registry.ts`, 64 connected files > `HUB_LIMIT = 48`). All six off-path folders (`tests`, `plugins`, `cli`, `internationalization`, `backgroundJobScheduling`, `util`) stand closed with working `Show ● N` pills (Uses green / Offers blue role dots), generous bottom padding even on two-line `backgroundJobScheduling`, and already-open `src/commands` displays an inline full-size `Show ● 49 more` pill.
- **`02-shelf-internationalization-expanded.png`** — Narrow single-card folder `src/internationalization` expanded from Fit view: full folder name `internationalization` without `internatio…` double-ellipsis truncation, downward `v` chevron matching visible `messages.ts`, crisp `Fold ● 1` pill inside the 60 px header strip, and `⋯` cleanly inside the border.
- **`02b-shelf-internationalization-reading-closeup.png`** — Reading-zoom close-up of expanded `src/internationalization`: full `src/internationalization`, `⋯`, `⟜`, and raised `Fold ● 1 connected` pill button on Line 2 with zero truncation or overflow.
- **`03-shelf-cli-expanded.png`** — Multi-file folder `src/cli` expanded alongside `src/internationalization`: inline full-size `Fold ● 2` beside `v src/cli`, both unfolded cards (`prompt.ts`, `main.ts`), and `commands` tab displaying `Show ● 49 more` cleanly above `core`.
- **`03b-shelf-cli-menu-open.png`** — Directory `⋯` menu open on expanded `src/cli`, showing the explicit `Fold connected (2)` backup command.
- **`04-hub-flat-folder-picker.png`** — Giant flat folder past `EXPLICIT_UNFOLD_DIRECT_LIMIT = 96` (`src/core` with 120 direct connected users on a 300-user hub): clicking `Show ● 120 more connected` opens `.local-connected-picker` with `"Show all 120 connected cards"` and a filterable list of all 120 connected files (replacing the old non-clickable `opensNothing` `<span>`).
- **`05-ordinary-file-unfolded.png`** — Ordinary ~20–48 connection file (`packages/engine/src/live-docs/pathfind.ts`, 19 connected files <= `HUB_LIMIT = 48`) rendering all 20 cards directly with zero forced folding.

### Part 2 — Sunlit (Paper) & Moonlit (Graphite Vivid) Doorways on `estate`
- **`06-estate-moonlit-gateway-closeup.png`** — `Gateway/Controllers/PaymentsController.cs` in **Graphite Vivid** (dark mode): cool silver-blue moonlight shining into `Get` (`GET api/payments/{paymentId}`) and `Post` (`POST api/payments`), while `Internals` stays unlit.
- **`07-estate-sunlit-gateway-closeup.png`** — Exact matched shot in **Paper** (light mode): warm golden sunlight shining into `Get` and `Post` with high-contrast amber-gold badges while `Internals` stays unlit.
- **`08-estate-moonlit-hub-vs-contract.png`** — `Hub/PaymentHub.cs` in **Graphite Vivid** (moonlight): hosted SOAP opening `PaymentHub` (`IPaymentHub`) shines with its 2-line prose inside the exact 66 px row height; non-opening methods (`PostPayment`, `GetPayment`) and neighbouring shared-library `Contracts/IPaymentService.cs` (which carries `contracts` without `openings`) remain completely unlit.
- **`09-estate-sunlit-hub-vs-contract.png`** — Exact matched shot of `Hub/PaymentHub.cs` vs unlit `Contracts/IPaymentService.cs` in **Paper** (sunlight).

## Blind Screenshot-Only Verification Summary

Two independent fresh `research` subagents with zero code/DOM access inspected only neutrally named PNGs (`shot-1.png`..`shot-4.png`):

- **Round 1 (`b9c91b57-51f6-45fa-8d4f-04a7e7fae449`):** Accurately deduced `Show ● N`, `Fold ● N`, chevron directions, and Offers/Uses dot colors, but flagged **FAIL** due to: (1) `internationalization` truncating to `v internatio…  …` upon expansion; (2) overshrunk sub-line `Show ● 49` / `Fold ● 1` pills crowding `core` at far zoom; (3) tight bottom border clearance on two-line `backgroundJobScheduling`; and (4) pre-existing Explorer controls (`⟜` ancestry icon, `src/` prefixes, hidden-cell dots) plus dual `v` + `Fold` visual separation.
  - **Iteration applied:** Lowered expanded membrane `--dir-floor` to `1` so long single-word names like `internationalization` never truncate; added `.local-directory-label--joined-inline` so wide expanded headers (`src/commands`, `src/cli`, `src/app`) place full-size `13 px` pills inline beside the folder name; increased counted closed-box bottom padding.
- **Round 2 (`8c531bc0-cd29-4fec-9d1b-73970df51dcb`):** Confirmed **zero folder-name truncation**, matching chevron directions, clear visual distinction between `Show` and `Fold` pills, and sharp reading close-up, while catching three remaining polish details on our controls: (1) `internationalization`'s sub-line `Fold ● 1` scaled smaller than sibling `src/cli`'s inline `Fold ● 2`; (2) `commands` tab's sub-line `Show ● 49` sat close to `core` and lacked the word `"more"` to distinguish already-open folders from closed boxes; (3) `backgroundJobScheduling` still looked slightly tight at Fit zoom.
  - **Final iteration applied (captured in the committed PNGs above):** Added `"more"` on already-open encasing folders (`Show ● 49 more`, `Show ● 120 more connected`), normalized sub-line pill scale (`clamp(0.8, 1.75 / var(--dir-scale), 1.35)` at `top: 14px`) so `Fold ● 1` matches sibling pills while staying strictly inside the 60 px header strip above `core`, and added `+ 28px` counted closed-box height for generous bottom padding on `backgroundJobScheduling`.
