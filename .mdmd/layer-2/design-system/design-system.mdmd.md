# The Explorer's Design System

_Current, authored. As of 2026-12-07. This is the index and standing contract of the Explorer's design system: why it exists, who it is for, what belongs in it, and how its rules are maintained._

## Metadata

- Layer: 2
- Audience: builders working on the Explorer; the root agent judging a picture or a journey; the owner; readers of playtest findings; contributors

## Why this folder exists

The owner asked on 2026-11-18 ([Turns 14–16](../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-14)) for a single design bible held to professional UI/UX standards so that every visual and interaction rule has a stated reason — and any rule without a defensible reason is exposed for change.

The folder does two jobs:
1. Tells builders what standing rules hold across the Explorer so new work matches existing work without archaeology.
2. Requires every rule to state its reason, surfacing rules that can no longer be defended.

## The parts

| Document | Holds |
| --- | --- |
| [Visual Foundations](visual-foundations.mdmd.md) | Palettes (seven), colour tokens and contrast/separation proofs, typography, shape, spacing and sizing, layering, icons, motion, and the maps' data encodings. |
| [Interaction and Accessibility](interaction-and-accessibility.mdmd.md) | Pointer/keyboard/touch grammar, control states, keyboard/focus, assistive technology, WCAG 2.2 AA criterion-by-criterion audit, target sizes, responsiveness, portability, screen copy, and trust/security-guarantee UI rules. |

Not written yet:
- **Per-component specs** (file card, directory handle, item menu, pin tray, toolbars, search, reader, legends, history scrubber): the two foundation documents above hold the rules those components apply.
- **Full assistive-technology pass** (screen reader and automated axe-core checks over main journeys): entries requiring that pass say "not tested" until run.

## How a rule is written

Each rule states six things: its designer's term (defined on first use), the plain-English rule, **why**, **where** the product holds it, what **checks** it (or "nothing"), and its **status** (*holds*, *broken* with places, or *proposed*).

A reason is one of three kinds and cites its source:
- **Owner:** verbatim stated intent with its record or Memory link.
- **Principle:** a named perception/interaction principle or published standard criterion (such as WCAG 2.2).
- **Measured:** a measurement taken on this product with where it was taken.

## What belongs here, and what does not

**Belongs:** standing rules that hold across views, token tables read from code, and clearly marked *proposed* rules.

**Does not belong:**
- per-view behavior and layout architecture: [Explorer Shell](../../layer-3/explorer-shell.mdmd.md), [2D Local Map](../../layer-3/explorer-2d-local-map.mdmd.md), [3D Local Map](../../layer-3/explorer-3d-local-map.mdmd.md), [World Map](../../layer-3/world-map.mdmd.md), and [Change over Time](../../layer-3/change-over-time.mdmd.md);
- decision history and superseded trials: [Architectural Decisions](../../layer-3/architectural-decisions.mdmd.md) and [narrative.md](../../../AI-Agent-Workspace/Memory/narrative.md);
- open design forks with the owner: [direction.md](../../../AI-Agent-Workspace/Memory/direction.md#open-with-the-owner);
- unchosen ideas: [ideas.md](../../../AI-Agent-Workspace/Memory/ideas.md);
- dated defect backlogs: kept with each day's evidence (starting with [the 2026-11-18 design-system findings](../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/Probes/design-system/README.md)).

## Keeping it true

A rule changes here in the same commit as the product change that moves it. Colour is enforced automatically across all seven palettes by `palette.test.ts` (zero colour literals outside `palette.ts`, contrast and OKLab/CVD separation floors); the remaining CSS token tables (radii, typography, spacing, layers, durations, icons) were counted from code on 2026-11-18 and will drift until matching automated checks are added.
