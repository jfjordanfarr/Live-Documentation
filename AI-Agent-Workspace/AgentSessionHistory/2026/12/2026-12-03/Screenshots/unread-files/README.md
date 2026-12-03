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

## Show Unsupported Files, ticked and unticked, the same evening

These stills show the Display switch the owner proposed after refusing Gathered. It is ticked by default and shown in the 2D map only. They are drawn in the owner's word, chosen at Turn 14: a file no reader reads is **unsupported**. The switch reads "Show Unsupported Files", the card says "Not supported yet", the legend and the search say "Unsupported", and the count says "14 unsupported". The files the person leaves out are another kind altogether: they are never named and never on the map. This switch is only about files that are on the map by name.

Unticked, an opened folder's unsupported files are not drawn as cards when no pin holds them and no link joins them to a drawn file. They are counted among that folder's cells instead. The scan root has no line for cells, so its unsupported files get one place of their own, with no box, tab or name. Root asked that this place belong to the whole picture rather than to one card. A first drawing stood it directly under `cake.config`, at a chip's distance, where it read as that card's. Now it stands beneath everything, at the picture's left edge, with twice a band's room above it. The place is a row of hollow cells with their count. A second form, a count alone like a card's "+4 unconnected", was drawn beside it for the owner's eye. Root took it out the same evening: it read as the card's control above it, as a stranger shown it also read it, and the row of cells already fades past its width while keeping its count. Its stills went with it.

The place opens the same picker as a folder's cells, and a pick draws the file in its own place, standing back. The legend gains a hollow mark, "Unsupported", beside the kinds, whenever such a cell is on screen. Each still is 1280 by 800, JPEG at quality 90, and the DNN scan is the one used above. The `-whole` stills are the same picture after Fit, which shows more of it.

| Still | What is seen |
| --- | --- |
| [dnn-top-level-ticked.jpg](dnn-top-level-ticked.jpg) | DNN Platform's first picture with the switch ticked, as Receding draws it. Three folders, then six cards saying "Not supported yet" standing back among six read ones. The switch is in Display, under Show Assets, and the legend shows the hollow "Unsupported" mark, since the folders' cells hold such files. |
| [dnn-top-level-unticked-cells.jpg](dnn-top-level-unticked-cells.jpg) | Unticked. No unsupported card is left. Two more folders come into the frame, `DotNetNuke.BulkInstall` and `DotNetNuke.Internal.SourceGenerators`, and the read files `build.ps1`, `cake.config`, `package.json`, `DNN_Platform.sln` and `global.json` are drawn. Below them all, at the left edge, stands a quiet row of hollow cells and "14 unsupported", apart from every card. |
| [dnn-top-level-unticked-cells-whole.jpg](dnn-top-level-unticked-cells-whole.jpg) | The same after Fit: four columns, and the place still at the foot of the first. |
| [repository-top-level-ticked.jpg](repository-top-level-ticked.jpg) | This repository's top level with the switch ticked. `.nvmrc` and `.gitattributes` stand back, saying "Not supported yet". `eslint.config.js` and `tsconfig.json` are read. |
| [repository-top-level-unticked-cells.jpg](repository-top-level-unticked-cells.jpg) | Unticked. `.nvmrc` and `.gitattributes` are gone, and the cards re-flow: `package.json` and `vitest.config.ts` come in, and `eslint.config.js` moves past the frame's edge. At the foot, at the left edge, three hollow cells and "3 unsupported". |
| [repository-top-level-unticked-cells-whole.jpg](repository-top-level-unticked-cells-whole.jpg) | The same after Fit, with `packages` and `eslint.config.js` in view. The place stands beneath `vitest.config.ts`, the lowest card of the first column, well below it. |

What the builder sees:
- **Unticked changes the first picture as Gathered did, without the lie.** There are fewer cards and more folders, and no folder is invented.
- **The place now reads as the picture's, not as a card's.** It is apart from every card by more than any gap between cards. In the first column it still sits nearest that column's lowest card, here `package.json` and `vitest.config.ts`. Its distance and its lack of any frame are what set it apart.
- **The place is quiet.** It is easy to pass over, which is right for what it holds, and it says its number.

The owner's eye decides.

## A stranger reads the unticked stills

A subagent (Claude Opus 5.5) was shown only the four unticked stills, cells and chip, of DNN Platform and this repository, before the chip was taken out. It was asked: "List everything on this screen that is a folder on the person's disk, and everything that is a file." It was then asked what it took the small item at the foot to be, and whose it was.

- **Folders and files:** it named every folder by its box, with the scan root as the place being looked at, and every file by its card. It took the small marks inside a folder's box as files and folders inside it. It read the legend: filled blue is Implementation, green is Test, hollow is Unsupported.
- **The cells at the foot:** it read them as files: "14 files this tool can't read", one circle each, matching the legend's hollow mark. Whose they are, it could not tell. "They sit loose under the left column with no box around them, right below the package.json card, so my first glance tied them to package.json. On reflection I'd guess they belong to Scan root itself, as loose top-level files, but nothing on screen says so." On this repository it said the same of `vitest.config.ts`.
- **The chip at the foot:** it read it as the card's: "It looks exactly like the '+1 unconnected' tag on the package.json card just above it, so I read it as a tag belonging to package.json".
- **Across both:** "the row of circles reads more clearly as 'files' than the boxed label ... Neither version tells me plainly which folder those files are in."

What it means: no folder was invented in its reading, and the cells read as files. But the place does not yet say that it is the scan root's. Standing in the first column, it is still taken first for the card above it.

## The scan root's line at the head, beside the foot (a trial)

Root named the cause: the scan root has no handle, and the foot had become the root's handle in disguise. Tuning's **Scan Root's Files** puts the same place at the picture's head as the root's own line, named "Scan root" in a folder handle's type. Its cells and count follow the name, and everything else stands a band's room below it. The foot as built stays the default. There is one place, drawn in one of two forms, so this is still one way of doing it. Both stills here are unticked, at 1280 by 800.

| Still | What is seen |
| --- | --- |
| [dnn-top-level-root-foot.jpg](dnn-top-level-root-foot.jpg) | DNN Platform, the foot as built: "14 unsupported" with its cells beneath everything, at the left edge. |
| [dnn-top-level-root-head.jpg](dnn-top-level-root-head.jpg) | The head: "Scan root ○○○○○○ 14 unsupported" on a line of its own above the folders, where the top bar says the same name. |
| [repository-top-level-root-foot.jpg](repository-top-level-root-foot.jpg) | This repository, the foot: "3 unsupported" beneath `vitest.config.ts`'s column. |
| [repository-top-level-root-head.jpg](repository-top-level-root-head.jpg) | The head: "Scan root ○○○ 3 unsupported" above `.devcontainer`, `.github` and `.vscode`. |

What the builder sees: at the head the line says whose its files are, in the folder handle's own manner, and it stands beside no card.

**A fresh stranger read the four stills** (a subagent, Claude Opus 5.5, shown only these images, asked the question above).
- **At the foot (DNN):** "It is not clear whose they are … It could belong to that column or to package.json … my best guess is the whole screen, the 'Scan root' folder. Nothing labels it as such." On this repository it named `vitest.config.ts` in the same way.
- **At the head (DNN):** "sits right beside the 'Scan root' heading. I take it to be the 14 files directly in Scan root that the tool doesn't support, and that they belong to Scan root. Here it is clear whose they are." On this repository: "Clear here."
- **The head also named the root:** at the foot, "Scan root" could only be inferred from the search box and the footer. At the head it read as "the folder that contains everything below".
- **It noticed, in both forms on DNN,** that fewer circles are drawn than the count of 14. The line fades past its width, and that was taken as a mismatch.
- **Across all four:** "when the row sits beside the 'Scan root' heading … it plainly belongs to Scan root. When it sits alone at the bottom … it looks like it might belong to whichever card or column is above it."

## Added by root at Turn 3, the same day

- **[one-card-today-said-faded.jpg](one-card-today-said-faded.jpg)**: the `.gitattributes` card cut out of the three top-level stills and enlarged twice, side by side. Made after the owner looked at `top-level-said.jpg` and `top-level-faded.jpg` side by side and wrote, "I literally cannot find the difference." At the stills' own size only two cards of nine differ between those two, `.gitattributes` and `.nvmrc`, and only in their grey text. Enlarged, the difference is plain: "No public symbols", then "Not read", then the card's words dimmed with a struck-through eye in the words' place. The card's purple outline, its strongest mark, is as bright faded as not, which is why the card does not recede.
