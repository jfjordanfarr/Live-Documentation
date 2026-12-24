@AGENTS.md

## Claude Code harness notes

[AGENTS.md](AGENTS.md) is the primary, vendor-neutral instruction file; nothing here supersedes it.

- **Worktree hygiene & shell commands:** In an isolated worktree, reset first to the commit named in the brief, since worktrees can start stale. Claude Code worktrees refuse shell commands they cannot verify stay inside the worktree (especially chained, piped, looped, or scripted commands naming `git`). Use plain single commands one at a time and file-tool edits; report refused commands rather than working around them.
- **Large-file reads:** Keep reading successive ranges until EOF and verify no middle was skipped—especially when rereading the active dev-day record after compaction.
- **The conversation writes itself:** [.claude/settings.json](.claude/settings.json) runs [claude-code-transcript.mjs](AI-Agent-Workspace/scripts/claude-code-transcript.mjs) after every reply. It writes the day's `<day>.<n>.md`, which is never edited by hand; notes and `## Resumption` go in `<day>.<n>.record.md`, linked to it. If it fails, one line on the owner's screen says so.
- **Mid-turn notes: under 190 characters.** The editor may replace a longer one with a blurb of its own, marked "· summary", and then neither text is kept ([checked against the owner's screen, Dec 22](AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-22/Research/transcript-hook/README.md)). Anything the owner needs goes in the closing reply.
- **Skill discovery shim:** `.claude/skills/live-documentation/SKILL.md` is a minimal 6-line pointer shim redirecting Claude Code to the canonical skill under `.agents/skills/live-documentation/SKILL.md`; keep it as a pointer only, never a competing copy.
- **Effort tier & prompt cache:** Match the root's model and effort tier (never `max` on Fable/Claude); pace milestones cleanly within Claude Code's ~1-hour prompt-cache window.
- **Context size.** The owner sets how full the context gets before it is compacted: 800,000 tokens for Opus 5.6 since [Dec 24](AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-24/2026-12-24.1.md), "with the hopes that you will be able to make more connections between concepts at longer distances"; 500,000 the day before. It is `autoCompactWindow` in their own settings, `/context` shows it, and it cuts about 33,000 earlier.
