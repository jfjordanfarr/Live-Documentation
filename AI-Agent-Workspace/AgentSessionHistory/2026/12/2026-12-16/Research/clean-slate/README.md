# Clean-Slate Blind Dreamers — Cold 3-Way Comparison (Zero Context Bleed)

All three model families (`Gemini 4 Neon XHigh`, `GPT-6.3 Astra XHigh`, `Claude Fable 5.2 XHigh`) received the exact same leak-free problem brief ([BRIEF.md](./BRIEF.md), zero Live Documentation view/file names) in isolated empty `/tmp/session-*` directories with zero tools, workspace rules, or Memory ([2026-12-16 Turns 4–12](../../2026-12-16.1.record.md#turn-4-2026-12-16t000319z)):

| Dreamer | Isolation Proof | Effort / Output | Core Metaphor & Surfaces |
| --- | --- | --- | --- |
| **Blind Neon** ([dream-neon.md](./dream-neon.md)) | `agy --new-project --sandbox --mode plan` | `42,881 B` (~5m) | **2 surfaces (`Map` + `Reader`):** Left-to-right deterministic columnar `Block` grid (left = offers `○`, interior = children, right = uses `●`) + side Reader pane for source/diffs/lists. |
| **Blind Astra** ([dream-astra.md](./dream-astra.md)) | `codex exec --ignore-user-config --ignore-rules --ephemeral -s read-only`, `cwd=/tmp/session-FA12Zb`, 0 tool calls (`21,900` tokens) | `44,054 B` (~7m) | **1 surface (`Atlas`):** Folding 3-column book page (left margin = referenced by, body = real containment, right margin = references). Side-by-side aligned `Hold` columns for comparison. |
| **Blind Fable** ([dream-fable.md](./dream-fable.md)) | `claude -p --tools "" --strict-mcp-config --setting-sources ""`, `cwd=/tmp/session-BtHOU0`, 0 tools (`106,800` thinking tokens) | `24,003 B` (21m30s) | **1 surface (`chart`):** 1 real-order outline + 2 margins (left = users, right = uses) + top path bar + bottom numbered trail + 2 `Hold` slots (`A`, `B`). Never draws a web; no hover previews at all. |

### Zero-Bleed Sandbox Provenance (`dream-astra.stderr.log` excerpt)

To avoid committing the 54 KB raw stderr log while preserving the zero-bleed proof discussed in [Owner Turns 7–9](../../2026-12-16.1.record.md#turn-7-2026-12-16t002625z), here is the exact Codex session header emitted on launch:

```text
workdir: /tmp/session-FA12Zb
model: gpt-6.3-astra
provider: openai
approval: on-request
sandbox: read-only
reasoning effort: xhigh
```

### Methodological Honesty (Self-Caught Prompt Bias)

- **[BRIEF.md](./BRIEF.md) lines 27–31** intentionally supplied the anonymized payment stress test (`POST`/`GET`, `PaymentsEnabled`, `0 AS Balance`, Oracle + tunnel, 199 calls / 373 procs) so all three faced the exact same hard case; none peeked at the repo.
- **[BRIEF.md](./BRIEF.md) line 58** accidentally named six verbs in parentheses (`hover/focus, click, open, hold, follow, back/undo`). **Discount verb-name convergence** — that came from the prompt, not independent discovery.
- **[BRIEF.md](./BRIEF.md) lines 38 & 40** emphasized weak 8 GB VMs, 360px phones, gamepads, borderline aphantasia, and paper print without showing a live emergent 3D graph — predictably nudging text-only LLMs toward flat 2D grids/outliners.

---

## 1. Where ALL THREE Blind Dreamers Walked Into Real Owner Rejection Traps ([Rejection Ledger](../rejection-ledger/README.md))

1. **All 3 threw away spatial/emergent graph landscapes (Rejection Patterns 2 & 8):**
   - Neon chose static 2D swimlane columns; **Astra and Fable independently converged on nearly identical 3-column text outliners** (explicitly giving up emergent webs and 3D: Fable *"I gave up the web entirely... no poster view"*, Astra *"No whole-estate graphical layout or physics simulation"*).
   - **Why reality overturned this in our repo:** On `2026-02-24` (L2511–2513), when an agent tried to retire the 3D Force Graph, the owner flatly rejected it: *"by far the most useful view that we offer. I can see the emergent (non-directory-bound) shape of the entire application... by far the fastest in the browser."* On `2026-12-12` (L988, L3053), emergent layouts and the cards-to-room tilt produced *"WHAT A JOY!!!"*, whereas flat grids/matrices triggered *"quite lame"* and *"really really un-fun... probably extremely pleasant to the LLMs!"* (`2026-12-15` L2771).
   - **Takeaway:** Do NOT flatten Live Documentation into a 3-column outliner. Instead, **steal the clean-slate algebraic/honesty mechanics and weave them into our spatial Explorer.**
2. **All 3 put verbatim raw source code inside the viewer (IDE & Disclosure Boundary):**
   - Neon puts raw code in Reader; Astra unfolds declarations into source lines; Fable nests all the way down to `line` rows.
   - **Why reality bounded this:** Our `2026-12-06` / `2026-12-15` IDE & disclosure boundary deliberately keeps raw source text out of `.fpk` and refuses to become VS Code (except authored Markdown docs / header descriptions). Still, this raises an honest question: how do we make `Balance = 0` or `PaymentsEnabled` verifiable to a non-software colleague *without* embedding raw source files?
3. **Blind Fable killed hover completely ([dream-fable.md](./dream-fable.md#L121)):** Great for gamepad purity, but conflicts with our owner's tactile mouse/desktop exploration expectations (where soft hover preview helps skimming — as long as nothing critical is *hover-only* and hover never jumps the camera).

---

## 2. Where Blind Dreamers Independently Exposed Cemented Habits & Real Gaps in Live Documentation

1. **`Hold` (2 comparison slots: `A` & `B`) as ONE universal composition primitive:**
   - All 3 made holding two things side-by-side unify (a) **two routes** (`POST` vs. `GET`), (b) **two moments** (`Before` vs. `After` commit), (c) **two unrelated folders** (`Game-A` vs. `Game-B`), and (d) **caller vs. target**.
   - Fable adds a killer everyday touch ([dream-fable.md](./dream-fable.md#L175)): reopening a previously visited folder pre-fills Slot A with *the moment you last looked*, immediately marking what an AI agent changed since — cleared by one `Back`.
   - Look at Fable's `A / B` summary counters (`●18 ·2 ?0 ┤0` vs. `●12 ·0 ?0 ┤1`) — you see in 12 characters how many hops are proven by text (`●`), how many lean on a person's word (`·`), how many are guesses (`?`), and how many hit a static stop (`┤`).
2. **Asymmetric Negative-Proof Honesty & First-Class Static Stops:**
   - **Astra's Core Invariant ([dream-astra.md](./dream-astra.md#L11)):** *"Two references arriving at the same file acquire no connection to each other merely by being there."* Plus **3-way verdict** (`Found / Absent within scope / Inconclusive`) where local absence and end-to-end inconclusiveness coexist honestly.
   - **Fable's Asymmetric Proof Rule ([dream-fable.md](./dream-fable.md#L292)):** *"a 'yes' is built only from solid links; a 'no' is claimed only after following every guess as well; the gap is drawn dashed, not rounded off."* Exit codes: `0` proven, `2` leans on word/guess, `1` none (`--strict` fails on any stop).
   - **Neon's Blunt Stop-Bar (`──|?`)** on the exact symbol where dynamic SQL / reflection / missing interface breaks static proof.
3. **Zero `Structure`/`Flow` Mode Switches & Tiny Question-First Addresses ("The Address Is the Command"):**
   - None of the 3 invented 27-field view-heavy links or separate layout modes; Fable makes the path-bar address work verbatim as `chart show '<address>'` and treats time as the outermost container (`moment › estate › system › folder › file › symbol`).
4. **Honest Crowded-Hub Peeling (`199` / `130 of 373`):**
   - Neon peels **1 focused wire** cleanly off a thick `199` double-rail trunk while keeping `(+198)` ghosted directly behind it; Astra opens `199` inline with instant filtering back to `1 of 199` + `... 198`; Fable steps one level deeper so a 130-call file becomes a 1-call line while `Back` restores the group.
5. **Pre-Export Manifest, Bounded Scope Honesty, Nameless Exclusions, & Hook-Free Git:**
   - All 3 independently demanded **nameless exclusion seals** (`[///]` / `─█` + count, never naming excluded paths); **Astra and Fable (2 of 3)** independently demanded (a) **explicit pre-export accounts** before saving an offline `.html` copy and (b) **explicit out-of-scope counts** inside scoped copies (`... 7 references outside this copy`) so recipients never mistake a restricted copy for a complete negative proof *(corrected per `@fable-security`: Blind Neon's default copy still ships the whole structure/symbols/links and limits only source lines, with no preview or out-of-copy count)*; Astra and Fable flagged stale human declarations when a newer scan stops supporting them; and Fable explicitly banned running `git` or hooks to read history ([dream-fable.md](./dream-fable.md#L189) — predicting `05-fable-security`'s live `core.fsmonitor` exploit blind).
6. **Subtle Spatial Micro-Ingredients Worth Testing:**
   - Fable's **offer-changed vs. use-changed mark side** ([dream-fable.md](./dream-fable.md#L226)): mark *before* the name = its offer changed (check callers); mark *after* the name = its uses changed.
   - Two-way non-software colleague round-trip (`Copy View Reply` / signed note attached to an address line) and **first-class monochrome Print** with exact page/row return locators (`06.C`).
