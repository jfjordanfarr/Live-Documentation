# AI-Agent-Workspace

The record of building this repository with AI coding agents, and the memory those agents share.

- `Memory/` is **current**: what the owner has said about how to work here and where the project is going, kept as plain markdown so that an agent of any vendor reads the same facts. [owner.md](Memory/owner.md), [direction.md](Memory/direction.md), [ideas.md](Memory/ideas.md), and [narrative.md](Memory/narrative.md), the story of the workspace from its first prompt, kept current as history. Read them after [AGENTS.md](../AGENTS.md).
- `Roles/` holds thin, vendor-neutral plain-markdown role contracts (`<= 4,000 B` each: `root`, `historian`, `explorer-builder`, `systems-builder`, `designer`, `blind-verifier`) defining scope, what to load, what to exclude, and enduring traps so [AGENTS.md](../AGENTS.md) stays limited to shared rules; see [its README](Roles/README.md).
- `AgentSessionHistory/` is the development system of record, one directory per dev day: source captures, reconstructed transcripts and records of each session, with summaries at month level that point back to their evidence and verified commits. Each day's directory also holds what that day made: `Probes/`, dated records of design probes (the brief, each builder's findings and a few screenshots; a probe page is disposable and not committed, unless it is one the owner is asked to open on a machine of their own, which is committed beside its record, and the layout lab's page captures are rebuilt on demand and not committed); `Research/`, surveys of formats and prior art gathered for a design step, with a source for every claim, recording what existed on its date and deciding nothing; and `Screenshots/`, pictures of the built Explorer taken by the agent after changing it, each named in its folder's README and listed in the month's inventory. [Its README](AgentSessionHistory/README.md) defines the layout ([where things are](AgentSessionHistory/README.md#where-things-are)), the shared convention across harnesses and the session handoff routine. Until 2026-11-18 the history was `ChatHistory/`, beside `Probes/`, `Research/` and `Screenshots/`; [old-paths.md](AgentSessionHistory/old-paths.md) maps the old paths to the new.
- `Gallery/` holds one representative picture per subject, view and state, copied with its origin named, and side-by-side sheets that `sheets.sh` rebuilds, so that a comparison across views starts from one folder; [its README](Gallery/README.md) is the comparison set.
- `Notes/` holds planning documents, censuses of user intent and use cases, and design notes from the Copilot era. Their quotations are not all verbatim; the intent census carries a dated list of corrections.
- `scripts/` holds helper scripts from the same period, and `claude-code-transcript.mjs`, which writes a Claude Code session's transcript after each reply. Since 2026-11-16 it also holds `visible-messages.mjs`, which lists what a Claude Code root session showed as messages, the owner's and the root's alone; [the recording convention](AgentSessionHistory/README.md#recording-as-work-proceeds) says when to run it.
- `tmp/` is scratch space, not tracked.

Everything from the Copilot era is **historical**. It describes nothing about the current state of the code, and links inside it may point at documents that no longer exist; that is expected, and they are not maintained. Current status and intent live in [the vision](../docs/vision.md), with priorities and decisions in [direction.md](Memory/direction.md). [AGENTS.md](../AGENTS.md) is the working guide. The archive preserves provenance after an investigation or summary is complete; when intent signals conflict, the newer one wins.

Raw transcripts and records are excluded from the Explorer bundle by `bundleExclude` in `.live-documentation.config.json`; linked summaries and the days' probe, research and screenshot documents are included. The archive's captures, records, summaries and READMEs, `Notes/` and `scripts/` are excluded from the default SlopCop audits, while each day's `Probes/`, `Research/` and `Screenshots/` are audited; check newly authored archive indexes and summaries explicitly. `Memory/` and this file are audited.

## Which pictures are kept

Pictures and video are 85% of what this repository stores, and the record's every word is under 20 MiB ([measured 2026-12-03](AgentSessionHistory/2026/12/2026-12-02/Probes/repository-size/README.md)). So words and numbers are kept without stint, and a picture has to earn its place. The owner, of a day's budget: "I'm all for it" (2026-12-03, [Turn 6 of the December 2 record](AgentSessionHistory/2026/12/2026-12-02/2026-12-02.1.record.md#turn-6)); of the rest, asking whether the clone without the pictures is for cloning in general: "If so, I'm onboard and that makes plenty of good sense" (2026-12-03, [Turn 2 of the December 3 record](AgentSessionHistory/2026/12/2026-12-03/2026-12-03.1.record.md#turn-2)).

- **Nothing already committed is touched,** and history is never rewritten to make room: a squash cannot reach pictures, which git stores once however many commits name them.
- **A picture is committed when** the owner sent it, when a reply shows it to the owner for their judgment, or when a decision rests on it and it could not be drawn again. Anything else, root's own looking and a builder's earlier rounds among them, is named in its folder's README by the commit and the command that draw it again, with its numbers committed.
- **JPEG at quality 90** unless a decision rests on exact pixels, which keeps a PNG. Video only where the judgment is of motion, and short. A browser trace or report archive is never committed: the failing case's name and its error lines are text.
- **About 20 MiB a day is the ceiling,** not the plan; a day that goes over says why at its close.
- **Not Git LFS,** which would leave a plain clone holding pointers and resting on a service's quota.

**A clone without the pictures** carries every commit and all the code and words in 49 MiB, where the whole is 1.4 GiB:

```bash
git clone --filter=blob:none --no-checkout <this repository's URL> Live-Documentation
cd Live-Documentation
git sparse-checkout set --no-cone '/*' '!/AI-Agent-Workspace/**/*.png' '!/AI-Agent-Workspace/**/*.jpg' '!/AI-Agent-Workspace/**/*.jpeg' '!/AI-Agent-Workspace/**/*.webp' '!/AI-Agent-Workspace/**/*.webm' '!/AI-Agent-Workspace/**/*.gif' '!/AI-Agent-Workspace/**/*.zip'
git checkout main
```

A picture left out is fetched when its path is added back to the sparse checkout.

**Where it is used.** For a fresh copy made on another machine: a person who wants the code and the words, the owner's machine at work, an agent in the cloud. Not for this working copy, where pictures are looked at and committed. And not for a branch or a worktree, neither of which is a clone: both share this copy's one store and download nothing. A worktree does lay the files out again, 1.9 GiB each of which 1.5 GiB is this archive (measured 2026-12-03), so a worktree whose branch is merged is removed.

**Not yet for CI.** In a checkout without the pictures the gate's markdown link audit reports every link to a picture as broken, 3,411 links in 202 documents on 2026-12-03 (`check-markdown-links.ts --workspace <the clone>`); the asset audit passes, and the rest of the gate has not been run there. Until the audit accepts a file that git tracks and the checkout left out by choice, CI and the Pages build go on fetching everything.

## Local product outputs

This repository's [.live-documentation.config.json](../.live-documentation.config.json) uses the product's shipped defaults (`.live-documentation/`), keeping authored documentation under `docs/` and the World Map board at `board.md`. Product code reads configuration rather than assuming any workspace-specific layout.

Derived outputs under `/.live-documentation/` — the compact binary scan (`scan.fpk`), per-file extraction cache (`cache/`), and history store (`history/`, which also ignores itself in any repository) — are gitignored and never committed. The static Explorer is built under `dist/explorer/`. These outputs are distinct from the preserved source captures and authored evidence above.
