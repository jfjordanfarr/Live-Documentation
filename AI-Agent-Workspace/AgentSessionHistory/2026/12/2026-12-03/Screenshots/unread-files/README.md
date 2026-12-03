# Unread files on the 2D map and in the search: matched stills

Historical record of 2026-12-03, not kept current. Matched stills for the owner's eye of how a file no reader read is said. They show the build before the mend ("today"), the mend's default, Said, and its trial, Faded (Tuning → 2D Layout → Unread Files). All are of this repository's map at 1280 by 800, as JPEG at quality 90. The suite's samples hold no file a reader does not read but images, fonts and recordings, and those are not unread, so this repository's own top level and its `.github/workflows` stand in for the first picture of a scan like DNN Platform's.

| Still | What is seen |
| --- | --- |
| [top-level-today.jpg](top-level-today.jpg) | The scan root opened at reading size. `.gitattributes` and `.nvmrc`, which no reader reads, say "No public symbols", as `eslint.config.js` does, which was read and offers nothing. |
| [top-level-said.jpg](top-level-said.jpg) | The same picture with the mend's default. `.gitattributes` and `.nvmrc` say "Not read" in the card's quiet type, where `eslint.config.js` still says "No public symbols". No card moves. |
| [top-level-faded.jpg](top-level-faded.jpg) | The same with Faded. `.gitattributes` and `.nvmrc` are drawn at half strength, an eye struck through in place of the words. Their documentation borders stay at full strength. The other cards are as in Said. |
| [workflows-today.jpg](workflows-today.jpg) | `.github/workflows` opened: four YAML workflows, each with an authored purpose. Every one says "No public symbols". |
| [workflows-said.jpg](workflows-said.jpg) | The same with Said: every one says "Not read". |
| [workflows-faded.jpg](workflows-faded.jpg) | The same with Faded: every card is dim, with nothing read beside them to set them off. The names and the authored purposes are harder to read, and the sign is small. |
| [search-today.jpg](search-today.jpg) | The search for "audit". `npm-audit.yml`, which no reader reads, is badged "IMPLEMENTATION" exactly as `audit.go` and `auditedFiles.ts` are. |
| [search-said.jpg](search-said.jpg) | The same search after the mend. `npm-audit.yml` is badged "NOT READ" in a grey badge, and the read files keep their blue kind badges. The search draws alike under Said and Faded, so it has no Faded still. |

What the builder saw, and would choose: Said.
- **Said is honest at the scale of one card.** It replaces a false sentence with a true one in the place a reader already looks, and it costs nothing else.
- **Faded fades things that are not irrelevant.** These files carry authored purposes the owner wrote, which the fade makes harder to read. Where a whole folder is unread, as in `.github/workflows`, everything is dim and nothing stands out.
- **Faded's sign is small and needs its hover to be understood,** where the words need none.

The owner's eye decides.

## Said, Receding and Gathered, the same afternoon

After the owner could not tell Faded from Said, the trial took three forms, each meant to be told apart at the picture's own size. Said is as above. Receding stands the whole card back: its documentation edge and tests' ring at a third, its background and border faint, its path, description, counts and controls under half, its name at three fifths, and "Not read" whole. Gathered puts an opened directory's unread files, those nothing drawn connects to, into one closed place at the foot of the directory's files, "Not read" with its number. A press lists the files, and a pin draws one.

Each picture is a scan root at reading size, 1280 by 800, JPEG at quality 90. DNN Platform's comes from a scan of commit `9bc6b06f4f15` with the command line (`generate --stored-form-only`, then `visualize --from-stored-form`), so it carries no authored words.

| Still | What is seen |
| --- | --- |
| [dnn-top-level-said.jpg](dnn-top-level-said.jpg) | DNN Platform's first picture. Six of its twelve cards say "Not read": `.editorconfig`, `.gitattributes`, `.gitignore`, `DNN_Platform.sln.DotSettings`, `Directory.Build.props` and `azure-pipelines.yml`. They are drawn exactly as the read cards beside them, so the words are the only sign. |
| [dnn-top-level-receding.jpg](dnn-top-level-receding.jpg) | The same picture with Receding. The six unread cards are grey panels with grey names, and the six read cards stand out at full strength: `DNN_Platform.sln`, `SolutionInfo.cs`, `global.json`, `lerna.json`, `build.ps1`, `package.json`. Nothing moves. |
| [dnn-top-level-gathered.jpg](dnn-top-level-gathered.jpg) | The same scan root with Gathered. The fourteen unread files at the top level (two more than the frame showed) stand together in one closed box, "Not read 14", its cells their files. Four read files and two more directories take the room they left. The picture is a different picture. |
| [repository-top-level-said.jpg](repository-top-level-said.jpg) | This repository's top level. Two of the nine cards in the frame, `.gitattributes` and `.nvmrc`, say "Not read". Both carry authored descriptions. |
| [repository-top-level-receding.jpg](repository-top-level-receding.jpg) | The same with Receding. Those two cards sink: their purple documentation edges are dulled, their panels faint, their names grey. The descriptions are still legible to someone looking, and whole under the pointer. |
| [repository-top-level-gathered.jpg](repository-top-level-gathered.jpg) | The same with Gathered. The two cards are gone, and a "Not read 3" box stands at the foot of the middle column. It also counts the third unread file at the top level, which the frame did not reach. The remaining cards re-flow. |

**The three-second test,** each pair side by side at its own size, not knowing where to look:
- **Said beside Receding:** passes on DNN at once, since half the cards are grey. On this repository it passes too, if less loudly, since only two cards of nine sink.
- **Said beside Gathered:** passes at once on both. Cards are missing, a box with a number is new, and the layout differs.
- **Receding beside Gathered:** passes at once.
- **Faded beside Said** (the earlier pair): failed. The owner's eye and root's enlargement both found it.

**What the builder would choose: Receding.**
- **It is the one that serves both pulls.** Nothing leaves the picture, so "what was unread is said" holds where the file stands, and the eye goes to what holds something at a glance.
- **Gathered is the strongest change and the most honest about size,** since the box says how many. But it moves files out of the place a person expects them: `.gitignore` is where a person looks for `.gitignore`. It hides an authored description, such as this repository's `.gitattributes`, behind a press. And it makes the first picture of a scan a different picture from the scan's own top level.
- **Said stays right where the owner wants no styling at all.**

The owner's eye decides.

**The owner's answer, the same evening (Turns 6 and 7).**
- **Receding was chosen** as how an unread file's card looks, and the Tuning choice went.
- **Gathered, as the `*-gathered.jpg` stills draw it, was refused.** Its place is drawn as a directory: a tab, an arrow, an outline and a name where a folder's name stands. "Imagine your file explorer just invented a folder name that wasn't a real directory and stuffed things in there."
- The `*-gathered.jpg` stills stay as the record of that refused form. The `*-said.jpg` stills stay as what stood before.

## Added by root at Turn 3, the same day

- **[one-card-today-said-faded.jpg](one-card-today-said-faded.jpg)**: the `.gitattributes` card cut out of the three top-level stills and enlarged twice, side by side. Made after the owner looked at `top-level-said.jpg` and `top-level-faded.jpg` side by side and wrote, "I literally cannot find the difference." At the stills' own size only two cards of nine differ between those two, `.gitattributes` and `.nvmrc`, and only in their grey text. Enlarged, the difference is plain: "No public symbols", then "Not read", then the card's words dimmed with a struck-through eye in the words' place. The card's purple outline, its strongest mark, is as bright faded as not, which is why the card does not recede.
