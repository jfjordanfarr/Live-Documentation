# Shared design-churn prompt: gradual `Structure`-to-`Flow` (2026-12-18)

- **Date:** 2026-12-18
- **Base commit:** `7add76ffb` (`day/2026-12-18`)
- **Trigger:** [2026-12-18.1.record.md](../../2026-12-18.1.record.md) ([Turn 9](../../2026-12-18.1.record.md#turn-9-2026-12-18t150029z) & [Turn 10](../../2026-12-18.1.record.md#turn-10-2026-12-18t154843z))
- **Audience:** Sent verbatim to four independent read-only designers ([fable-5-2.md](fable-5-2.md), [opus-5-5.md](opus-5-5.md), [astra-6-3.md](astra-6-3.md), [neon-4.md](neon-4.md)). See [README.md](README.md).
- **Archived from:** `/tmp/ld-turn10/churn-prompt.md` (`14,541 B`, `79` newlines, trailing newline present; `0` Markdown links, max inner backtick run `1`; preserved unfenced and byte-for-byte verbatim below `---`).

---

# Multi-Model Design Churn: Gradual `Structure`-to-`Flow` & Seamless 3D↔2D Membrane Continuity

You are a strictly read-only architectural and UX designer advising **Live Documentation** (`/workspaces/Live-Documentation`). You are one of four independent thinkers (Claude Fable 5.2, Claude Opus 5.5, GPT-6.3 Astra, and Gemini 4 Neon) tackling the same question independently; the Root Agent will synthesize all four replies, archive each verbatim, and bring the strongest distinct options (not a narrow A/B) to the project owner.

Do **not** edit any files, do **not** run mutating commands, and do **not** build toy standalone prototypes. You may inspect the live repository (`docs/design-philosophy.md`, `docs/vision.md`, `docs/architecture/explorer-2d-local-map.md`, `docs/architecture/explorer-3d-local-map.md`, `docs/architecture/world-map.md`, and the client code under `packages/explorer/src/client/views/`) to ground your proposal in real mechanisms and real constraints. Cite exact file paths and line numbers only when you actually read them.

Keep your answer crisp, opinionated, concrete, and non-hand-wavy (target ~1,800–2,800 words). Avoid invented sprint jargon or flattering adjectives. Refer to models/software with neutral `it`.

---

## 1. The Owner's Verbatim Request (2026-12-18, Turn 10 & Turn 9)

### World Map pinning/dimming model that just clicked (Turn 9 & Turn 10 `[OWNER]`)
From Turn 9 (describing a real day-job "world map ripoff" that colleagues used to understand and reach consensus on a complex hybrid cloud/on-prem workflow):
> "The default state of a world map is to show _no connector lines at all_. Hovering over a system previews its connections undimmed, and dims all preexisting systems/connections unrelated to the single hop interactors of the system being hovered over. Clicking that system does the simplified equivalent of "pinning" -- it leaves those connector wires rendered undimmed until the system is unpinned (by a second click on that system while its informational panel is open ...; unpinning stops rendering the connector wires that arrived from that pinning click) or hovering over another system whose 1-hop interactions/connections are unrelated to the pinned system (which simply causes the pinned system and its connections to dim). The user has a quick "Show all" button for connections, but most users won't be instantly acclimated to the map. Once the first system of the map has been pinned and its one-hop interactors and the wires to them have been shown, _everything unrelated to the cumulative set of pinned systems or rectangle floor groups_ (which are first-class citizens with panel text and hyperlinks, and cause all of their contained systems to be pinned when the rectangle floor groups gets pinned -- unpinning works the same way as with a standard system -- another click while that thing's panel is open causes the unpin) **dims.** Why? Because it encourages the user to _explore_ from hop to hop and actually _build up_ their intuition of how things connect to one another. Making this _exploratory/discovery-based by default_ has had the absolute biggest impact on the time it takes a colleague to understand and the probability that a colleague will bounce off the map without finding it useful."

From Turn 10 (resolving cumulative pinned dimming):
> "AH! Okay this is such a good question. We _did_ figure this out, and it just plopped out emergently from our pinning/dimming rules basically on its own. If the user has a panel open (something is in focus and its pin state is active), everything unrelated to its one-hop connections dims, right? But what happens when the user has no panel open (i.e. clicked on a nowhere-space on the map or closed the panel)?
>
> ... it renders correctly. All the salient pinned items and their connections are undimmed. Just pops right out of the rules on its own. Super super super intuitive and elegant and easy."

That yields a clean **4-state focus/pin/dimming machine** (`hover > activePin > cumulative pins (panel closed) > rest`):
- **A. Rest** (`hover = null, activePin = null, pins = []`): no connector lines drawn (unless `Show all` is On); everything undimmed.
- **B. Hovering** (`hover !== null`, even when pins exist or a panel is open): `hover` + its 1-hop interactors & wires are undimmed; everything else (including unrelated pinned items/wires) dims; open panel stays undisturbed (or hover peek appears if no panel is open).
- **C. Panel open** (`activePin !== null, hover = null`): `activePin` + its 1-hop interactors & wires are full-bright; earlier pins in the trail stay softly dimmed (`.dim-trail`); everything else dims.
- **D. Panel closed with pins** (`activePin = null, pins.length > 0, hover = null` — after clicking empty canvas or closing the panel `×`): **all** cumulative `pins` and their 1-hop connections stay rendered **undimmed**; everything unrelated to that cumulative set dims.

### The core design question (Turn 10 `[OWNER]`)
> "Do you see how this simple interaction set might potentially be applied in places like the 2D local map to simplify the user experience without removing any cap on user understanding? (i.e. dissolving the difference between 'Structure' and 'Flow' -- starting from 'Structure' and letting 'Flow' emerge automatically as a result of pinning interactions built up one at a time, with the option to "see everything" quickly available (but likely requiring of a loading spinner for the big layout recalculations when every active node decides to show its full connection set -- and even then, unconnected symbols will likely still be hidden by default)). I don't think I've seen a tremendous amount of that kind of Structure-to-Flow-gradually UX-related thinking for the 3D local map either. But I bet if the agents all churn on it, they might be able to envision some system which ultimately makes it seamless to transition between the 3D local map and the 2D local map (/"Isolate board") with "membrane" continuity. It might require throwing out organizing purely by connections (or making that some other method of visualization), but ostensibly there may be some way to accomplish something harmonious and intuitive which works the entire way down our software."

### Aesthetic / spatial compass (Turn 10 `[OWNER]`)
> "My hope is that our engine is capable of laying things out in such a way that a human user can leverage what their eyes are already good at distinguishing details in -- natural-like spaces with natural-like forms. (Not necessarily "nature-like", just "natural-like"). I will readily admit that peering _inside_ software (especially the 3D local map) has a quality of looking into an alien world, and I totally admit that I suspect a bit of alien-ness is going to be required for what bizarre little creatures softwares are, but I continue to hope that we make software more legible and intuitive to human users."

---

## 2. Grounded Facts & Historical Constraints (Already Measured in This Repo)

1. **Six design values** (`AGENTS.md` / `docs/design-philosophy.md`): *A person can see it* (almost no words of our own on screen; non-software colleague can follow); *The map does not lie* (nothing drawn that code doesn't make; ugly code draws ugly; hidden/unread things are stated honestly; no self-grading); *It is yours* (local-first, reversible); *It meets you where you are* (weak machines + CLI parity); *As simple as possible, and no simpler* (one source of facts, one engine, one implementation per problem); *Do it the right way*.
2. **World Map already collapsed `Structure` / `Flow`** into a single `Show connections` switch (`22223d050`, 2026-12-15), because toggling `Structure`/`Flow` on the World Map moved zero pieces.
3. **Why 2D and 3D `Structure` / `Flow` haven't collapsed yet — the real geometry tension:**
   - In this repository itself (`~2,101` files, `~9,394` references), **`34/61` multi-file folders split across coupling communities** (`2026-12-12#L2878`). Folder containment and call-graph coupling genuinely disagree.
   - A Dec 16 `folder-gravity` blend probe left `Structure` and `Flow` **`19–26%` of picture width apart** (`2026-12-16/Probes/folder-gravity/README.md#L37`) — pure spatial blending didn't magically erase the gap.
   - **2D Local Map today:** `Structure` organizes files strictly inside nested folder membranes (boxes). `Flow` enforces left-to-right `Offers → Uses` layering (Sugiyama/columnar) and reshuffles when opening a wired folder (which previously caused spatial-memory shock on `2026-11-22#L1283` when cards jumped). Meanwhile, opening a door from the World Map (`enterDoor`) currently lands in 2D `Flow` pinned to the declaring symbol. Also, there is an **Isolate / held-pins** concept (keeping only pinned files + neighbors/branches on the board) and `Show connections` as an orthogonal switch.
   - **3D Local Map today:** `Structure` places files inside the declared nested directory tree (`Veiled Leaves` translucent nested membranes — `"Clear glass"`/veiled containment, NOT opaque marble). `Flow` clusters by weighted electron-density coupling communities. Opening a whole building from the World Map lands in 3D (when WebGL is available) or 2D (fallback).
   - **Three blind Clean-Slate Dreamers** (`2026-12-16/Research/clean-slate/README.md#L55`, given zero repo context) invented **zero** `Structure`/`Flow` switches.
4. **Scale & performance reality:** Must stay fast and legible from tiny 10-file folders up to `2,100+` file repositories and `10,000+` file estates on modest/weak laptops (no 5-second main-thread freeze).
5. **Pre-release product:** Backwards compatibility is explicitly **not** a goal — we can retire a flawed mode or split if a cleaner unified architecture wins.
6. **Current visual vocabulary constraints:** Almost no words of our own on screen; fade the irrelevant rather than boosting the relevant; role colors (`offers` vs `uses`) come from the active palette (never hardcode a hue name as meaning); unconnected symbols hidden by default on cards; CLI parity (anything shown or pinned is addressable as a state/query).

---

## 3. What to Answer (Be Concrete, Not Vague)

1. **Direct diagnosis:** Is dissolving `Structure` vs. `Flow` in 2D and 3D *actually* right, or does the `34/61` folder-vs-coupling split reveal a genuine orthogonal truth that vanishes if you delete `Flow`? State your verdict plainly and prove it with a concrete failure scenario.
2. **Your unified architecture (one primary design, plus 1–2 genuinely different alternatives you considered and why you didn't pick them):**
   - **State machine across all three scales (World → 3D Local → 2D Local):** Show exactly how the 4-state rule (`hover > activePin > cumulative pins (panel closed) > rest`) behaves on:
     - a single file card/sphere,
     - a **symbol** inside a file (the extra granularity 2D/3D have that World Map lacks!),
     - a **folder / membrane** (closed vs. open — analog of the World Map rectangle floor group),
     - a **path** (`A → ... → B`) and **`Isolate`** / branch mode,
     - a **door/window boundary** arriving from the World Map (where the old code landed in 2D `Flow`).
   - **Layout strategy — where do things *stand* when you start in Structure and build up Flow via pinning?**
     - Do pinned cards/spheres stay pinned to their folder coordinates while wires span between them, or do they smoothly pull/detach into a reading lane / `Offers → Uses` order?
     - How do you handle the **`34/61` split** (e.g., file `A` in `packages/engine/src/a/` calls file `B` in `packages/explorer/src/client/b/` three folders deep)?
     - How do you handle **closed folders** (what happens when you hover or pin `A` whose 1-hop neighbor `B` sits inside a currently closed/veiled folder `packages/explorer/src/`? Do you pop the folder open, wire to a boundary stub/glow on the closed folder membrane, pull a ghost/proxy card out, or something else)?
   - **What happens to `"Show all"` / `"See everything"`?**
     - Exact distinction between `Show all connections` (in place, over current Structure positions) vs. `Show all opened / full coupling layout` (re-arranging positions).
     - Where the loading spinner / progressive async compute sits (and how you avoid hanging the UI on `2,100` files / `9,394` wires — e.g. Web Worker, time-sliced ELK/Sugiyama, bundle-first, or keeping dense full-graph bundling without reshuffling).
   - **What happens to pure connection-organized clustering (current 3D `Flow` electron-density communities and 2D `Flow` left-to-right columns)?**
     - Retire it completely, demote it to an explicit secondary *"Re-arrange by coupling"* / *"Community"* / *"Flow lane"* lens/command (keeping `Structure` + pinning as the universal default), or turn it into an **Isolate board** property (once you isolate a pinned subset, the isolate board automatically flows left-to-right while the full repo map stays spatially stable in Structure)? Give a sharp recommendation!
3. **Seamless 3D Local ↔ 2D Local (`"Isolate board"`) `"membrane"` continuity:**
   - What is the *exact* visual and geometric invariant preserved when crossing from 3D into 2D and back? (Think: `"natural-like spaces with natural-like forms"`, camera/projection continuity, nested membrane identity, `Veiled Leaves` 3D envelope flattening into a 2D folder box, pin/symbol preservation, and what happens to *unrelated* dimmed items during the transition.)
   - Distinguish the two crossing intents:
     1. *Zooming/entering a folder membrane* from 3D into 2D (scale/depth crossing), vs.
     2. *Switching a pinned working set* from 3D (where files live inside scattered folders) into a 2D reading/Isolate board (where you read exact symbol-to-symbol wiring left-to-right).
   - Can those two be **one** smooth mechanism, or are they honestly two?
4. **Failure modes & stress tests against your own design:**
   - Name the **3 nastiest ways** your own proposal can break (e.g., visual spaghetti when 8 cross-folder files are pinned in Structure; hub/utility explosion when hovering `palette.ts` or `types.ts` with 180 callers; 3D↔2D disorientation on a 4-level deep cross-package pin set; weak-laptop frame budget; keyboard-only / screen-reader navigation; misleading non-software users about folder = runtime boundary).
   - Propose the **smallest honest in-Explorer experiment** (on real scans of this repo and `samples/estate`, not a standalone toy) that would falsify or validate your core hypothesis.
