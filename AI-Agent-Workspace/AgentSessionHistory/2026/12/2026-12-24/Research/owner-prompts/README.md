# Knowing what the owner has already said

_December 24, 2026. Asked for by the owner at [17:28](../../2026-12-24.1.md#owner--2026-12-24-1728-utc), 17:29 and 17:32 UTC. It led to [owner-prompts.mts](../../../../../../scripts/owner-prompts.mts), its [judgements](../../../../../../scripts/owner-prompts.judged.txt) and the [owner-history skill](../../../../../../../.agents/skills/owner-history/SKILL.md)._

All 4,262 messages the owner sent between October 16, 2025 and December 24, 2026 were read and judged, one by one, by one agent. They hold 2.3 MB of the owner's own words.

## What the reading changed first

**About ninety messages were missing from every search.** The program that cuts the owner's messages out of a record read only the first message of each turn, and stopped at a few unusual headings. Seven of the missing ones are from [October 6](../../../../10/2026-10-06/2026-10-06.1.record.md#turn-6) and list the forces that should compete in the layout. The cutter is mended and now stands in [owner-turns.mts](../../../../../../scripts/owner-turns.mts), used by both programs. Three short messages are known to stand only in the owner's exports.

## Where the fact stood when the owner had to step in

In 294 messages the owner repeats something or points at the past. 39 of them simply ask for a history and 42 are not failures of memory. The other 213, and one the root reported today, are counted here ([each one](interventions.txt)).

| Where the fact stood | Times | What would have helped |
| --- | --- | --- |
| Only in the record of an earlier chat | 126 | a search |
| In the same chat, often lost in its compaction | 38 | rereading the day's record (`resume`) |
| In an instruction file the agent had loaded | 20 | not more words: a tool that makes the mistake impossible |
| A note, summary or task list said otherwise or was out of date | 19 | correcting or deleting the note |
| In the record, under another name | 6 | a search that helps with names |
| In a document or the product, unchecked | 4 | looking at the product first |
| The agent searched and reported that nothing was there | 1 | saying what was looked at |

For every hundred messages there were 3 to 5 such moments in 2025, 8 to 9 in January and February, 3 in September and October 2026, 4 in November and 6 or 7 in December. The memory files, summaries and historian of the autumn did not visibly bring the number down, though the messages also grew longer and more of them about design. How often the owner has to step in is the measure to keep watching: `look --about again --since 2026-12`.

## What was tried before, and what became of it

| When | What | What became of it | What it taught this tool |
| --- | --- | --- | --- |
| Oct 2025 on | A summary of each day | Kept, and good for starting a day. It drops the owner's words, loose ends and verdicts: "I recommend searching the actual chat history rather than the summaries" ([Dec 6, 2025](../../../../../2025/12/2025-12-06/2025-12-06.2.md#L462)) | Point at the message, never at an account of it |
| Oct 2025 to Apr 2026 | A census of what the owner wants, kept up by hand over 70 commits to 228 KB | Turned down once for mixing in talk about the sessions and working from summaries ([Oct 27](../../../../../2025/10/2025-10-27/2025-10-27.md#L3186)). Later too long for agents to read whole, so they could not tell what was new. An audit in October 2026 found dozens of errors | The owner's split between project and session. Nothing that must be read whole to be of use |
| Oct 27 to 30, 2025 | Extracts of every day in four categories | Given up as "overenriched" and "somewhat choppy due to overfiltering" ([Oct 28](../../../../../2025/10/2025-10-28/2025-10-28.md#L598)) | **The nearest thing to what was asked for, and it failed.** It rewrote the messages. Here nothing is rewritten |
| Feb 24, 2026 | All messages extracted to one file and read through once | Liked, then not kept up | Reading whole works. Keeping up must cost next to nothing |
| Always | The file every agent loads | Reaches everyone. Rules in it were still broken 20 times, and one written for an older model did harm | One line there, not ten |
| Oct 2025 on | A prompt file for a repeated procedure (closing a day, preparing a commit) | Worked: the owner stopped having to explain it | What is called at the moment of use survives |
| Sep 27, 2026 on | Memory files in the repository, and the project told as a story | Kept, and good for starting a day. They hold what an agent thought worth keeping, so a sentence nobody noted is not there | Read the messages themselves |
| To Apr 2026 | Plans and task lists kept in documents | Went stale. One cost [a day's work](../../../../04/2026-04-01/2026-04-01.1.md#L1922) | No record of what is settled |
| Nov 21, 2026 | Design values drawn from the owner's messages and approved by them | Lasted | Few, in the owner's words, and ratified |
| Nov 20 to Dec 11 | Work items in files | Dropped: too sure of things nobody had decided | Same |
| Dec 12 to 19 | A standing historian, 18 subject histories, [a study of repeated questions](../../../2026-12-13/Research/repeated-questions/README.md), a register of old names | Good answers when asked. Not always asked. The histories were opened about 13 times since December 22 | Something each agent can ask itself in seconds |
| Dec 16 | [A board of about 60 search patterns](../../../2026-12-16/Research/verbal-latches/README.md) and a list of rejected ideas | The board was used about six times. The list held a limit that the owner "profoundly" disagreed with ([Dec 16](../../../2026-12-16/2026-12-16.1.record.md#L556)) | No patterns to learn, no rules made from messages |
| Dec 17 | [Trials of what to put in front of an agent](../../../2026-12-17/Research/context-curation/README.md) | Dated quotes did better than retold ones. Reading half a context window of messages was good as a check now and then, and poor as a habit | Quotes with dates, only what bears on the matter |
| Sep 30, 2026 on | A record of every turn, by hand, and by a program since December 22 | Kept. By hand it had holes and cost much. The program works | The record is what this tool reads |

**Agents do search.** Between November 27 and December 24 the Claude Code sessions ran about 1,000 plain searches over the archive, and 9 with the command made for the owner's messages. A plain search for "membrane" gives 8,071 lines, 2.8 MB.

**Skills are not opened by themselves here.** In those same sessions no agent called the project's skill. Every "I'm using the Live Documentation skill" stands in a Codex session, often for work outside what the skill is for. So the skill is there for Codex and for the harness's own prompting, and one line in `AGENTS.md` has to carry it for Claude Code.

## What was decided

- **Five subjects and two marks.** Screen, facts, purpose, building and session say what a message is about. Seen and again say what kind of evidence it is: a verdict on something looked at, or a reminder. None names a part of the product.
- **No subject for "decided".** A rule of October 5 was replaced on October 6. A label saying "settled" would have kept it alive.
- **Words may be asked for, and never settle anything alone.** An answer counts the messages in each month, gives each older one a line, and names the words the owner used beside the ones asked for. For "loop" the first is "French Corset", for "bubble" they include "shrink wrapping" and "balloons". For "folder outline" it does not find "membrane".
- **Long messages are shown whole**, up to 2,500 characters, which is 98 in 100. Above that, every passage with the words is shown.
- **A judgement is tied to the words of a message**, not to its place, so it holds when lines shift or a link is mended.
- **Not built:** a search that runs by itself on every message. It would cost every turn and be read as an order.

## How it did

**Moments replayed.** Thirty of the 155 moments where the fact stood in an old record, a document or a stale note were drawn by a seed. For each, the question was put in the words of the agent's own work, with the archive cut at the day before.

| Result | Times |
| --- | --- |
| The message that held the fact came with the first question | 13 |
| It came with a second one: another word, or `--about session` | 6 |
| Not found | 9 |
| No question would have helped (a stale document, or general advice) | 2 |

The nine: six were about the state of the work (is this task done, does a command for this exist, was that rule switched off), which stands in replies, code and git. One stood in an agent's reply only. One was a judgement passed the same day. One was missed outright. The agent choosing the questions knew the answers, so take these figures as the best case.

**Questions with known answers**, asked with the archive cut before the day the owner had to ask:

| Question | What came | What a fresh agent would still miss |
| --- | --- | --- |
| Roads and thick connectors | Asking for "roads" and "wire thickness" gives both messages of December 22 whole. They say "guitar strings", and asking for that gives five of October 5 | One message of October 5 that agrees to bundling in other words |
| Expanding data models | "data model" gives the message of December 22 first, with the passage about it (the message is 5 KB) | The message on collapsed properties needs "expand". "Classes in classes" of March 22 is not found |
| Membrane | 130 messages over ten months, the newest seven whole, the rest a line each, so its several meanings can be seen | The 3D skins, where the owner said "bubble" and "wrap" |
| The forces on the 2D layout | "layout" gives the December 22 message with "road consistency" whole, as the fourth. "layout force" gives it as the fifth, with most of the October 6 list a line each | Asking for "force" alone misses it: that message has neither "force" nor "competing" |
| Is the 2D map settled? | "2d local map" gives the three messages of December 22 that leave it open, whole | |

**The "road consistency" case changed the program.** At first it cut long messages to the passage around the first word found. For "wire layout" that cut off exactly the half that had been lost. An agent can still read a message whole and write down half of it. No search mends that. The skill says so.

**How steady the judgements are.** The root judged sixty messages drawn at random (`sample 60 4117`) before seeing these subjects. The two readings agree on project or session alone in 56, and on every subject in 40.

| Subject | Root | This reading | Both |
| --- | --- | --- | --- |
| screen | 14 | 14 | 14 |
| facts | 7 | 8 | 6 |
| purpose | 8 | 8 | 6 |
| building | 14 | 18 | 12 |
| session | 40 | 36 | 34 |
| seen | 9 | 7 | 7 |
| again | 4 | 6 | 3 |

Screen is solid. Building, purpose and again are where two readers part, and an answer that leans on one of them says so. Two of the four that parted were called project here and session by the root, which costs a moment's reading. The other two were called session here. One of those was the costly kind: a sentence on "human understandability of complex systems" in the middle of a message about agents ([December 14](../../../2026-12-14/2026-12-14.1.record.md#L228)). So all 228 long messages marked session alone were read again for such traces. 34 were given a subject: 27 how the project is built, one what is read from code, and six the screen or the purpose. Shorter ones were tried by a sample of 70, in which three held a trace of building and nothing else.

Earlier the same day a second blind reading of forty messages by the same agent parted from its first on ten, all at one border: messages that say only "go on" or "commit". The meaning of `building` and `session` now draws that line in words.

**Tests.** Eleven for the program, each able to fail: nine faults put in on purpose were all caught.

## What it cannot do

- Leaving out what only runs the session drops 37 in 100 messages and only 18 in 100 words. The rest is still 1.9 MB. The distilling is done by asking for something.
- 113 of the project messages have fewer than twelve words, such as "Interesting. Wasn't that piece going to change?". They are found by what they answer (`--wide`) or by reading on from a neighbour.
- It searches the owner's side only.
- There is no record between April 1 and September 26, 2026.
