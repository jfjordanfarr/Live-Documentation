# Mobile & Themes Blind Visual Critique (`64581e9b`, 2026-12-17)

Fresh disposable Neon critic (`64581e9b-7f60-4301-8c63-c5842f67ee6a`) auditing 9 lossless PNGs (`852 KB`) in `dist/.tmp-w6-audit/`. Zero workspace docs, Memory, or code inspected.

> **Root capture-script caveat:** `d03-repo-night-world.png` and `d05-repo-3d-paper.png` stayed light/dark because `capture-wave6-audit.mjs` clicked `.frame-appearance-btn` / generic `Night` and `Paper` button selectors instead of the World Map's `Dark board` button and the 3D palette picker; `d03` and `d05` must be re-captured using the real controls (still verify what `.frame-appearance-btn` does on click and why it hides in 2D/3D). In `d05`, the tilted amber hollow rectangle is a real 3D `Chamber` doorway aperture softened by DoF, not a selection box.

---

### Headline finding (cross-cutting theme failure)
Two of the three themed desktop captures did not switch to the requested theme, and the third is half-switched:
- `d03-repo-night-world.png` ("night/dark World Map") is still 100% light mode; only the appearance button changed (`1,542` of `1,024,000` pixels = `0.15%`).
- `d04-repo-kc.png` (dark Knowledge Center) renders a dark header, dark drawer, and dark bottom-left button directly over a glaring bright light-mode World Map canvas (`#e3e6eb`) and bright white top-left book button (`#ffffff`).
- `d05-repo-3d-paper.png` ("3D Paper light theme") is 100% dark mode (`#111111` header, `#0c0d10` canvas).

Furthermore, the header appearance/theme toggle button is present on World Map (`m01`, `d02`, `d03`, `d04`) and silently vanishes once entering 2D (`m02`) or 3D (`m03`, `d05`), while World Map simultaneously displays a second moon icon in its canvas toolbar.

---

### 1. `m01-world.png` (390x844, mobile World Map, light)
- **Major — Label-to-node collision, occlusion, and ambiguous ownership:** `IPsec tunnel · declared` overlaps the 4th node's green dashed ring port, crosses the board's right edge, and covers a dark curved glyph fragment beneath `"sec"`. `gateway` and `hub` sit stacked on the vertical wire reading like `"gateway hub"`. `contracts` sits level with the 2nd cube while the 3rd cube to the left lacks a clearly attached label.
- **Major — Wrapped canvas toolbar occludes the map board:** 9 floating icon buttons (`32×32 px`) wrap into a jagged two-row block (`x=195..382, y=170..237`), with row 2 sitting directly on top of the tilted white map board's top-right border.
- **Major — Bloated 3-row header (`157 px`, `18.6%` of `844 px`):** Row 3 (`y=105..156`) holds only two orphaned `44×44 px` buttons (`72%` blank).
- **Major — Undersized touch targets on canvas overlays:** All 10 floating canvas buttons and `?` are `32×32 px` (`< 44×44 px`).
- **Minor — Truncated search placeholder and ragged Row 2 height:** `Read-only snapshot` (`149×32 px`) squeezes search to `173 px` (hard-clips `"Search files, symbols and"`) and is `12 px` shorter than adjacent `44 px` controls.
- **Minor — Duplicate theme/moon signifiers and 10 unlabeled icons:** half-filled circle in header row 3 + crescent moon in canvas toolbar row 2.
- **Minor — Misaligned bottom-right `?` vs. `0 pins`:** `?` ends at `x≈371` vs `0 pins` at `x≈381` (`10 px` off).
- **Nit — Microscopic `~8×3 px` history arrows (`←`/`→`)** and `182 px` unused gray canvas below the board.

### 2. `m02-2d.png` (390x844, mobile 2D Local Map, dark)
- **Blocker — Crowded 11-button bottom toolbar:** `314×40 px` pill packing 11 buttons at `26×32 px` (`41%` narrower than `44 px`).
- **Major — Heavy chrome (`285 px`, `33.8%`) & opaque bottom tray slicing `?`:** Full-width opaque `#1e1e1e` footer (`y=717..844`) whose top divider at `y=716` slices straight through the lower third of `?` (`32×32 px`, `y=690..721`).
- **Major — Four buttons simultaneously styled as "selected"** with identical bright white outline boxes (blurring exclusive `2D`/`3D` modes and independent toggles).
- **Major — Appearance/theme toggle silently disappears** in header row 3.
- **Minor — Ragged Row 3 alignment** (`Read-only snapshot` `32 px` vs `44 px` neighbors; cramped `106×44 px` `Path to...`).
- **Minor — Low contrast on card metadata and inline row actions:** `Gateway/Web.config` subtitle `#939393` on `#2f2f33` = `4.34:1` (`< 4.5:1`); inline pin and `···` icons `#7a8291` on `#414246` = `2.59:1` (`< 3:1`).
- **Minor — Redundant `←`/`→`/`<` navigation glyphs and bright white border on inactive `Web.config` search input.**
- **Minor — Stray orphan folder/blue-dot icons under `Gateway` header**; `Internals` dim gray circle port attached to bright green wire; undersized `36×36 px` `+`/`-`/`reset` zoom buttons; `Gateway` clips right edge.

### 3. `m03-3d.png` (390x844, mobile 3D Local Map, dark)
- **Blocker — Crowded 10-button bottom toolbar:** `286×40 px` bar with `27×32 px` buttons (`< 44 px`).
- **Major — Near-invisible 3D connecting wires** against `#0c0d10` even when `[wires]` is active; `Web.config` and `App.config` spheres nearly overlap in depth.
- **Major — Stray bright white `2 px` horizontal sliver beneath header** (`x=136..174, y=158..159`).
- **Major — Both export and theme buttons disappeared** from header row 3; `Read-only snapshot` remains `32 px` vs `44 px`.
- **Minor — Aliased/stippled back floor edge** and `~55%` empty vertical void; missing `+`/`-`/`reset` buttons vs `m02`; `32×32 px` `?` lifted above toolbar; same stuck search border and `←`/`→`/`<` clutter.

### 4. `m04-kc.png` (390x844, mobile Knowledge Center, dark)
- **Major — `8 px` inset margins leak underlying header dividers, 3D lines, and a bright white top-right sliver** (`x=323..374, y=6..7`) directly above `×`.
- **Major — Hard bottom clipping with zero scroll affordance:** `2 px` of 6th `Most used` row peeks at `y=835..837`, no visible scrollbar or fade gradient.
- **Minor — Flat button hierarchy:** `Copy for agent` and full-width `Open history (.fpk)` compete as twin bright solid CTAs (`Open history` splits `This bundle`).
- **Minor — `By directory` / `By extension` rows are `~32 px` tall** (`< 44 px`), counts sit inline instead of right-aligned; `Unanswered 1` lacks disclosure chevron; unexplained `1/4` shorthand in `Most used`.
- **Nit — No bottom border under sticky header**; tiny muted `estate`/`Today` pills and monospace metadata (`5.22:1` peak).

### 5. `d01-scanner-home.png` (1280x800, desktop Scanner home, dark)
- **Major — Harsh `1 px` `0`-radius white rectangle** (`x=531..748, y=256..417`) around the isometric cube slicing straight through the halo on initial load.
- **Major — Overly bright, muddy, flattened elliptical white halo** (`473×236 px`) whose top edge (`y=204`) touches `Live Documentation` (`y=207`).
- **Major — Left-aligned `Live Documentation` title** (`x=402`) over an otherwise centered layout (`x=640`), small scale, no subtitle.
- **Major — Tiny `26 px` buttons & redundant folder-picker buttons:** `Choose folder` (`128×26 px`) overlaps the bottom half of the tray; `Browser folder dialog` (`26 px`) beside `Open saved scan (.fpk)` (`26 px`) with no explanation of how it differs from `Choose folder`.
- **Minor — Awkward privacy-card copy & orphan word:** `"Everything happening now is happening on your machine."` strands `"machine."` on line 2; tight paragraph gap above muted lines (`5.1:1`).
- **Minor — Sparse shell:** `> 85%` blank `#18181a`, no theme toggle or `?` help.

### 6. `d02-repo-live-world.png` (1280x800, desktop Repo live World Map, light)
- **Major — Ragged `32 px` vs. `36 px` height mismatch across Header Row 2:** `Search` (`360×32`), `share` (`32×32`), `export` (`32×32`) vs. `Save Copy` (`110×36`), `Scan` (`75×36`), appearance button (`36×36`).
- **Major — Duplicate theme (half-circle + moon) and three download/save icons** (`Save Copy`, header export, canvas toolbar download).
- **Minor — Straight dashed lines from `web-tree-sitter` and `grammars`** poke into flat diamonds with no port glyphs and converge on one dark dot under `browser`.
- **Minor — Microscopic `~8×3 px` `←`/`→` arrows** (`4.12:1`), weak clickable affordance on header stats, title reads `Browser scanner` rather than repo name; no visible legend; tiny `10` vertical pins below `live-documentation` slightly fuzzy at `1×`.

### 7. `d03-repo-night-world.png` (1280x800, intended night/dark World Map)
- **Blocker (capture/toggle):** Still 100% light mode (`0.15%` pixel diff — only `.frame-appearance-btn` gained `#046aac` focus ring and `#d7e7f2` fill). Verify real `Dark board` control and why `.frame-appearance-btn` gave zero visible theme/state feedback.
- **Minor — Oversized `44×44 px` focus ring** on `36×36 px` button sits `4 px` from row dividers.

### 8. `d04-repo-kc.png` (1280x800, desktop Repo Knowledge Center, dark)
- **Blocker — Split-brain dark chrome (`#111111` header, `#1e1e1e` drawer, dark `+ Add another folder`) over un-themed bright light World Map (`#e3e6eb`) and white top-left book button.**
- **Major — Hard bottom clipping of `Open history (.fpk)`** (`y=778..792`, `~2 px` of top ascenders peeking) with no visible scrollbar or bottom fade.
- **Major — Duplicate `"Left out by Git ignore rules"` label** on consecutive rows (`1 file left out` and `40 folders left out whole, not looked inside`).
- **Minor — Jagged wrapping in `This bundle`** (`"unsupported"` split from `"35"` across line break); unbalanced 5-item `Reading stops` 2-column grid + cramped `Copy for agent`; drawer covers `browser (local-scanner)` (`lo...`) with no scrim; persistent `32 vs 36 px` Row 2 mismatch; bare `×` close button with no bottom header divider.

### 9. `d05-repo-3d-paper.png` (1280x800, intended 3D Paper light theme)
- **Blocker (capture/toggle):** Still 100% dark mode (`#111111` / `#0c0d10`); Paper light-theme contrast must be re-captured using the real 3D palette picker.
- **Major — Both theme toggle and export button vanished** from Header Row 2 (only `share` remains).
- **Major — Disconnected blurry amber rectangle** (`x=797..817, y=180..213` — real 3D `Chamber` doorway aperture under DoF).
- **Major — Contradictory/overloaded header stat string:** `"18 of 2,096 files shown · 93 groups, 192 alone"` beside visible folded hull counts summing `2,074` (`2,074 + 18 = 2,092`, `4` short of `2,096`).
- **Minor — Faint wires/leader lines** and gloomy dark-gray radial stems (Control layout); offset floor shadow blotches; `.github · 7` straddling stem/wireframe corner; low-contrast bottom bar border & unexplained tiny white badge dot on rightmost button; `32 vs 36 px` Row 2 left group; root diamond omits text label.
