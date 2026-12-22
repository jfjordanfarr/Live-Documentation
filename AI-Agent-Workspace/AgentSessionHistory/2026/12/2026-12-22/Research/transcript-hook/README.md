# Can a program keep the conversation?

_December 22, 2026. Checks made before the root stopped copying Claude Code conversations by hand._

Yes. [claude-code-transcript.mjs](../../../../../../scripts/claude-code-transcript.mjs) keeps every message Claude Code stores. It cannot keep the lines the editor writes in Claude's place.

## Against the logs

All 18 session logs still on disk were read; the owner speaks in 11 of them. The comparison looks for each message whole, ignoring spacing and heading depth.

| | Messages | In the program's transcript | In the record kept by hand |
| --- | ---: | ---: | ---: |
| The owner's, 10 past sessions | 98 | 98 | 96 |
| Claude's, 10 past sessions | 1,137 | 1,137 | 804 |

Some hand-kept records leave out passing notes on purpose, so the last figure is not a count of mistakes.

## Against what the owner saw

A log cannot vouch for itself, so the transcripts were also held to four chats the owner exported from the editor. Messages were matched on their first 70 letters and digits.

| Export | Claude's messages on screen | In the transcript | Lines the editor wrote itself |
| --- | ---: | ---: | ---: |
| [November 21](../../../../11/2026-11-21/2026-11-21-025328-the-1119-chat-concluded-with-the-following-set-o.txt) | 169 | 169 | 41 |
| [November 22](../../../../11/2026-11-22/2026-11-22-134013-let-us-begin-the-112226-dev-day-no-summary-has.txt) | 164 | 164 | 34 |
| [November 23](../../../../11/2026-11-23/2026-11-23-014525-lets-start-the-1123-dev-day.txt) | 39 | 39 | 9 |
| [December 4](../../../2026-12-04/2026-12-04-205358-this-session-is-being-continued-from-a-previous-c.txt) | 81 | 81 | 45 |

One November 21 message was matched by eye, because its link is written differently in the two files. The November 22 export has nothing from 15:24 to 20:39 UTC; the transcript has 25 of Claude's messages from those hours.

The owner then sent [a screenshot of this session](../../2026-12-22.1.images/2026-12-22-0239-1.png). It shows six notes as written, and the transcript has all six. It shows three lines marked "· summary". Those are the editor's own words in place of three longer notes, and neither version is stored as a message. One of them says "The program's logs match all 102 of your messages", which is not what the note said.

Every note of this turn that was stored had at most 187 characters. The three that were replaced were longer. That is one session's evidence, not a documented rule.

## What the checks changed

- The November program stopped with an error on one of the 18 logs. Node's line reader treats U+2028, a character JSON allows inside a message, as the end of a line. [visible-messages.mjs](../../../../../../scripts/visible-messages.mjs) had the same fault and skipped the entry in silence. Both now use [one reader](../../../../../../scripts/log-lines.mjs).
- Two sessions begun in the same minute could have written over each other. A transcript now names its session.
- A reply that closed a turn has a heading of its own. The log marks it (`end_turn`), as it marks a passing note (`tool_use`).
- Text pasted into a prompt could have passed for one of the transcript's own headings.

[The tests](../../../../../../scripts/claude-code-transcript.test.mjs) hold each of these, and that a failure is one line on the screen that never stops a session.

## Claude Code starts it

The checks above ran the hook's command by hand. Later the same day Claude Code ran it at the end of a reply and before each compaction, and the conversation file grew without anyone touching it.

## How far to go

Far enough already. The owner wants "a general pretty-good accounting of what the user saw. Not perfect", and only what was presented to them. They had seen before that an on-screen summary and the stored one can differ. Nothing further will be dug out of the logs to close that gap.
