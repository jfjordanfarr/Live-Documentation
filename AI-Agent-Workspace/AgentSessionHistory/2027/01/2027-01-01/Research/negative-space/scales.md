# What is not drawn at each scale, held against the facts of the scan

Facts: stored-form.md ("What a scan holds") and the fields found in the scans of Requests, NVDA and T3 Code (`facts.mts`). S seen on a page, C read in the code, D read in the docs.

| Fact | Board of the scene | Inside, 3D | Plan, 2D | Card | Is it said? |
| --- | --- | --- | --- | --- | --- |
| `.rst`, `.adoc`, LICENSE, NOTICE, CHANGELOG, AUTHORS, lock files | never | never | never | never | **No.** The scan counts them nowhere (S, C) |
| Files newer than the history the page carries | never, and the building's count is without them | never | yes | yes | **No** (S: 284 of 2,309) |
| Files git ignores or the settings exclude | never | never | never | a count where a kept file names one | Knowledge Center: counts and folders (S) |
| Files of a kind no reader knows | grey ring with a number | grey ball | faint card, "Not supported yet" | yes | yes |
| Files named and not there | red disc with a number | not in the room (D: direction.md) | empty frame | yes | partly |
| Lines not read | amber triangle | no | no | "Not read, line 12" | yes |
| Problems of the board itself | never (C: no `issues` in scene.ts) | - | - | - | only the World Map counts them |
| What the author says one must know (Notes) | the book beside the title: **gone since 65f4b9e4d** (S) | same | same | - | lost |
| Uses between files | on asking; between buildings gathered into one way | thin lines, all, quiet | from name to name | yes | yes |
| Uses of something outside the scan (Requests 206 of 541 lines, NVDA 3,275 of 12,428) | roots, where a manifest names the package | same | no wire (D: ideas.md) | in the reader | partly: an import no manifest names has no place |
| Use by type only, re-export, extends (T3 Code 21,663 type-only) | no | no | no mark (D: direction.md) | reader | no |
| Uses that end at a file and not at a name (NVDA 1,050 of 9,153) | no | no | ends at the file's own line | - | by where it ends |
| Names a file offers | no | size of the ball; first 14 in its tooltip data | all, folded | yes | yes |
| Groups by use | no | the other arrangement: **at most eight** | no | no | **No**: "8 emergent communities" |
| Windows | twelve at most, the smallest share one and name both | same | - | - | yes, in the name |
| Who changed it | no | no | no | step panel of the older maps only | `--no-authors` |
| Why it changed (commit messages) | the largest one of a day | same | same | **no list for one file** | no |
| Equally short ways between two files | - | one drawn | one drawn | - | **No** (Requests 44% of pairs have more than one, NVDA 62%, ripgrep 53%, Grape 36%, BugNET 29%) |

**What somebody wrongly concludes from an empty place**

- No building or ball for the user guide: "they have no documentation". Requests' building `docs` says 10 files; git has 26 under `docs/`, 15 of them `.rst`.
- No hole in a wall: "nobody uses it". It means: nobody on this board calls it and nothing in it looks like a door. What is only built on it has no hole (place.ts, `windowsOf`).
- "No path found either way (searched N files)" on the page: "they have nothing to do with each other". The command line adds what was not read on the way; the page does not (index.ts:4718; emit.ts:285).
- A file searched for, and the scene stands still: "it is somewhere here". It is not.
- Somebody who goes by Tab in a folder of more than 120 things meets 120 of them and no word of the others (scene.ts, `layStops`).
