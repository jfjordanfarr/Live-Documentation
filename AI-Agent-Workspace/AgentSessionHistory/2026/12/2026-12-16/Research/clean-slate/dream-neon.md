# A First-Principles Design for Seeing Software Clearly

---

## 1. The Core Spatial & Conceptual Model

### One Unifying Object: The Block

Every real thing in a software estate — an entire system, a folder, a single file, an individual function or database procedure, or a human-declared outside system — has the exact same anatomy on screen. Call it a **Block**.

Every Block has three parts that never swap places at any scale:

1. **Left edge — What it offers:** The public doors facing callers (routes, exported functions, stored procedures, database tables, configuration keys, document headings). Marked by hollow sockets (`○`) seated on the left border.
2. **Interior — What lives inside it:** Its real name, its honest size (how many files, lines, or references live inside — so a 4,000-line tangle looks visibly heavier than a 20-line helper), and its children when opened in place.
3. **Right edge — What it uses:** The outgoing references reaching other Blocks (calls, imports, routes hit, queries, configuration reads). Marked by solid plugs (`●`) seated on the right border.

Because **offers always sit on the left** and **uses always sit on the right**, every scale arranges itself in one deterministic direction: **callers on the left, targets on the right**, arranged into fixed vertical **Columns** by dependency depth.

- **No physics simulation, no random reshuffling:** Blocks never float or rearrange themselves when you click or filter. Within each column, siblings keep a stable, deterministic order (grouped by parent folder, then alphabetical).
- **No shrinking text:** Names stay at full readable size (around 13–14px on screen, 8.5–9pt on paper). You never zoom out into microscopic ant-sized boxes. Instead, scale changes by **folding and opening Blocks in place** (always printing exact counts of what is folded) or **stepping into** a Block to make it your working frame.
- **Ugly code draws ugly:** Clean one-way layers flow left to right. Circular dependencies visibly loop backward (right to left) along an overhead return rail, piling up where tangles exist. A file calling 130 procedures out of 373 has a visibly heavy outgoing trunk carrying the exact count.
- **Orientation stays rock-solid across motion (designed for borderline aphantasia):** You are never asked to hold an invisible mental picture across jumps. When you focus or trace something, **everything irrelevant stays at its exact coordinates and simply fades back** to low contrast. When you step inside a system or folder, its outside callers stay pinned in a thin **Left Dock** and its outside targets stay pinned in a thin **Right Dock**, while a single **Path Rail** along the top (`Estate › payment-service`) keeps your exact location visible.

### Exactly Two Surfaces — And Why Not One or Three

The entire tool consists of **two coupled surfaces**:

1. **The Map** — One continuous spatial sheet showing structure, containment, and flow across every scale (estate, system, folder, file, and individual symbol rows inside a file).
2. **The Reader** — One docked text pane beside the Map (right side on wide screens, slide-up drawer on narrow phones, numbered evidence pages on print) that displays verbatim source lines, before-and-after code diffs, full lists of bundled calls, ambiguous candidate lists, or human notes.

**Why not one surface?**
Seeing structure across six systems and reading 60 lines of SQL or a before-and-after diff have opposite geometric needs. Expanding raw code inside a Map box stretches that column thousands of pixels downward, shoves neighbors out of sight, breaks narrow screens, and ruins paper printing. Keeping raw text in the Reader lets a File Block on the Map crack open *only* to its **Symbol Rows** (its offered and used names) so `POST` and `GET` visually separate inside the exact same file without wrecking the sheet's shape.

**Why not three or more surfaces (separate Diff view, Trace view, Table view, Architecture view)?**
Every extra mode forces a person — especially a non-software colleague or someone with borderline aphantasia — to mentally re-learn where every box moved. By keeping **Traces**, **Change Reviews**, **Zooming from Estate to Symbol**, and **Human Declarations** all on the exact same Map coordinates (paired with the exact same Reader for verbatim proof), learning System A trains spatial habits that carry directly to System B.

---

### What the Screen Actually Looks Like

#### (a) Multi-System Estate Scale

Six systems arranged left to right by real runtime flow, with build-only shared libraries tucked cleanly underneath, human-declared externals shown in open-corner dashed frames (`⌜ - - ⌝`), process crossings marked (`‖`), unlinked folders kept honestly on a lower shelf, and the exclusion seal (`[///]`) in the top bar:

```text
┌────────────────────────────────────────────────────────────────────────────────────────────────┐
│ Estate  [ Filter names...              ]   [Follow] [Hold] [Compare] [Share] [Print]    [///]  │
├────────────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                               prod-tunnel-02   │
│  ┌────────────┐    ┌───────────┐    ┌─────────┐    ┌───────────┐    ┌──────────┐  [decl.] ⌜ - - - - ⌝
│  │web-checkout●─‖─▶○api-gateway●─‖─▶○ rpc-hub ●─‖─▶○ payment-  ●─‖─▶○ sql-     ●===‖==▷○ oracle- │
│  │ 312 files  │    │ 84 files  │    │146 files│    │ service   │    │ payments │       │ core    │
│  └────────────┘    └───────────┘    └────┬────┘    │ 420 files │    │ 373 proc │       │ (no src)│
│                                          ·         └─────┬─────┘    └──────────┘       ⌞ - - - - ⌟
│                                          · (build)       · (build)                             │
│                                          ▼               ▼                                     │
│                                       ┌─────────────────────┐                                  │
│                                       │○ shared-models      │                                  │
│                                       │  48 files           │                                  │
│                                       └─────────────────────┘                                  │
│                                                                                                │
│ ── Supporting / No static links found ──────────────────────────────────────────────────────── │
│  ┌────────────┐\   ┌────────────┐                                                              │
│  │ runbooks/  │    │ deploy-cfg/│                                                              │
│  └────────────┘    └────────────┘                                                              │
└────────────────────────────────────────────────────────────────────────────────────────────────┘
```

#### (b) Single-System / Folder Scale (Inside `payment-service`)

Stepping inside `payment-service` keeps outside callers pinned in the **Left Dock** and outside targets pinned in the **Right Dock**. Tests sit in their own ruled **Test Strip** directly above the columns they test (never pretending to be production entrypoints). A circular dependency between `billing/` and `ledger/` visibly arcs backward across the top rail. A crowded hub between `OrderProc.cs` and `sql-payments` appears as a thick double-rail trunk with its exact count (`130`). Folded items carry exact counts (`+ 361 more`). Config files have bracketed corners, unparsed files have jagged bottoms:

```text
┌────────────────────────────────────────────────────────────────────────────────────────────────┐
│ Estate › payment-service  [ Filter... ]   [Follow] [Hold] [Compare] [Share] [Print]     [///]  │
├──────────┬──────────────────────────────────────────────────────────────────────────┬──────────┤
│ INBOUND  │ ── Tests (hatched) ────────────────────────────────────────────────────  │ OUTBOUND │
│          │ ┌────────────────────┐               ┌────────────────────┐              │          │
│ rpc-hub ●│ │▒ PaymentSvc.test   ●──────────────▶│▒ Billing.test      │              │● sql-    │
│  (4)    ││ └────────────────────┘               └────────────────────┘              │  payments│
│         ││                                                                          │  (130)   │
│         ││                           ◀─────────── circular cycle ───────────┐       │          │
│         ││ ┌────────────────────┐    ┌────────────────────┐    ┌────────────┴─────┐ │● shared- │
│         ││ │○ handlers/         ●───▶○ billing/           ●───▶○ ledger/          │ │  models  │
│         │├─┼─▶ PaymentCtrl.cs   │    │  OrderProc.cs      ●══════130══════════════╪═┼─▶ (procs)│
│         ││ │   RefundCtrl.cs    │    │  InvoiceCalc.cs    │    │  LedgerSync.cs   │ │  (+243   │
│         ││ │   + 9 more         │    │  + 14 more         │    │  legacy.awk      │ │   other) │
│         ││ └────────────────────┘    └─────────┬──────────┘    ╰~~~~~~~~~~~~~~~~~~╯ │          │
│         ││                                     │               (unparsed text)      │          │
│         ││                                     ▼                                    │          │
│         ││                           [ appsettings.json ]                           │          │
│         ││                           [  PaymentsEnabled ]                           │          │
│         ││                                                                          │          │
│         ││ ── Assets & Docs ──────────────────────────────────────────────────────  │          │
│         ││ ┌──────────────┐\  ┌──────────────────┐                                  │          │
│         ││ │ README.md    │   │░░░░ logo.png 18KB│                                  │          │
│         ││ └──────────────┘   └──────────────────┘                                  │          │
└──────────┴──────────────────────────────────────────────────────────────────────────┴──────────┘
```

#### (c) Close-Up Reading & Comparison Scale (Map + Reader Together)

On the left, the Map stays at the exact same coordinates while irrelevant blocks fade back. Only the files touched by the two pinned traces crack open to their **Symbol Rows** — visually proving that `POST` (Pin A, thick line `══▶`) checks `PaymentsEnabled` and reaches `oracle-core`, while `GET` (Pin B, single line `──▶`) hits `usp_GetPayment` and stops cleanly with zero static stop-marks. On the right, the **Reader** displays the verbatim SQL proof for `usp_GetPayment`:

```text
┌────────────────────────────────────────────────────────────────────────────────────────────────┐
│ Estate  [ Filter... ]   Pinned: [A: POST /payments] [B: GET /payments/{id}]   [Share] [Print]  │
├─────────────────────────────────────────────────────┬──────────────────────────────────────────┤
│ (Map — irrelevant files faded in place)             │ READER: sql-payments/usp_GetPayment.sql  │
│                                                     │ [Copy path] [Hold Proof] [Close]         │
│ ┌─ api-gateway/routes/payments.ts ────────────────┐ │ ──────────────────────────────────────── │
│ │○ POST /payments ═══════════════════════╗  (A)   │ │  1  CREATE PROCEDURE dbo.usp_GetPayment  │
│ │○ GET  /payments/{id} ────────────────┐ ║  (B)   │ │  2    @PaymentId UNIQUEIDENTIFIER      │
│ │  + 6 untouched symbols               │ ║        │ │  3  AS                                   │
│ └──────────────────────────────────────┼─╫────────┘ │  4  BEGIN                                │
│                                        ▼ ▼          │  5    SELECT                             │
│ ┌─ payment-service/PaymentService.cs ─────────────┐ │  6      p.PaymentId,                     │
│ │○ SubmitPayment ═══╦════════════════════╗  (A)   │ │  7      p.Status,                        │
│ │                   ║ [appsettings.json] ║        │ │ >8      0 AS Balance                     │
│ │                   ╚▶[○ PaymentsEnabled]║ [1]    │ │  9    FROM dbo.LocalPayments p           │
│ │○ LookupPayment ───┐                    ║  (B)   │ │ 10    WHERE p.PaymentId = @PaymentId;    │
│ │  + 14 untouched   │                    ║        │ │ 11  END                                  │
│ └───────────────────┼────────────────────╫────────┘ │ ──────────────────────────────────────── │
│                     ▼                    ▼          │ Callers (2):                             │
│ ┌─ sql-payments/ ─────────────────────────────────┐ │  ← payment-service: LookupPayment :L84   │
│ │○ usp_InsertPayment ═══‖═▷ [oracle-core]   (A)   │ │  ← monthly-statement: BuildRow    :L41   │
│ │○ usp_GetPayment  [2]                      (B)   │ │                                          │
│ │  (ends here — 0 outgoing calls)                 │ │ Outgoing calls: None                     │
│ │  + 371 untouched procedures                     │ │ Static scan: Complete (0 stop-marks)     │
│ └─────────────────────────────────────────────────┘ │                                          │
├─────────────────────────────────────────────────────┴──────────────────────────────────────────┤
│ Compare: Off   [Compare working edits] [Compare commit...] [Compare second folder...]          │
└────────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. The Minimal Interaction Grammar

Six plain verbs control everything at every scale. **Hover is never required to reveal hidden information**, and moving a pointer never causes boxes to jump or rearrange. Every visible name is real, selectable text you can highlight and copy-paste normally.

| Verb | What It Does | Desktop Mouse | Keyboard | Narrow Phone (Touch) | Gamepad (Discrete Focus) | On Paper Print |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Focus** | Places the crisp focus border on one Block, Symbol Row, Wire, or Folded Strip. Direct neighbors (1 hop in and out) stay sharp; everything else fades quietly in place. If the Reader is open, it updates to show the focused item. | Hover (soft preview) or single click (lock focus). | Arrow keys (`↑ ↓` move within column or symbol rows; `← →` step across columns or jump along an outgoing wire). | Single tap. Swipe left/right snaps cleanly one full readable column at a time, with wire tabs peeking at screen edges. | D-pad (`↑ ↓ ← →`) hops strictly between discrete stops — zero analog cursor hunting. | Focused item keeps its crisp solid frame. |
| **2. Open** | On a System/Folder: unfolds children in place. On a File: cracks open its Symbol Rows and opens its source text in the Reader. On a Wire (`199`) or Folded Strip (`+ 361`): opens the full searchable list in the Reader. | Double-click block, or click its corner expand toggle (single click on a wire/symbol opens it in the Reader). | `Enter` | Tap the Open / Expand chip on the focused item (or tap a second time). | `A` button | Open containers print expanded; open Reader proofs print on Page 2. |
| **3. Follow** | Traces the focused symbol, file, or system end-to-end across all systems. Files along the path open surgically *only* to touched Symbol Rows; everything off-path fades in place. Repeating cycles: `Forward (uses)` → `Backward (callers)` → `Both` → `Off`. | Click the `→` or `←` port button on the focused item. | `F` (cycles) or `]` forward / `[` backward. | Tap `Follow` in the slim bottom action bar when an item is focused. | `X` button | Active trace prints in full-contrast black ink; off-path fades to light gray or prints folded counts. |
| **4. Hold** | Locks the focused item, active trace, or Reader code excerpt onto the sheet so you can go inspect or trace a second path alongside it (`Pin A`, `Pin B`). Also attaches a clearly separated human question/note to that exact item. | Click the Hold notch on the item (or `Shift+Click`). | `H` (or `Space`) | Tap `Hold` in the slim bottom action bar (or long-press). | `Y` button | Each Held trace keeps its own distinct black-and-white line pattern; Held Reader lines print as numbered Proof Cards (`[1]`, `[2]`). |
| **5. Step In / Out** | Changes containment altitude: **Step In** makes the focused system or folder fill the Map (moving outside callers/callees to the Left/Right Docks); **Step Out** returns to the parent while keeping the block you left centered and focused. | Click header Step-In corner, or click any parent name in the top Path Rail. | `PageDown` (In) / `PageUp` or `Backspace` (Out). | Tap Step-In on block header, or tap parent in top Path Rail. | `RB` (Step In) / `LB` (Step Out). (`LT / RT` switch focus between Map and Reader.) | Prints the chosen scope with Left/Right Dock stubs intact. |
| **6. Back / Undo** | Reverses the previous move cleanly — Focus, Open, Follow, Hold, Step, Compare, or Human Note — so nothing is ever lost or silently altered. | Back arrow at top-left (or mouse Back button). | `Esc` (clear trace / close Reader), `Alt+←` (Back), `Ctrl+Z` (Undo). | Standard back gesture or top-left Back arrow. | `B` button | Not applicable (static snapshot). |

### How the Crowded Real-World Hub Works With These Exact Six Verbs

When `OrderProc.cs` calls 130 of 373 procedures, or two files share 199 references, **no special hub mode is needed**:

1. At overview, the 199 calls form **one thick double-rail trunk** stamped `199`. It looks unmistakably heavy — never disguised as a thin wire.
2. When you **Focus** or **Follow** one specific function (say `RefundOrder`), that **single wire peels off cleanly** from the trunk into a sharp 1-to-1 line from `RefundOrder` to `usp_RefundPayment`, while the other 198 stay visibly ghosted directly behind it as `(+198)` and the other 372 procedures stay folded honestly beneath `usp_RefundPayment`.
3. To recover the whole group at any moment, **Focus** the `(+198)` trunk and press **Open**. The Reader immediately lists all 199 symbol-to-symbol calls (searchable, copy-pasteable, with line numbers and certainty tags). Moving `↑ ↓` down that list peels off each individual call live on the Map one by one, and pressing **Hold** lets you keep two or three specific calls pinned together while the remaining 196 stay dimmed.

---

## 3. Visual Language Without Our Prose

The scanned project's own file names, symbols, and author comments do almost all the talking. There are zero tutorials on screen, zero explainer paragraphs, and zero emoji. Every distinction relies on **position, frame shape, line pattern, and plain numbers** — never color alone — so every screen survives color-vision differences and black-and-white office printing. (When color is present on screen, it acts only as a quiet secondary wash behind these shapes.)

### 1. Offers vs. Uses
- **Offers (inbound):** Always on the **left edge** with hollow sockets (`○`).
- **Uses (outbound):** Always on the **right edge** with solid plugs (`●`).
- No labels saying "Exports" or "Dependencies" are ever needed.

### 2. File Kinds (Frame Geometry)
- **Source code:** Plain sharp rectangle (`┌───┐`).
- **Tests:** Diagonal-hatched left margin (`▒`) and placed in the ruled Test Strip above the main columns.
- **Configuration & manifests** (JSON, XML, YAML, `.csproj`, `.env`): Bracketed frame (`[   ]`) so runtime switches like `PaymentsEnabled` stand apart visually from executable code.
- **Database schemas & SQL:** Double top rule (`╔═══╗`).
- **Documentation** (Markdown, text docs): Dog-eared top-right corner (`┌──┐\`).
- **Binary assets** (images, fonts, blobs): Light stipple fill (`░`) with plain file size (`18 KB`) — never pretending it was parsed as code.
- **Unparsed or partly parsed code** (unknown language, syntax error, huge minified file): Jagged bottom edge (`╰~~~╯`) for unparsed; small corner slash (`◿`) for partly parsed.

### 3. Build Dependencies vs. Runtime Calls (Line Pattern)
- **Runtime call / execution / data flow:** Solid line with filled arrow (`────▶`).
- **Process or network hop** (HTTP, RPC, database connection, tunnel): Double vertical crossing tick (`──‖──▶`) centered on the wire.
- **Build, type, or compile-time dependency:** Fine dotted line with hollow arrow (`····▷`), routed quietly below the main execution band.
- **Multiple bundled references:** Thick double-rail trunk (`════▶`) with plain exact count (`199`).
- **Circular / backward dependency:** Loops right-to-left over the top return rail (`◀──┐`), visibly stacking where code is tangled.
- **Multiple Held traces side by side:** Pin A uses bold solid (`═══▶`), Pin B uses crisp single line with dot-breaks (`─·─▶`), Pin C uses double-thin line — completely distinguishable in black-and-white print, keyed to plain letter tags `[A]`, `[B]`, `[C]`.

### 4. Scanned Facts vs. Human Declarations vs. Uncertainty & Static Stops
- **Proven symbol-to-symbol scanned link:** Solid wire connecting exact Symbol Row to Symbol Row inside solid-bordered Blocks.
- **File-level scanned link only** (text scan saw the file reference, couldn't prove which function reaches it): Long-dashed wire (`─ ─ ▶`) anchored to the **outer border of the File Block**, never to an inner Symbol Row — making it visually impossible to mistake a file-level match for a symbol-level proof.
- **Ambiguous candidates** (call matches 3 symbols of the same name): Short fork (`──<`) stamped with `?3`; opening it lists all 3 candidates in the Reader.
- **Unresolved / missing target** (code names something absent from scanned files): Wire ends in a hollow diamond stub (`──◇?`) bearing the exact literal name the code asked for — never inventing a fake target box.
- **Static-analysis stop boundary** (dynamic SQL `EXEC(@sql)`, reflection, dynamic URL assembly, unparsed helper): Blunt perpendicular stop-bar (`──|?`) on that exact symbol's outgoing edge, telling you honestly where text scanning can no longer guarantee what happens next.
- **Human-declared item or bridge** (external Oracle DB, network tunnel, planned service, colleague question): Open-corner dashed border (`⌜ - - ⌝` / `⌞ - - ⌟`) and hollow double-dashed bridge (`= = =▷`). Never solid. Opening it in the Reader shows who declared it, when, and their plain-text note. When a human confirms an ambiguous scanned bridge, both halves remain visible: scanned origin plus human-confirmed link.

### 5. Hidden, Omitted, and Excluded Items
- **Folded for readable layout:** Explicit bottom shelf (`+ 361 more`) or wire badge (`+ 198`) showing exact counts.
- **Faded during focus or trace:** Stays at exact coordinates at ~20% ink contrast (never vanishes silently). On compacted printouts, a plain footer line states exact omitted totals (`44,989 other files omitted from this sheet`).
- **Deliberately excluded by privacy or ignore rules (PCI-DSS):** Excluded paths are **never opened, never read, and never named** anywhere in memory, UI, exports, or CLI output. Where exclusion rules are active, a quiet sealed mark (`[///]`) sits in the top bar; opening it states only: *"Exclusion rules active — matching paths were not read and are not named."*

### 6. Change Over Time (Version Control OR Two Unrelated Folders)
- **Unchanged context:** Stays at exact coordinates, gently dimmed to ~35% contrast so orientation never slips.
- **Added (`+`):** Crisp bold outline with `+` corner tab.
- **Edited (`~`):** Thickened left bar with `~` corner tab and compact line/wire deltas (`+14 −3`).
- **Removed (`−`):** Light dashed ghost box in its former slot with `−` corner tab and struck-through name.
- **Renamed / Moved (`→`):** Shown at its new home with `was OldName` in quiet type; when comparing two unrelated folders without shared version history, similarity-matched renames state honestly `~→ 92% text match (no history)` so a guess never poses as a recorded rename.
- **Upstream blast radius:** Pressing **Follow Backward** from the edited files lights up every *unchanged* caller that reaches an edited symbol with a quiet `«` bracket mark, clearly distinct from the edited files themselves.

---

## 4. Cold Start, Sharing, Change Review, CLI Parity & the Payment Trace

### What Appears at Second 0

- **On an empty launch (no folder chosen):** No splash art, no tutorial, no login. One clean sheet with three plain choices: **Open a folder** (plus your recent local folders), **Open an offline snapshot file**, or **Combine folders into an estate** — and one factual footer line: *"Offline. Reads files as text only. Nothing leaves this machine."*
- **On a cold, unannotated folder (20 to 45,000 files, zero setup):**
  - **Under 0.3 seconds:** Exclusion rules are applied first (never reading excluded paths), and the real top-level folder and file Blocks appear immediately at full readable text size with honest counts and file-kind frames. You can browse, search, and read files immediately.
  - **Under 1 second (small/medium repos) to ~4 seconds (45,000 files):** Streaming text parsers run on bounded memory (writing a compact local index on disk rather than holding 45,000 file texts in RAM, keeping an 8 GB VM comfortable and responsive). Once dependency columns are ready: if you haven't started browsing yet, Blocks glide once into left-to-right columns; if you already clicked into a folder, a quiet `"Columns ready [Arrange]"` button lets *you* settle the sheet so the map never moves underneath your eyes while reading.

### Four Ways the Exact Same Truth Travels

Every surface — screen, offline copy, paper, and command line — runs on **one offline scanning engine** and **one plain-text human-declaration format** (local `.map-context` files you keep alongside or outside the repo). All inputs (file names, code lines, shared tokens) are rendered strictly as plain text with bounded parsing time and path-boundary checks, so hostile or malformed files and links cannot execute code or escape the workspace.

| Format | What Travels Inside | Who Uses It & How Round-Trip Works |
| :--- | :--- | :--- |
| **1. Lightweight View Link** (~300-byte plain-text token) | **Zero source code.** Only the exact view recipe: scope path, commit/snapshot ID, expanded blocks, focused item, Held traces (`Pin A`, `Pin B`), pinned line ranges, and any short human question notes. | Two colleagues who both hold the local repo (or same offline file). Paste the token over chat/email → lands on the exact same coordinates and open proofs. |
| **2. Standalone Offline Copy** (single self-contained `.html` file, zero network) | Read-only Map + Reader + scanned graph + human declarations + **explicitly scoped source text**. Default privacy mode for non-software colleagues: **Structure + Held Proofs only** (keeps file small, prevents dumping 45,000 raw source files). Reviewer mode optionally includes full changed files. Excluded files are completely absent. | A non-software colleague or offline reviewer opens the `.html` file in any browser with zero install and zero repo access. They explore freely without breaking anything, attach a question note to any block or wire, and click **Copy View Reply** — generating a ~300-byte plain-text View Token they email back. |
| **3. Physical Printout** (browser/PDF vector print) | **Page 1:** Crisp monochrome-safe Map at ≥ 8.5pt text. Wide estates automatically tile across pages with matching edge seams (`[A] →` / `→ [A]`) for laying sheets side by side on a conference table. Minimal legend of *only* marks present on the page, plus scan provenance and exclusion seal in the footer. **Page 2+:** Numbered Proof Cards (`[1]`, `[2]`) printing verbatim Held code excerpts, human declarations with author/date, and any static Stop-Marks along the trace. | Compliance meetings, architecture reviews, conference tables, audit packets. |
| **4. Command Line (CLI)** (exact same engine, JSON or tight plain text) | Exact same symbols, certainty flags (`symbol-exact`, `file-only`, `ambiguous`, `unresolved`, `human-declared`, `static-stop`), diffs, and view exports. | **AI coding agents** run `map trace`, `map diff`, and `map list-links` in under a second to get line-numbered proof and blast radius without blindly grepping 45,000 files. **Unattended CI pipelines** run `map check-reach` to enforce boundaries (failing a build if an unauthorized call path or new circular cycle appears) and `map export` to publish offline review maps on every change. |

### Change Review (Including Diverged Folders With No Git History)

When an AI coding agent or developer edits 8 files across 3 subsystems:

1. Click **Compare** (or run `map diff HEAD` — or point at two unrelated folders with `map diff ./game-spring ./game-autumn`).
2. Unchanged Blocks stay locked in place and gently dim; the 8 edited files and their 3 parent subsystems light up with `+`, `~`, `−`, and `→` marks plus exact line and wire deltas.
3. Press **Follow Backward** on the edited set to illuminate every *unchanged* upstream caller that can reach an edited symbol (the honest blast radius, tagged `«`).
4. Click any edited file to read its exact Before/After diff in the Reader while keeping the whole map visible beside it. Click **Share → Offline Copy (Changed Files + Surrounding Structure)** to hand a reviewer one self-contained file they can inspect completely offline.

### Exact 5-Step Walkthrough: The `POST` vs. `GET` Payment Trace

1. **Open the estate and keep outside facts honest:** Open the 5 system folders (`web-checkout`, `api-gateway`, `rpc-hub`, `payment-service`, `sql-payments`) plus `shared-models` together. The Map wires them left to right automatically from scanned routes, RPC names, config keys, and SQL procedure calls. Because `oracle-core` has no source files on disk, `sql-payments`'s link to `ORACLE_LINK..POST_LEDGER` ends cleanly in a `──◇?` stub. Either from an existing local declaration file or right on screen, add a **Human-Declared Block** for `oracle-core` and a **Human-Declared Bridge** for `prod-tunnel-02` (dated and attributed). Scanned systems keep solid borders; Oracle and the tunnel stay open-corner dashed.
2. **Trace `POST /payments` and Hold it as Pin A:** Type `payments` in the top filter, focus `POST /payments` inside `api-gateway`, and press **Follow** (`F`). Every unrelated file across the 45,000-file estate fades in place while the touched files crack open *only* to their touched Symbol Rows. You see `POST /payments` flow through `SubmitPayment` → `[appsettings.json: PaymentsEnabled]` and `usp_InsertPayment` → `prod-tunnel-02 [decl.]` → `oracle-core [decl.]`. Press **Hold** (`H`) to lock this as **Pin A**. Click the `PaymentsEnabled` wire, confirm `if (!config.PaymentsEnabled) return 503;` in the Reader, and click **Hold Proof `[1]`**.
3. **Trace `GET /payments/{id}` alongside it for negative proof:** Press `↓` one row inside the exact same `api-gateway` File Block to focus `GET /payments/{id}`, and press **Follow**. Pin A stays bright while Pin B (`GET`) lights up in a distinct dot-broken line right through the exact same files: `GetPaymentRpc` → `LookupPayment` → `usp_GetPayment` — and stops dead. Visually:
   - `LookupPayment` sits one row beneath `SubmitPayment` with **no wire** to `PaymentsEnabled`.
   - Every hop along the `GET` chain shows **zero `|?` Stop-Marks** (if a middleware router or dynamic SQL string existed along the path, a `|?` bar would mark the exact line where static text proof stopped instead of giving a false guarantee).
   - `usp_GetPayment` has **no outgoing wire** to `oracle-core`. Clicking it opens its 11 lines of SQL in the Reader showing `0 AS Balance`. Click **Hold Proof `[2]`**.
   - *(On the CLI, an agent or CI check gets the exact same verdict in one command: `map check-reach "api-gateway:GET /payments/{id}" "payment-service:PaymentsEnabled"` → `NOT REACHED · 5 hops · 0 static stops`.)*
4. **Hand it to a non-software colleague (screen and paper):** Click **Print** for the conference table — Page 1 prints the monochrome 6-column trace showing `POST` and `GET` cleanly separated across the same systems; Page 2 prints Proof `[1]` (`PaymentsEnabled`), Proof `[2]` (`0 AS Balance`), and the dated human declaration on `oracle-core`. Click **Share → Standalone Offline Copy (Structure + Held Proofs)** and send `payment-trace.html` for their laptop.
5. **The colleague explores safely and replies with a counter-question:** The colleague opens `payment-trace.html` directly in their browser (offline, read-only, zero install). Curious who else gets `0 AS Balance`, they click `usp_GetPayment` and press **Follow Backward**. The map lights up a second caller: `monthly-statement-job`. They press **Hold** on `monthly-statement-job`, attach a short question note (*"Does monthly statement also read 0 balance here?"*), click **Copy View Reply**, and paste the tiny plain-text token back into chat. The developer pastes it into their local tool and lands directly on the colleague's exact highlight and question.

---

## 5. The Four Hardest Trade-Offs We Refused to Dodge

### 1. Readable Text at 45,000 Files vs. "The Map Does Not Lie"
- **The collision:** *A person can see it* demands readable text and zero hairball at 45,000 files and 199-call hubs. *The map does not lie* forbids tidying up messy code or silently dropping items.
- **The resolution:** **Fixed readable typography + Honest visual weight + Explicit folded counts.** Text never shrinks below readable size, and nothing is ever dropped silently. Messy coupling shows visibly as heavy numbered trunks (`199`), wide fan-out bars, and stacked overhead circular-dependency arcs; large folders show key/active items with honest folded shelves (`+ 361 more`) that expand surgically on trace or open completely in the Reader.
- **The honest cost we pay:** You cannot see all 45,000 file names simultaneously on a single overview screen — you navigate by altitude, trace, and search. We accept that you see one readable layer at a time in exchange for never turning the map into unreadable pixel dust or dishonest summary icons.

### 2. Static Text Honesty vs. Clean Answers for Non-Software Readers
- **The collision:** Reading files strictly as text (never compiling, running, or calling an AI model) cannot prove every dynamic call, reflection hook, or runtime SQL string. *The map does not lie* forbids guessing; *A person can see it* and *It meets you where you are* want clear, actionable answers on messy real-world codebases.
- **The resolution:** **Make the boundary of static knowledge a first-class visual shape.** Instead of smoothing links into binary arrows (or hiding gaps), we distinguish proven symbol wires, outer-rim file-only wires, `?N` ambiguous forks, `◇?` unresolved stubs, `|?` blunt static stop-bars, and open-corner dashed human declarations.
- **The honest cost we pay:** Heavily dynamic codebases will visibly carry forks and `|?` stop-bars rather than clean continuous lines, requiring a person to inspect the line in the Reader or attach a dated human confirmation. We refuse to invent certainty the source text does not justify.

### 3. Strict Local Privacy (PCI-DSS) vs. Frictionless Sharing and Full Transparency
- **The collision:** *It is yours* demands zero network, offline self-contained files, and excluded files that are never read and never even named. *The map does not lie* wants every omission declared honestly, while *A person can see it* wants a non-software colleague to explore freely on another machine.
- **The resolution:** **Separate code-free View Tokens from privacy-scoped Offline Copies, and use a Sealed Exclusion Mark (`[///]`).** Sharing between colleagues who hold the files sends zero code (~300-byte View Token). Exporting a standalone `.html` copy for someone without repo access defaults to **Structure + Explicitly Held Proofs only** (never silently dumping all 45,000 source files), while still supporting full offline navigation and a code-free View Reply token back. Exclusion rules run before reading directory entries and emit only a sealed `[///]` notice — never naming excluded paths.
- **The honest cost we pay:** In a default offline `.html` copy, clicking an *unpinned* file shows its full symbol structure and links, but the Reader states honestly that raw lines for that file were not bundled. Convenience stops cleanly where data ownership begins.

### 4. Rock-Solid Spatial Stability on Weak Hardware vs. Arbitrary Tangled Graphs Across Every Screen & Print
- **The collision:** *A person can see it* (borderline aphantasia, zero disorienting jumps), *It meets you where you are* (8 GB VM, weak graphics, 360px phone, gamepad D-pad, conference-table paper), and *As simple as possible* all fight against the free-form floating node-link canvases used for messy dependency graphs.
- **The resolution:** **One deterministic Left-to-Right Columnar Grid rendered as lightweight 2D text and vector lines (no physics loop, no GPU shaders, no optical zoom).** Because every scale sits on a fixed column-and-row grid and filtering dims items in place instead of re-laying them out, we get real selectable text, tiny RAM/CPU use on weak VMs, clean 4-way gamepad/keyboard movement, column-by-column horizontal swiping on narrow phones, seamless tiled paper printing with `[A] →` seams, and rock-solid spatial memory.
- **The honest cost we pay:** Wires skipping across four or more columns travel along neat horizontal routing lanes rather than straight diagonal shortcuts, and very deep call chains scroll horizontally (or invite stepping into a subsystem scope). We deliberately pay with tidy lane routing and horizontal travel in exchange for spatial permanence, accessible controls, weak-machine speed, and truthful paper printouts.
