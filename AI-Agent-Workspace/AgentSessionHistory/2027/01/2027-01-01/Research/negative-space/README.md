# What is left out, and whether we say so

_January 1, 2027. The owner asked for the negative space: "The sonic notes we do not play", "The things we do not draw at each scale", "The settings we do not expose", "The security boundaries we do not cross", "The plausible interesting/useful trajectories we did not take". A subagent did the reading and measuring; this is its report. What was mended the same night stands at the end. Longer lists: [silence](silence.md), [what each scale does not draw](scales.md), [numbers nobody can set](settings.md), [security](security.md), [the owner's "why"](whys.md)._

Nothing in the repository was changed. "Measured" means run today on your prepared pages with the product's own code, or seen in the browser.

## The five that matter most

**1. Whole documents vanish, and the scan says nothing was skipped.** *Reason lapsed, not said.*
- `.rst`, `.adoc`, LICENSE, NOTICE, CHANGELOG and AUTHORS never reach the map and are counted nowhere (`discoveryCore.ts:384,461`).
- I scanned a folder of six files. Three came through, and it reported "3 mapped, 0 skipped".
- Requests: 15 of the 26 files under `docs/` are missing, its user guide among them. libuv: 46 files are missing, and its scan records nothing as left out. bedtools: 57.
- The owner decided on October 21 that documents come as linked documentation. In December Markdown became first-class and these were forgotten.
- `vision.md:27` says "An unread file still belongs on the map". The guide says everything is scanned "except lock files and ignored paths".
- **Do:** show them as unsupported. Count lock files under "Left out".

**2. The board's book is gone since this morning.** *Lost by accident.*
- On pages built after `65f4b9e4d`, the scene opens without the book beside the title (`book-lost.jpg`: Grape new, Requests old).
- Only the World Map makes that button, and it is no longer drawn first (`if (!scene?.coming) worldMapView.render()`).
- The book is where each map says it isn't endorsed, what is left out, and which lines are drawn by hand.
- The December 31 build in `live-documentation-examples/site` still has it. **Mend before publishing again.**

**3. Silence is not true of the history.** *Partly decided, not said.* `Research/song` says "a pause in the work is a pause in the song".
- **Length:** empty bars in a row become one (`calendar.ts`). At BugNET's default speed, 587 dead days last 3.3 s and 116 days last 4.8 s. At Weeks, 56% of BugNET's calendar and 36% of ripgrep's is skipped.
- **Files without a voice:** Online Boutique at its default speed is silent 6.5% of the time because work went into YAML and the like, and 4.3% because nothing was done. Requests at Months has its longest silence (13 s) over 13 changes. The owner only "suspect[ed]" this silence was fine (December 31).
- **Not in the piece at all:** 11,606 of NVDA's 23,629 commits. 7,583 commits touched its translations.
- **Do:** let a pause grow with its logarithm, give unread files one faint sound without a pitch, and say "12,023 of 23,629 changes".

**4. Two numbers of ours are shown as the project's.** *Never decided, only so.*
- The Knowledge Center says of NVDA "History: 246 commits, 2006 to 2026". Those are monthly samples; the sampling rule lies in the same header (`sources-view.ts:382`).
- "8 emergent communities": eight is our cap (`communities.ts:32`). Without it NVDA falls into 9, Grape 12, BugNET 13, and we into 13, each divided at least as well.
- **Do:** say "246 monthly samples", and lift the cap.

**5. Files newer than the page's history aren't in the scene, and nobody is told.** *Lost by accident.*
- `sceneBuild.ts` drops every file of the scan that the history lacks. In `own.html`, 284 of 2,309 are missing, and 38 deleted ones still stand.
- Searching for `one-scene.md` opens the reader while the scene stands still.
- This also explains the open "34 files in the scene, 35 on the World Map".
- **Do:** add them to the last day, or at least print the count when packing.

## The six lines

| | On purpose, said | On purpose, not said | Never decided | Lost |
| --- | --- | --- | --- | --- |
| **Silence** | Sound off; hidden kinds mute | One bar for any pause; unread files mute (only a slider at zero) | Three-minute target length | – |
| **Not drawn** | Lines until asked; unread and missing files as signs | Uses by type only; uses outside the scan in 2D | Only one of several equally short paths | `.rst`; the book; newer files; the board's own problems (only the World Map counts them) |
| **Settings** | Levers of older maps hidden in the scene | – | See below | 14 of 69 levers seem to do nothing on the held map (by code, not tried) |
| **Security** | A copy holds everything; hiding is not redaction | – | Passwords in addresses | The scene is outside the network test |
| **Trajectories** | Refusals in `owner.md` | Refusals are told to agents, not to users | Reading a saved map from the command line | – |
| **Other people** | No claim of WCAG conformance | – | Tab stops at 120 things, unsaid | The accessibility guide (December 19) never mentions the scene |

**What people wrongly conclude from emptiness**
- No hole in a wall means nobody on this board calls it, not that it is unused.
- "No path found" on the page omits what wasn't read on the way. The command line says it.
- In 29 to 62% of file pairs joined by two or more steps, several ways are equally short. Both page and command show one and don't say so.

**Numbers worth varying, without a new control.** Twenty are listed in `settings.md`. These four, and why:
- the cap of eight groups: see finding 4;
- the single silent bar and the mute voice: see finding 3;
- how near a skin opens: 0.46–0.64 of the window with a history, 0.34–0.50 without, for no reason I found;
- the gaps in `grow.ts`: distance follows how much two files use each other only weakly (0.22, December 30).

**Before somebody shares a map of company code.** SECURITY.md and the save dialog tell them most of it. Four gaps remain:
- **A password can travel.** I planted 28 secrets in settings, code, SQL and prose. Apart from prose and a TypeScript literal type, only one place leaked: a WCF client address in `Web.config` is kept whole, with `user:password@` and `?code=`. Board links refuse that (`board.ts:228`). Trim it when reading.
- `--no-authors` removes authors, not names inside commit messages. NVDA's published page holds 9 mail addresses.
- `no-network.spec.ts` never opens the scene, where the README and the examples lead. The page's policy still blocks requests there, but an attempt would go unnoticed.
- A saved song carries building names and dates in its tags. SECURITY.md doesn't mention songs.

**Trajectories that now fit**
- **Ask a map you were handed.** `inspect` and `export` refuse a saved `.html` ("these bytes do not begin with the layout's signature"). `export song` already reads one. The owner imagined an agent exploring such a file (October 3). Not in `ideas.md`.
- **Why is this file as it is?** The scene holds every commit's words and files, but I found no list of one file's own changes. That would answer the owner's oldest question, "why does this file exist", from the project's own words.
- **Say "one of four equally short ways."** The owner asked on February 24. `ideas.md` has it only as an agent's drawing proposal.

**My own: nobody here noticed**
- The people who translated NVDA, a program for blind users, are half its commits and absent from its song.
- Playback's flashing has been marked "at risk, not tested" since November 18. I watched 72 s inside one NVDA building and no area flashed beyond the WCAG limit. That was at 7 pictures a second, so it proves little. [Measured properly](../flashing/README.md) later the same day.
- The tool can't say who knows a file, whether tests really cover it, or whether it runs in production, and it doesn't tell users so.

## The owner's "why" and "counterfactual"

335 of their messages hold "why" and 6 hold "counterfactual". I read every sentence with "why" in it, and about ten messages in full. The most persistent why is "why is there no line here, when I know there is one?"

**Still without an answer in product or docs**
1. Why only one of several shortest paths? (February 24)
2. "Why does each view exist in the first place?" (December 18; no reply kept)
3. Why only the public surface? Answered in chat on December 15, written nowhere.
4. "What *isn't* our app?" (December 15): they felt it was "still being ignored to some extent".

**Where they reasoned "what if it were not so"**
- Cut a wire, or delete an image: what breaks?
- "What if *that's* the mistake?" (October 31) led to showing nothing until asked.
- "What do you **not** want a Live Documentation file for?" (October 21). Its answer is the list that now hides `.rst`, so finding 1 is an old counterfactual that nobody asked again.

## Looked for and not found
- A request that leaves the page, or markup from a scan run as code.
- A reason in the record for the cap of eight or the two opening distances.
- Anything telling a visitor that files are missing from the scene.

One suspicion fell: from the code alone I thought the board's notes were never shown. In the browser the older build shows them, and that led to finding 2.

## Read whole, and only searched
- **Whole:** the ten documents you named, SECURITY.md, `what-you-can-rely-on.md`, and most of the sound code.
- **Searched:** `scene.ts`, the older maps, the e2e specs, git history and the archive. The 2D plan and card rest on docs and code, not on use.
- **Not tried:** phones, a screen reader, Firefox, and listening with ears. Silence was measured from the recording.

## Mended the same night

- **2, the board's book** is there from the start on every page. It belongs to the board now and not to the World Map's drawing.
- **3, silence:** a longer pause is a longer silence, one more bar for every fourfold (`restsFor` in `calendar.ts`). Files without a voice are as silent as before, which is the owner's to decide.
- **4, the number of commits:** the Knowledge Center says "246 monthly samples". The cap of eight groups still stands: without it the picture of the groups changes, and the owner sees such a change first.
- **5, files newer than the history** come on the last day of the calendar, and files that are gone leave on it.
- **Addresses** read from .NET configuration are kept without user name, password and query string.
- **The network test** opens the scene, its history, its sound and its song.
- **SECURITY.md** says that `--no-authors` does not change commit messages, and what a saved song carries.

