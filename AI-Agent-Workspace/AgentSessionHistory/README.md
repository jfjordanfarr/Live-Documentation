# Chat history and provenance

This archive is the system of record for the project's development. The owner reaffirmed on 2026-09-30: “these chats are not for distillation. They are there for provenance. They are a system of record.” Summaries help a reader find the evidence; they do not replace it. Current direction lives in [Memory](../Memory/owner.md) and [the vision](../../docs/vision.md).

Development follows one chronological story across harnesses. A session keeps the date it started and its sequence number on that date, even when it spans several days. Record the full date range in its title. Allocate the next unused number across harnesses; never renumber an existing session or break its citation paths.

## Where things are

_Current, since 2026-11-18, when the owner asked that this folder, then `ChatHistory/`, become `AgentSessionHistory/`, and that everything a day makes live in a directory named for that day ([the convention they confirmed](2026/11/2026-11-17/2026-11-17.1.record.md#work-notes-turn-14))._

```text
AgentSessionHistory/
  README.md                     this convention
  old-paths.md                  every entry the move of 2026-11-18 renamed, old path against new
  <year>/<month>/
    README.md                   the month's inventory: sessions, captures, hashes, and its days' pictures
    Summarized/                 <start-date>.<session>.SUMMARIZED.md and <year>-<month>.SUMMARIZED.md
    <day>/                      one directory per dev day: 2026-11-17
      <day>.<session>.record.md   the conversation kept by hand, or the notes beside a transcript
      <day>.<session>.md          a transcript written from the harness's log
      exports, transcripts and <day>.<session>.images/, under the names they came with
      Probes/<topic>/           design probes: brief, findings, a few pictures
      Research/<topic>          surveys of formats and prior art
      Screenshots/<topic>/      pictures of the built Explorer, each named in a README
      Antigravity/              (November 2025 only) the Antigravity captures of that day
```

- **A directory belongs to a dev day**, named for the date the owner opened it, which also names its record and its summary. Everything that dev day makes goes there, also after midnight and across a new chat; the clock does not choose. For example, work done at 03:00 UTC on November 18 in the session opened on November 17 belongs in `2026/11/2026-11-17/`.
- **The owner's exports** go into the dev day's directory of the session they belong to, under the name they were received with. A file is never renamed or edited once received.
- **Tools that write dated evidence** write into the open dev day: the newest day directory that holds a `*.record.md`, or today's date when none does. The layout lab writes its reports to that day's `Probes/layout-lab/`; [claude-code-transcript.mjs](../scripts/claude-code-transcript.mjs) writes a transcript into the day of its session's first message.
- **Pictures of the built Explorer**: after changing the Explorer, build it, look at it and keep the pictures in the day's `Screenshots/`, named in a README there, so that a sense of the UI accrues and a change can be judged against what came before (the owner's standing request of 2026-09-29). The month's inventory lists the days' picture folders. The probe records keep their own pictures; the World Map's first pictures, from 2026-09-28, are in that day's `Probes/`.
- **Dates with artifacts and no session** keep a directory of their own: September 28, October 10, October 18 and November 9 of 2026, whose folders were dated by the calendar when they were made.
- **Before 2026-11-18** these lived elsewhere: `ChatHistory/<year>/<month>/` held captures and records at month level, and `Probes/<date>/`, `Research/<date>-<topic>` and `Screenshots/<date>/` sat beside it under `AI-Agent-Workspace/`. A path written before then, in a capture, in what was said or in an older note, is found through [old-paths.md](old-paths.md). Links in records, summaries and current documents were re-pointed by [move-session-history.mjs](../scripts/move-session-history.mjs); captures and fenced blocks keep the paths of their day.
- **What the Explorer and the audits read.** The bundle leaves out this README, the table, the month inventories and every record, transcript and export (`bundleExclude` in `.live-documentation.config.json`); summaries and the days' `Probes/`, `Research/` and `Screenshots/` documents a Live Doc links are bundled. The SlopCop audits leave out the same archive files and read the days' evidence.

## Source captures

The owner's GitHub Copilot transcripts came from **Right Click → Copy-All** in the chat window. The September Claude Code text files came from the harness's export operation. Existing September Markdown was reconstructed separately by [claude-code-transcript.mjs](../scripts/claude-code-transcript.mjs), with timestamps and image links but without terminal output and some visible activity. The [September inventory](2026/09/README.md) joins these captures by session and records their different coverage.

- Existing transcript: `<year>/<month>/<start-date>/<start-date>.<session>.md`.
- Harness export: `<year>/<month>/<start-date>/<start-date>.<session>.<harness>.export-<capture-date>-<capture-time>.<extension>`, or the name the owner saved it under.
- Existing images: `<year>/<month>/<start-date>/<start-date>.<session>.images/`.

Preserve source bytes. The September inventory records received filenames and SHA-256 hashes for the renamed exports. A file may contain only a later portion of a session; a filename and an overlapping passage do not establish completeness. If captures disagree about ordering or coverage, record the disagreement rather than silently splice them into an invented authoritative transcript. Keep existing source links stable. Do not delete a capture because it has been summarized.

Claude Code's export from the VS Code extension's UI depends on how the conversation was last compacted (the owner's finding, [November 6, 2026](2026/11/2026-11-06/2026-11-06.1.record.md#turn-3)): after an automatic compaction the export holds only what follows it; after a compaction the owner triggers by hand between responses it holds the whole chat. So an export that begins mid-session may be all the harness could give, and the maintained record covers what lies before it. The second half did not hold on [November 18, 2026](2026/11/2026-11-17/2026-11-17.1.record.md#turn-14): an export the owner took after a compaction made by hand between responses held only the reply before the compaction and what followed it, and the turns between the chat's start and that reply were missing. Take neither kind of export as whole without comparing it with the record.

Never attempt to extract reasoning or hidden analysis from any agent trace in any harness. The owner explicitly reaffirmed this in [Turn 47](2026/09/2026-09-30/2026-09-30.2.record.md#turn-47): the archive supports continuity and an audit trail, not distillation. Recovery code must admit only explicitly user-facing message types from the root session; reasoning items, tool payloads and subagent threads are excluded before any text is emitted or saved. Do not copy a mixed-content trace into the repository as a transcript. A harness's visible error or notice belongs in the record as that notice, without attempting to recover the hidden content behind it.

## Recording as work proceeds

The owner adopted this routine on 2026-09-30, adding: “Keep only the chat history of the *root* agent if any subagents are involved; do not persist subagent history as it has no conversation turns with the User”. The record contains the user's conversation with the root agent. Subagents must not create or append conversation records or summaries of their delegated threads. Do not copy subagent prompts, replies or agent-to-agent messages into the archive. The root agent may record findings it adopts and link resulting artifacts in its own work notes.

Location: `<year>/<month>/<start-date>/<start-date>.<session>.record.md`, using the same session identity as its summary. This is an **agent-maintained record**, not a harness export. Label the author, harness, recording date and actual coverage. Do not invent message timestamps or fill earlier gaps from compaction summaries. A time in a work note is read from the clock by the command that writes it: times written from memory were wrong by up to an hour on 2026-11-16 and 2026-11-20. Native captures remain separate sources with their own coverage.

**In Claude Code, since 2026-12-22, a program writes the conversation.** The owner asked for this so that it is "easy to simply see what the heck the user saw" ([December 22](2026/12/2026-12-22/2026-12-22.1.md#owner--2026-12-22-0205-utc)). [A hook](../../.claude/settings.json) runs [claude-code-transcript.mjs](../scripts/claude-code-transcript.mjs) after each reply, before each compaction and after an interruption. It writes `<start-date>.<session>.md` for that one session: the owner's messages and pictures, Claude's messages, and one line for the work between. Never edit that file; the next reply writes it again. The record beside it links to it and holds only notes and `Resumption`, so steps 1 and 2 below are for other harnesses. The [`owner` and `resume` commands](../scripts/historian-tools.mts) read the pair as one. [How it was checked](2026/12/2026-12-22/Research/transcript-hook/README.md): against ten past sessions and four of the owner's own exports.

1. **At the beginning of each user turn**, append any preceding visible root-agent responses not already recorded, then the newly received user messages. Include questions, commentary, steering and answers to questions in their observed order. Give each user message a stable `Turn N` heading, aligned with the session summary; identify the turn a response belongs to rather than assuming every message answers the latest prompt. Record ordering uncertainty explicitly.
2. **Separate messages from interpretation.** Preserve available message text verbatim in labelled fenced blocks, choosing fences long enough to contain the original text. Put work notes outside those blocks. Keep recorded text and cited headings stable; append dated corrections. Mark unavailable wording as a gap, or label a reconstruction as authored. Do not copy private reasoning or tool transcripts; link relevant evidence from work notes.
3. **During substantial work**, checkpoint consequential findings, decisions, rejected approaches and unfinished work before context is lost. Link relevant files, source turns and verified commits. Distinguish a proposal, an owner decision, reported work and checked results. These notes describe work; they are not additional conversation messages.
4. **Before finishing**, record outcomes and verification, and refresh a short, revisable `Resumption` section: current task, decisions and constraints, completed work, pending questions and next action. It is one current state of about a screen, replaced whole at each refresh and before any long wait; an earlier state belongs to the work notes (on 2026-11-19 it grew to nine dated states and then went eighteen hours without a refresh). Capture the final response when it is available as a delivered message, normally at the next turn. Until then, leave that coverage gap explicit; an outcome note or prepared response is not proof of delivery.
5. **After compaction**, reload the compact resume slice via `historian-tools.mts resume` (verbatim owner turns, turn-closing replies, and `## Resumption`, leaving the full record on disk for auditability) as described in [Continuity](../../AGENTS.md#continuity). Follow its links to earlier sources as needed. Check current instructions and repository state before treating old work notes as current facts.

**Capturing a Codex turn.** Use the known root session ID and its own JSONL log. Start with a record containing a trailing `## Resumption`. Preview the new messages by time and type, check the source and turn numbers, then repeat without `--dry-run` to write them.

```sh
node --import tsx AI-Agent-Workspace/scripts/historian-tools.mts sync "$log" "$record" --codex-root "$root_id" --dry-run
node --import tsx AI-Agent-Workspace/scripts/historian-tools.mts resume "$record"
```

The reader checks the session identity, takes the owner's text from public user events and uses only assistant messages marked `commentary` or `final_answer`. Check which turn a reply answers when the owner steered during work.

**Capturing an Antigravity turn.** Use the same command on `transcript_full.jsonl`, omitting `--codex-root "$root_id"`. These messages have no public phase. Each is kept as a `visible message` in the record and counted as unclassified in `resume`. Inspect the visible messages and repeat `sync` with `--reply-at <timestamp>` for each verified closing reply, including ones already captured. For a single new verified reply, `--as-reply` also works.

On December 19 we corrected eleven labels in the [December 18 record](2026/12/2026-12-18/2026-12-18.1.record.md#L1997), preserving every message, timestamp and line number. Choosing the first message had hidden the [trial handoff](2026/12/2026-12-18/2026-12-18.1.record.md#L1864). Choosing the last would have replaced the [opening answers](2026/12/2026-12-18/2026-12-18.1.record.md#L70) with a [progress update](2026/12/2026-12-18/2026-12-18.1.record.md#L193).

**Checking what was shown.** [visible-messages.mjs](../scripts/visible-messages.mjs) lists a root session's user-facing messages from its log, the owner's and the root's, and nothing else. It exists because of November 15 and 16, 2026: a root wrote eight replies between tool calls that the extension never showed as messages, the owner being shown a one-paragraph line of the harness's own, marked "· summary", in place of each, and that root's work notes had called six of them told to the owner ([what was found](2026/11/2026-11-15/2026-11-15.1.record.md#work-notes-turn-12-what-the-owner-was-shown-overnight)). The cause was found in part on November 18, 2026 ([what was found](2026/11/2026-11-18/2026-11-18.1.record.md#work-notes-turn-7)): at each such place the session's log holds a reasoning entry and no text entry. The harness had filed the root's line as reasoning, and the row marked "· summary" is its summary of that reasoning: the root's substance in the harness's words, and at best a plan. What makes it file a line so is not known; on December 22, 2026 every note of up to 187 characters was shown as written and the three longer ones on the owner's screenshot were not. Such a row is never recorded as a reply, and the owner's export is its only witness. A reply that closed the root's turn, with nothing after it, was shown every time; a short timer then let the work go on.

The linked summary remains the browsing surface. Cite the record's relevant turns as sources and retain its coverage qualifications. Summarizing it does not replace the preserved exchanges or require duplicating their full text in the summary.

## Durable summaries

The owner chose **linked summaries, with source references** as the Explorer's provenance surface on 2026-09-30. New summaries use this format in every harness. Existing summaries and their anchors remain valid historical artifacts; no bulk rewrite is needed.

Location: `<year>/<month>/Summarized/<start-date>.<session>.SUMMARIZED.md`.

**Monthly summaries** live beside them at `<year>/<month>/Summarized/<year>-<month>.SUMMARIZED.md`, authored once a calendar month closes from its audited daily summaries and verified Git history (aiming for `12–28 KB`, strictly within the `36,000 B / 750-line` one-read target). Each monthly summary links every dev-day summary in that month, preserves verbatim owner quotes with primary-source citations, accounts for UTC boundary commits, and hands off open threads to the following month.

Each summary contains:

1. **Title and record.** Session date range, harness, model labels as recorded, summary author/date, and whether coverage is complete for the available captures or partial. Do not claim the captures themselves are complete without evidence.
2. **Sources.** Relative links to every source capture used, its coverage and any gaps or disagreements. Preserve received export names and hashes in the month inventory. When no transcript is available, say so; a remembered recap is not a source capture.
3. **Context.** The purpose of the session in a short paragraph; for a session of many hours, also the day's arc in under a page, for a reader who was there and lost the thread (the owner, 2026-11-20, [Turn 21](2026/11/2026-11-19/2026-11-19.1.record.md#turn-21): "I think I'm beginning to lose track of the narrative of the dev day"). When a dev day outruns its calendar day, the root writes that summary so far without waiting for the close.
4. **Turn-by-turn record.** Stable headings `Turn 1`, `Turn 2`, and so on. Each owner prompt and steering message has its own entry, with the owner's request, the agent's response/work, and a source heading or line range. Quote decisive wording when useful. Preserve corrections, rejected approaches and failures. Keep commands, model switches and interruptions at their chronological positions when they explain the exchange. Do not invent a response to an unanswered prompt.
5. **Commits and outcomes.** List verified commit hashes, subjects and repository links when a remote is known. Attribute a commit to the relevant turn when the conversation or diff establishes the connection. A date match alone is insufficient. Identify work left uncommitted; if it lands later, record the later commit as a dated follow-up rather than pretending it landed during the original session. Link concrete artifacts and distinguish what the agent reported from what was checked.
6. **Open ends.** Separate owner decisions from agent recommendations, and completed work from intentions.

Once a turn heading is cited, keep its number and anchor stable. Append later captured turns; correct mistakes with a dated note identifying the source. A summary is an authored historical account and can be wrong. Its source references are how a reader checks it.

## Session handoff routine

This preserves the useful work of the former `/devHistory.summarizeDay` prompt (at `ae216cb5:.github/prompts/devHistory.summarizeDay.prompt.md`) across harnesses. It does not depend on a vendor's slash-command UI.

**When to author:** an explicit request at chat end is the normal path. At the start of a new chat, read AGENTS.md and all four top-level Memory documents in full, including [the narrative](../Memory/narrative.md) (the owner's choice, 2026-10-16), then the five most recent session summaries in full, oldest to newest; read all available if fewer than five. The owner chose five on 2026-09-30 to preserve the former routine, and on 2026-11-12 restated why the long read matters: "So much of success is just knowing what we have and haven't already discussed." ([Turn 2](2026/11/2026-11-12/2026-11-12.1.record.md#turn-2)) Then identify the immediately preceding session and create or finish its summary if absent or incomplete and source captures are available, and maintain the narrative for it (step 5 below). Read the resulting handoff, check it against the current repository, and continue the user's task. The three layers keep different horizons, in the owner's words of 2026-10-17: the record is the session as it goes, "the summaries are like medium-term memory and the narrative is like long-term memory". Respect an explicit user override; do not turn this into an unrequested backfill of every older gap.

If captures are unavailable, state the gap and continue useful work; never manufacture a transcript or claim a still-active session has ended. A summary may be complete for the available captures while those captures remain partial. When a session ends without a summary request, its maintained record supplies the next chat's source material. Compaction within a session uses the current record's resumption notes; it does not allocate a new session or repeat startup. Historical summaries provide context, while current guidance and newer owner decisions govern the work.

1. Identify the session and all its captures in the month inventory. Establish coverage before summarizing. Never silently substitute a research report for the transcript.
2. Read every capture being summarized in full, in bounded chunks. Write progress into the summary after each chunk, leaving an explicit coverage endpoint until finished. Rehydrate from that file after context compaction. Use existing summaries for navigation, not as substitutes for the source being summarized.
3. Write the turn-by-turn record above and check every source reference. Preserve all owner turns, including mid-response steering. Record ordering uncertainty if asynchronous captures disagree.
4. Verify commits with git and the conversation, including the diff when attribution is unclear. Otherwise attribute the claim. Carry newly reaffirmed preferences into Memory with the date. Historical ideas remain dated history or open questions until reaffirmed.
5. Follow “Keeping it” in [the narrative](../Memory/narrative.md). When the session changed the story, keep the turning point in the short account and extend its linked chapter with the owner's words and links to turns. Update the coverage date. Correct errors where they occur with a dated source note.
6. Link a summary turn from a Live Doc's authored Purpose or Notes when it explains that file's origin or a consequential design choice. Provenance is optional and specific; it does not replace an explanation for a new maintainer.
7. Verify links ([check-record-links.mts](../scripts/check-record-links.mts) checks the records, summaries, inventories and Memory, which the repository's audits leave out) and leave an explicit handoff of unfinished work. Under the summary's open ends, list every question the session put to the owner that went unanswered, with where its link is; a new chat's first reply brings that list back to them (the owner's ask of 2026-11-15, [Turn 1](2026/11/2026-11-15/2026-11-15.1.record.md#turn-1)). Continue the user's stated task, or recommend the next concrete step when asked.
8. [Account for Memory growth](2026/11/2026-11-29/2026-11-29.1.record.md#turn-4). Compare the bytes of each startup file and its linked chapters or evidence with the commit where the day's branch began (see Coverage). Use `wc -c` and `git cat-file -s <commit>:<path>`. Count new files too. Condense the day's retelling into lasting facts under their subjects before close. Explain any net growth per subject in the summary handoff.

## Explorer provenance

This repository's `bundleExclude` configuration excludes raw captures but permits linked `*.SUMMARIZED.md` documents. The Explorer bundles documents linked directly from Live Docs; it does not recursively ship everything those documents reference. Thus a summary can appear as a Related Documentation node without embedding the full chat archive.

Relative source references remain useful in the repository. In a standalone Explorer bundle, a raw capture that was not bundled is not available offline. A summary must identify that source clearly; it must not pretend that its own account is the complete record.

## Codex capture status

On 2026-09-30 the installed VS Code extension (`26.917.62051`) contained a `Copy as Markdown` handler in its bundled application code, but the owner could find no whole-chat export control in the actual extension UI. Code presence does not establish availability. No working whole-chat UI export path was verified during that investigation. Do not tell the owner that the menu is available, or label a manually reconstructed account as an exported transcript. Preserve a native capture if one becomes available and record its actual coverage. Recording initially began with later available exchanges. During [Turn 46 on October 1](2026/09/2026-09-30/2026-09-30.2.record.md#turn-46), the opening was recovered from the native **local root-session log**, using only visible user/assistant message entries. The [record’s coverage note](2026/09/2026-09-30/2026-09-30.2.record.md#coverage) identifies the exact source and extraction scope; Turns 1–5 now preserve both sides. This establishes a local recovery source for this session, not a portable UI export or a guarantee that another harness/version retains the same files. The mixed-content log was not archived. Existing turn anchors and previously recorded messages were preserved.
