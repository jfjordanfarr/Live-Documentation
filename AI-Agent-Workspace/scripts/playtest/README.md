# Blind playtests

Current, written 2026-11-18. The instrument for the owner's blind UX tests of the Explorer.

## Why it exists

On 2026-11-18 the owner asked for ever smaller Claude models to try the Explorer blind, "forced to use only keyboard/mouse inputs and screenshots (no access to DOM or page HTML/JS/CSS)", because what gets them stuck "are almost certainly going to reveal deeper underlying design decisions we need to resolve". Their aim of long standing is software that is almost self-evident: the weaker the model that can still do a visitor's task, the nearer the Explorer is to it. The ladder runs downward on the same tasks: Opus at medium effort, Opus at low, Sonnet, Haiku.

It is for the root agent and its builders, who run testers and judge their records; it is not part of the product, and nothing here is shipped or tested by the gate.

## What a tester has

A tester is a headless agent session (`agy` or `claude`) whose window is driven by one MCP server, `browser-window.mjs`, driving one Chromium page (`1280×800` by default, or `--viewport 1440x900` for laptop closing-link audits, launching on the host GPU via `d3d12` when available). Classic blind visitor runs expose strictly seven tools:

| Tool | What it does |
| --- | --- |
| `look` | The picture of the page, with the address and the tab's title, as a browser window shows them, and where the pointer is. |
| `point` | Move the pointer and leave it there: hovering, which is how the Explorer explains itself. |
| `click`, `drag`, `scroll` | The mouse, at x, y in the picture's pixels, with a button and held keys where wanted. |
| `type`, `press` | The keyboard: text into whatever has focus, or a key or combination. |

With `--motion-tools` (enabled automatically for `--persona rough-edge-hunter`), an eighth eyes-only tool is exposed:

| Tool | What it does |
| --- | --- |
| `zoom_strip` | Dispatches a wheel zoom (`action: "wheel"`, `x, y, dy, notches`) or control click (`action: "click"`, `x, y`) while recording a live CDP screencast, and returns a single labelled **2×2 before / mid-1 / mid-2 / settled** contact-sheet PNG (plus a plain-English freeze note if a main-thread stall exceeded 200 ms). Still zero DOM/HTML/CSS access. |

Additional visual-audit flags on `browser-window.mjs` and `playtest.mjs`:

- `--viewport WxH` (e.g. `1440x900`) — sets the browser viewport.
- `--disable-search` — hides `#search-bar` via harness CSS and blocks `Ctrl+P` / `/` shortcuts so visual-discoverability runs cannot bypass visual inspection via search.
- `--cursor` — draws a visible pointer arrow and click pulse onto screenshots so both the tester and human reviewers see exact click/hover targets.
- `--persona visitor|rough-edge-hunter` — selects the blind visitor prompt (default) or the eyes-only rough-edge-hunter QA persona armed with `zoom_strip` and the real rough-edge checklist.

The harness, not an instruction, keeps the tester blind. The tester is started from an empty folder outside the repository with no built-in tools (`--tools ""`), this server as its only MCP server (`--strict-mcp-config`), no setting sources, no skills or slash commands, no saved session, its own system prompt in place of Claude Code's, and an environment that carries none of the calling session's variables. Its permission mode (`dontAsk`) refuses every tool not named in `--allowedTools`, which names the seven. The page's requests that leave the site's origin are blocked, a new tab is followed, dialogs are dismissed and reported, downloads are refused. The server never reads the DOM or the accessibility tree for the tester and offers no way to open an address. The 2026-11-18 probes are the evidence: `AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/Probes/blind-playtests/`.

The tester's prompt is the visitor's message and the link; the page is already open on it. Its system prompt says only that it is at a browser window, that its reply is all the person will read, and that what it copies to the clipboard reaches them with its reply. That last is how a tester sends a link it cannot see: a person who presses a copy button pastes the link into their reply, so the harness reads the clipboard after every action and the judge reads `clipboard.jsonl`. The address of the page is also in every `look`, as the address bar is.

## Variants

`--variant look-only` (the default): actions answer "Done." and only `look` returns a picture. `--variant after-each`: every action returns the picture of the page once it has come to rest. Each tool's description says which, since in the first after-each run, whose descriptions did not, the tester looked again after every picture it had already been given. In both, the record has a picture after every action. A page has come to rest when two pictures 200 ms apart are the same, or after 4 s (1.5 s for `look`); the tester is told when it was still moving.

## Running one tester

The site is the main checkout's built Explorer (`dist/explorer/`; build nothing for a playtest), served read-only on a dynamically allocated free port on `127.0.0.1` (placeholder `http://127.0.0.1:8792/` URLs in `tasks.json` are rewritten automatically to that port). Run `playtest.mjs` inside `scripts/browser-lane.mjs` (when `LIVE_DOCUMENTATION_BROWSER_LANE` is set, `playtest.mjs` skips raw `flock` to avoid conflicting with the lane).

```bash
# Default runner (`agy` when `/home/node/.gemini/bin/agy` is installed, else `claude`):
node scripts/browser-lane.mjs --label playtest -- node AI-Agent-Workspace/scripts/playtest/playtest.mjs \
  --task closing-link-zoom-rough-edges --runner agy --model gemini-4-neon --effort low \
  --out AI-Agent-Workspace/AgentSessionHistory/<year>/<month>/<day>/Probes/blind-playtests/<run>

# Visual pin-discoverability test with search disabled:
node scripts/browser-lane.mjs --label playtest-pins -- node AI-Agent-Workspace/scripts/playtest/playtest.mjs \
  --task closing-link-pin-discoverability --runner agy --model gemini-4-neon --effort low

# Legacy Claude Code runner:
node scripts/browser-lane.mjs --label playtest -- node AI-Agent-Workspace/scripts/playtest/playtest.mjs \
  --task estate-uses --runner claude --model claude-sonnet-5-5 --effort medium --variant look-only
```

`--task` names an entry of [tasks.json](tasks.json); `--start <url> --words <message>` gives one instead. `--max-actions` (default 60) ends the tester's time with the window: past it, every action answers that time is over. `--runner agy` defaults to `--model gemini-4-neon --effort low --print-timeout 260` (`gemini-4-neon` rejects `--effort none`); `--runner claude` locates Claude Code via [claude-program.mjs](claude-program.mjs) or `--claude <program>`. `run.json` notes when the built site was last written, at the run's start and end, and `siteChanged` says whether a rebuild came under the run. Without `--out` the run goes to `AI-Agent-Workspace/tmp/playtests/`.

## Starting with a viewer's setting chosen

`--setting <group>.<name>=<value>` (repeatable; in a ladder plan, `"settings": ["<group>.<name>=<value>"]`) starts the run as a viewer who has already made that choice in Tuning, for trying a default on strangers: `--setting localMap.framing=follows` is Tuning → 2D Layout → Framing → Follows Pins. Before the page's own code first runs, the window writes the choice where the page keeps a viewer's choices, its saved interface state in the browser (`live-docs-explorer:ui:v2`, as `{ "version": 2, "tuning": { "<group>": { "<name>": "<value>" } } }`), once a tab, so that a later load keeps what the page has saved since. `run.json` names the settings, and the setup checks, before the tester begins, that Tuning's own control for each (`#tuning-<name>`, the name in kebab case: `cutCounted` is `#tuning-cut-counted`) shows the value; `setup.json` holds what was wanted and what was shown, and a setting the page did not take fails the setup, which ends the run as below. The values are those of the control's options in `packages/explorer/src/shared/template.html`. Added on 2026-11-21 for the Framing trial in that day's probe.

## A page that is not the Explorer, and a folder handed to it

Added on 2026-11-21 for the trial page of the choice before a scan (`Probes/leave-out/choice/choice.html` of that day).

- **The page.** `--page <file>[?query]`, or a task's `page` (a path from the repository's root) with its `query`, serves that one file read-only at `http://127.0.0.1:<port>/` for the run, on a free port of its own so that a ladder's testers side by side do not collide (until 2026-11-21's 40 runs it was 8793 for every run, and three of four in a batch failed with `EADDRINUSE`): the address the tester sees names no folder of this repository, and the window's block on other origins holds as for the Explorer. The Explorer is then not served. `run.json` names the page and its query, and its time stamps are the page file's.
- **The folder.** A task's `handFolder` (`{ "input": "<selector>", "ready": "<selector>" }`) with `--folder <dir>` (in a ladder plan, `"folder"`), or `--folder <dir> --input <selector> --ready <selector>`, hands that folder to the page's file input before the tester's first look, as a person choosing it would have; the window waits until the `ready` element is shown with words in it, then for the page to rest. The page cannot be given a folder through a picker or a drop by automation.
- **Presses.** `--press <selector>` (repeatable; a task's `press`, a plan's `"press"`) presses a control of the page in the same setup, after the folder.
- `setup.json` records the folder's name, the input, the ready element's words and how long the handing took, and each press; a failure of any ends the run as a failed setup does.

## The narrative playtest

On 2026-11-19 the owner named a test of the whole product: "a true test of the efficacy of our product would be to hand it to an agent which watches the evolution of the software and have it functionally restate the narrative.md just by using the software". They also named the bias such a test must allow for: "Models live on text. It's natural for them to wish for there to be more."

- **The tester.** It starts on this repository's 3D Local Map. The window has opened the history with the map's own History button, as a setup the tester is told of (`--open-history`). It has 150 actions to tell how the software came to be, with what on the screen showed each statement.
- **Two conditions**, because this repository's commit subjects are written to be read:
  - `narrative-panel` shows the step panel, as a person meets it.
  - `narrative-picture` (`--hide-step-words`) draws no step panel, no panel toggle, no step dialog and no commit subject in the finder's results. The harness does this with a stylesheet of its own, added before the page loads. The tester then has the picture, the ticks, the dates and the names on the map.

  In both conditions the window checks the setup before the tester begins: is the scrubber open, and is the panel drawn or not drawn as the condition says. It writes the check to `setup.json` and ends the run if the check fails: the window closes, the launcher stops the tester as soon as `setup.json` says `ok: false`, and the run's outcome is `setup failed`. A run has one setup. Claude Code starts a window again after one exits, so a window that finds its run's setup already failed ends at once, and `setup.json` keeps the failure. (On 2026-11-21, before this was so, a restarted window set the page up again, overwrote the failed check, and the tester went on.) `ladder.mjs` counts a `setup failed` run as finished and keeps its record; to try it again, run it under another name.
- **The key.** [narrative-claims.md](narrative-claims.md) holds 39 dated claims drawn from [the narrative](../../Memory/narrative.md) before any run. Each is marked showable as a picture, showable only in words, or not showable by the history at all. It is never shown to a tester.
- **The grade.** `grade-narrative.mjs <run folder>` gives [the grader's brief](narrative-grader.md), the claims, the narrative and the account to a fresh session with no tools, and writes `grade.md` and `grade.json` beside the run. The grader is not told the tester's model or condition. It needs no browser.

```bash
node AI-Agent-Workspace/scripts/playtest/playtest.mjs --task narrative-panel --model claude-opus-5-5 --effort high --out <records>/narrative-panel-opus-high
node AI-Agent-Workspace/scripts/playtest/playtest.mjs --task narrative-picture --model claude-opus-5-5 --effort high --out <records>/narrative-picture-opus-high
node AI-Agent-Workspace/scripts/playtest/grade-narrative.mjs <records>/narrative-panel-opus-high
```

## Running a ladder

`ladder.mjs --plan <plan.json> --into <records folder> [--parallel 4] [--gap 30] [--claude <program>]` runs a list of testers (`{ name, task, model, effort, variant }`) a few at a time. When a batch ends, it leaves the browser lock free for `--gap` seconds, so a gate or timing run waiting to hold the lock alone gets in. One server serves the site for the whole ladder, and a run already finished in its folder is skipped. A stopped ladder resumes when run again.

## Keeping the pictures a finding needs

A run takes a picture after every action, about 100 KB each, and half a ladder came to 16 MB. Following the owner's wish for fewer committed artifacts, `keep-pictures.mjs <records folder>` runs once the runs are judged and the folder's README links the pictures its findings rest on. It keeps each run's first and last picture and every picture the README links to, and moves the rest to the main checkout's `AI-Agent-Workspace/tmp/playtests/<run>/shots/`, which git ignores. Each run's `actions.jsonl` still names every picture. Run it again after the README changes: a newly cited picture comes back if it is still there. The ladder prints this step when it ends.

## The command-line arm

Added on 2026-11-22 for the owner's question of parity: the same kind of question put to an agent with no page, only a shell in a folder of code. Two arms: `files`, the code alone, the baseline of an agent with the repository open; `cli`, the same with its Live Docs generated and one command on the path. The first 24 runs and how to read them are in [the parity probe](../../AgentSessionHistory/2026/11/2026-11-22/Probes/parity/README.md).

```bash
node AI-Agent-Workspace/scripts/playtest/make-cli-folder.mjs --source estate|repository --arm files|cli --out <base folder>
node AI-Agent-Workspace/scripts/playtest/cli-playtest.mjs --tasks <cli-tasks.json> --task <id> --arm files|cli \
  --base <base folder> --model claude-sonnet-5-5 --effort default --out <run folder>
```

- [live-documentation](live-documentation) is the command the `cli` arm is given: the checkout's npm scripts as one command, its own `--help` a list of them. The tool has no installable command yet; this wrapper is the smallest stand-in.
- [make-cli-folder.mjs](make-cli-folder.mjs) copies the estate sample or this repository's tracked files without the agents' guidance, records and documents, so that no tester reads the guide or a key; for `cli` it generates the folder's Live Docs.
- [cli-playtest.mjs](cli-playtest.mjs) runs one tester in a fresh copy of the base folder: the shell as its only tool, no MCP server, settings, skills or saved session, a bare environment. A shell can read outside its folder; `run.json` lists the commands that name a path outside it, and the judge checks them. Its record is `run.json`, `commands.txt`, `transcript.jsonl` and `answer.md`.

## A run's record

One folder a run:

- `run.json`: the task, start address, words, model, effort, variant, the system prompt, and when it ends the outcome, turns, tool calls, actions by tool, tokens, cost, wall time (from the tester's start, so not counting `lockWaitMs`, the wait for a gate to free the lock), the clipboard's contents, the final address, and the tester's own account of its tools, servers, skills and plugins at start.
- `actions.jsonl`: every action in order, with its time, tool, arguments, whether the page came to rest, the address and title after it, its picture, and anything the harness noticed (a dialog, a new tab, a blocked request).
- `shots/`: the picture after each action, numbered as the actions are. A picture the same as the one before is not written again: the action's line in `actions.jsonl` names the earlier file.
- `transcript.jsonl`: what the tester said and did and what came back to it (text only; pictures are counted, and are in `shots/`). The tester's reasoning is not kept.
- `answer.md`: the tester's reply. `clipboard.jsonl`: each change to the clipboard. `stderr.log`: the program's own complaints.

[tasks.json](tasks.json) holds each task's `rightAnswer`, for the judge only.
