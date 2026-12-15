@AGENTS.md

## Claude Code harness notes

[AGENTS.md](AGENTS.md) is the primary, vendor-neutral instruction file; nothing here supersedes it.

- **Worktree hygiene & shell commands:** In an isolated worktree, reset first to the commit named in the brief, since worktrees can start stale. Claude Code worktrees refuse shell commands they cannot verify stay inside the worktree (especially chained, piped, looped, or scripted commands naming `git`). Use plain single commands one at a time and file-tool edits; report refused commands rather than working around them.
- **Large-file reads:** Keep reading successive ranges until EOF and verify no middle was skipped—especially when rereading the active dev-day record after compaction.
- **Mid-turn text visibility:** Where Claude Code can fold or drop mid-turn text out of the user's view, confirm important replies in the session log, resend if missing, and never record something as told to the owner merely because it was written mid-turn.
- **Skill discovery shim:** `.claude/skills/live-documentation/SKILL.md` is a minimal 6-line pointer shim redirecting Claude Code to the canonical skill under `.agents/skills/live-documentation/SKILL.md`; keep it as a pointer only, never a competing copy.
- **Effort tier & prompt cache:** Match the root's model and effort tier (never `max` on Fable/Claude); pace milestones cleanly within Claude Code's ~1-hour prompt-cache window.
