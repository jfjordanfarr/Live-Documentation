# Every session read in order, both voices

_December 26, 2026. The owner asked for every session record from the first to the last, in order, before any Memory file, summary or code ([the request](../../2026-12-26.1.md)). Earlier whole readings took the owner's messages alone. This one took the agents' side too. The result was given in the chat; this page says how it was read and where the notes are._

## What was read

| Sessions | How |
| --- | --- |
| October 16, 2025 to April 1, 2026 (Copilot) | Whole files with the harness's padding folded: tool lines, empty fences, the middle of pasted logs. Every message kept |
| September 26 to 30, 2026 (Claude Code) | Raw |
| October 1 to December 19, 2026 (records) | The owner's messages and the replies that closed a turn whole. Status lines cut to 220 characters, the root's work notes to 520, long replies in the middle of a turn to about 480 |
| December 22 to 24 (written by the hook) | Raw, with their records |

Not read: the harness exports that stand beside a record, except where a record names a gap; `Research/` and `Probes/`, apart from [the fault lines of November 29](../../../../11/2026-11-29/Research/fault-lines/README.md) and a few pages the sessions turn on; private reasoning, which no tool here touches.

After the reading, and only then: the four main Memory files, the vision, the philosophy, and the product itself, by mouse, on the builds of December 24 and 25. No product code was read.

## What is here

- [notes.md](notes.md): running notes, day by day, with quotations and turn or line numbers. Long; search it.
- [condense-copilot-export.py](condense-copilot-export.py), [condense-ledger.py](condense-ledger.py), [condense-record.py](condense-record.py), [resplit.py](resplit.py): what made the shorter copies. The ledger says what was folded. Each block of a copy carries its line in the original.

## What was tried in the product

| Tried | What happened |
| --- | --- |
| The estate, by mouse | The World Map now follows the rules of the owner's map at work. [Entering a building loses the question; entering by a door keeps it](../../Screenshots/into-gateway-by-the-building-and-by-its-door.jpg) |
| `portal.js` to `CENTRAL.ACCOUNT.sql` | [Found](../../Screenshots/portal-to-oracle-path.jpg), 12 files, 11 steps. The board cannot show it |
| The first example of [December 16, 2025](../../../../../2025/12/2025-12-16/2025-12-16.1.md#L1201), a script back to `Web.config` | Found in 3 steps |
| The third, a field into a stored procedure's parameter | "No path found". Both names are in the scan |
| A page with a stylesheet, a script and a picture that are not there | [Not said on the map](../../Screenshots/a-page-with-three-missing-files.jpg), nor by `inspect --stops`. The exported Markdown lists them |
| A link to the board in the dark | Opens light |
| The same five files in 2D and in 3D | [Outlined by folder in one, by group in the other](../../Screenshots/the-same-files-in-2d-and-3d.jpg) |

Lines of product without tests, counted by `git diff --numstat` from an empty tree over `packages` and `scripts` (`.ts`, `.mjs`, `.css`, `.html`): 48,363 on September 28; 65,353 on October 31; 77,245 on November 15; 127,339 on November 30; 164,487 on December 10; 217,617 on December 25. The Explorer alone went from 23,912 to 122,242.

Commits since October 1 that touch each view: 2D 307, 3D 188, World Map 81.
