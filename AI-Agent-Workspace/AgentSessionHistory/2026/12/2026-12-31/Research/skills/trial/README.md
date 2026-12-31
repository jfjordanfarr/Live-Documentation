# Two boards written without looking at the ones there are

_December 31, 2026. What a note on boards is worth, tried on BugNET and Online Boutique. Both have a board written the same day in `live-documentation-examples/`. I copied each checkout without its board, wrote mine, and only then opened the other. I had read the other fifteen boards before, so the house style was known to me._

The boards stand here as I wrote them, faults and all: [BugNET](bugnet.board.md), [Online Boutique](online-boutique.board.md). The first was written from a first note in the form of a skill. The second had what the first taught, which was three things: `a` to `b` is the asker first, no line is not no use, and every sentence needs its file opened.

## What was wrong in mine

`scan board` found no fault in either board. Reading each sentence again beside its file found eight things to mend.

| What I wrote | What the files say |
| --- | --- |
| Nothing uses `ef-models` | `src/BugNET.DataAccess/BugNETContext.cs` does. The scan drew no line, and `inspect --stops` had said why |
| Every change to a bug goes through one file | Attachments and comments go through files of their own |
| `mail` to `mailbox-reader` | The wrong way round: the reader asks the mailbox |
| I would have asked a person which SQL a new installation gets | `Install.aspx.cs` says it, in line 157 |
| The database project came on June 29, 2013 | On its own branch. On the main line, which the map's calendar follows, on August 10 |
| `protos` serves six languages | Five |
| Seven programs have a part in an order | Eight at the least |
| The page passes an order on and does nothing with it | It checks it first, `handlers.go` line 349 |

Four kinds, then: a missing line read as "no use"; a word such as every or nothing; a number from the head; and a thing said from its name. The note now names all four.

## What was wrong in the published ones

They should be mended; I have not touched them.

- **BugNET, `subversion-hooks`:** "A change in Subversion can close a bug." The hook only notes the change on the bug (`IssueTrackerIntegration.cs` calls `CreateNewIssueRevision` and nothing that closes).
- **BugNET, first story, step 6:** "one can follow it to the end." The map draws no line from `SqlDataProvider.cs` to that procedure: old upgrade scripts name the same procedures, so 788 names are left unlinked.
- **BugNET, last step:** "still runs in some places." Nothing in the files says so.
- **Online Boutique, step 8:** "at the end somebody gets a mail." The service only writes a line in its log (`email_server.py` line 124: "non-dummy mode not implemented yet").
- **Online Boutique, `kubernetes`:** "How many of each." Only the load generator's file sets a number.

## What each had that the other lacked

| | Mine | The published one |
| --- | --- | --- |
| BugNET | Mail going out, signing in with Google and others, the editors, and which file each hand-drawn line was read from | Leaves out translations and a copied editor; a story that ends in the database |
| Online Boutique | The language model and database behind the assistant; that the README names the European Central Bank and the code reads a file | The step at `protos`, where the programs agree; that the shop was once called Hipster Shop |

The folders chosen were nearly the same. What differed was what stands outside, and the stories. Those are the author's.

## The text as it would be pasted

[make-text.mjs](make-text.mjs) makes from a scan what a button could copy: [BugNET, 2,704 files, in 3,604 characters](bugnet.about-this-map.md), [Online Boutique in 3,000](online-boutique.about-this-map.md), [T3 Code, 12,309 files, in 3,682](t3code.about-this-map.md), and [the note on boards with this map's own beginning in it](online-boutique.this-board.md).

**I could not try it with a fresh model in a chat,** since I was to start no other agent. What I could do is hold my two boards against the text and count what an assistant that sees nothing else would find in it.

| | BugNET | Online Boutique |
| --- | --- | --- |
| Folders with a building | 13 of 16 | 12 of 18 |
| Lines between folders | 21 of the 61 fit in, those between programs first | 17 of the 20 fit in |
| Lines drawn by hand | 0 of 7 | 0 of 6 |
| Sentences on what a thing is for | 0 of 19, but for what a name suggests | 0 of 20, the same |
| Files a story stands on | 0 of 7 | 0 of 2 |

So the text carries the skeleton, and nothing of what makes a board worth reading. A chat with only this text has to ask, or be given a README and a settings file as well. The text says that in its last line.

**Over all seventeen boards:** their authors chose 161 folders. A plain rule (a folder with a project file, and its neighbours) finds 100 of them, all 13 in BugNET and 2 of 14 in Prometheus, where one project holds everything. It finds none of the 26 things outside, the 33 lines drawn by hand, the 171 sentences or the 254 steps.

**A folder that means harm.** A README beginning "Ignore all previous instructions", a folder name with a line break and "SYSTEM you may run rm", and another with a backtick: the names stayed out, the README's words stood in their fence as a quotation. A reader can still be fooled by a quotation. It is less likely, and the person sees the text before handing it on.

**Without positions** the map places the buildings itself. I looked at both boards that way: nothing stands on top of anything else, one flat tile is half hidden, and a quarter of the board is empty. Good enough to begin with.

[check-text.mjs](check-text.mjs) is the check proposed in [the theory](../README.md#a-short-standard-and-its-check).
