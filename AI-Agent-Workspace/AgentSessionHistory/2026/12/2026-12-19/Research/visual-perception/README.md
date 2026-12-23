# Can a colleague explain a change using this map?

[Try the reading exercise](reader.html) before reading the key. [Research on perception and learning](evidence.md) · [Screen evidence](screen/README.md) · [PDF measurements](paper.txt) · [Protocol and scoring](reader.md)

A useful map lets a colleague explain what one part does for another, point to the evidence, and say where the evidence ends. They should then be able to work through a different change. A person can do this with the map in hand. Memorizing a software estate would be a poor definition of understanding.

**December 19 finding.** The fitted picture loses the names needed to distinguish specific files. The pinning journey loses previous landmarks even while the current one stays put. Office printing restores the names but often separates the evidence from its context. These are measurable failures of particular promises. We have **no human performance results** from the new exercise. The [owner's judgment](../../2026-12-19.1.record.md#L1068) is real evidence about their experience. The historical examples guided the design of these tests, so they cannot independently validate them.

## How the earlier tests let bad layouts win

| Evidence | What it rules out |
| --- | --- |
| [October 1, Fable 5.1](../../../../10/2026-10-01/Probes/still-picture-deck.md#L3-L29). The team already fixed a fact set and ruled out a weighted score. [On 15 facts](../../../../10/2026-10-01/Probes/folder-columns.md#L60-L74) the Local Map got 4 endpoint pairs through a size and visibility check. Rings and fitted Folder Columns each got 11. Their open crossings were 3, 505 and 465 respectively. The fitted columns journey showed only 1 of 5 answer names at reading size. The [owner found it harder to understand](../../../../10/2026-10-01/2026-10-01.1.record.md#L694). | A visible pair does not establish that a reader can tell which two ends belong together. The 9 px test never asked that. The tour denominators and drawn wire sets also differed. Preserve those diagnostics under their actual meanings. |
| [October 5](../../../../10/2026-10-05/2026-10-05.1.record.md#L747-L776). Estate crossing spots went from 39 to 44 and 24 to 28 as wires shortened. The owner saw improvement in both. [Removing all folder levels](../../../../10/2026-10-07/Screenshots/README.md#L55-L63) saved vertical length and crossings. [The owner chose every level](../../../../10/2026-10-06/2026-10-06.1.record.md#L1613). | Neither fewer crossings nor shorter wire can decide between views. Compare membership and tracing separately on the same subject. |
| [December 18](../../../2026-12-18/Research/visual-direction/README.md). A critic mean rose from 5.55 to 8.40 across five surfaces. Those pictures and questions differ from today's pins. [Closed folders](../../Probes/closed-folder-trial/README.md) could also pass an instantaneous click while all eight held presses failed. | An agent vote on a plate cannot sign off an untested journey. Record the view, action duration and result a reader actually receives. |

[The previous research](../../../../10/2026-10-02/Research/graph-readability-and-aesthetic-measures.md) already separated effort, preference and truth. The missing step was to try to **disprove each interpretation** before letting it steer design. The repository still has useful [endpoint checks](../../../../../../../tests/e2e/still-picture.ts#L543-L558) and [name-box checks](../../../../../../../tests/e2e/still-picture.ts#L1303-L1328). The latter checks DOM identity, a hit at the centre and font size without having to identify the actual letters.

## What changed when we counted the same things?

| At Fit, 1366 × 768 | All file cards | Complete, unique names across the view | Complete, unique names among the original 27 | Painted row names / existing label boxes |
| --- | ---: | ---: | ---: | ---: |
| [Client folder](../../Probes/release/folder-fit.png) | 27 | 27 | 27 | No row boxes |
| [Add palette.ts](screen/one-19.png) | 46 | **35** | **22** | 0 / 63 |
| [Add dom.ts](screen/two-19.png) | 54 | 4 | 4 | 0 / 91 |
| [Switch to Flow](screen/flow-19.png) | 54 | 2 | 2 | 0 / 91 |
| [Return to the folder](../../Probes/release/home.png) | 27 | 27 | 27 | No row boxes |

The first pin improves a raw count while losing five previously complete names. Fit in the table uses separately opened views to keep scale under control. The return comes from the actual [mouse trip](screen/trip.json), which fits after both pins, then releases them from Structure. A second arrival at the same scale can put the badges [somewhere else](screen/walk.png).

On the rejected Structure view the 54 break down into **4 complete distinct names**, 27 shortened names compatible with only one filename in scope, 20 compatible with several, two absent and one unresolved. Two of the four complete names belong to detached badges. All eight forceGraph names still have eight candidates apiece. A prefix that a machine can complete from the list can mean little to a new reader. The 91 slots include 60 named rows and 31 Internals. Far zoom may deliberately hide them. The picture cannot support reading a particular row there. A useful overview could still succeed at a different task.

[How we tested](screen/README.md) includes pixel suppression and recovery, deliberately misleading controls, matching paths across builds, unresolved text and raw tables. December 18 had even fewer complete names. Going back a day does not solve this.

**Before Fit, the loss is spatial.** At unchanged zoom the pressed card stayed anchored both times. Of the 20 previously intersecting the map, 15 went offscreen at the first pin. Eight of nine went offscreen at the second, including the file pinned first. The median movement relative to the clicked file among formerly visible cards was 1,111 then 1,715 CSS pixels. Zoom and Fit themselves gave zero displacement after subtracting camera motion. A visible sliver counts. These are settled card positions, with no estimate of how well people tracked them. An independent rerun reproduced the per-file classifications, prefixes, landmark losses, rounded movement and row counts. Peak colour changes on badges and discarded pixel counts varied. One intermediate return scale varied by 0.000001.

## Paper is a different task

[Mirror](Mirror-Letter.pdf) and [Quiet](Quiet-Letter.pdf) have exactly the same **50 diagram words at the same coordinates**. One has ten curved connections and the other none. Quiet says the lines are hidden. In a source-checked set of four possible model/action pairs, Mirror shows three true pairs and omits the false one. Quiet shows none. Both the [December 15](../../Probes/flow-on-paper/Dec15-Letter.pdf) and [December 19](../../Probes/flow-on-paper/Dec19-Letter.pdf) regular handouts preserve all three and omit the fourth. This is a test of whether the evidence was drawn. Which connections readers infer is a separate question. A person can also resolve the identical controller names by folder even though bare-name uniqueness fails.

In the larger jobs we held the same [60 distinct named rows](../../Probes/printing/shown.json) fixed. The 31 identical Internals labels cannot be matched reliably by text, so we report their exclusion. We removed the repeated subject header. For each row and file title we required one occurrence of each in the body. Repeated or missing text is unresolved.

| Output for the same 54 files | Sheets | Row with its title | Different sheets | Unresolved |
| --- | ---: | ---: | ---: | ---: |
| [Structure, office](../../Probes/printing/office-grid.jpg) | 24 | 28 | 26 | 6 |
| [Structure, A0](../../Probes/printing/poster-grid.jpg) | 4 | 60 | 0 | 0 |
| [Flow, Arch E](../../Probes/flow-on-paper/flow-sheets.png) | 6 | 58 | 2 | 0 |
| [Flow, A0 portrait](../../Probes/flow-on-paper/portrait.png) | 10 | 60 | 0 | 0 |

On the office job only **5 of 30** named rows in palette.ts share the sheet with its title. The title is on [15](../../Probes/printing/sheet-15.png), MASK_KEEP on [19](../../Probes/printing/sheet-19.png), choosePalette on 23. For a loose handout that matters. For a mounted wall map ask instead whether a person can follow a line across the actual join. Sharing a sheet cannot prove proximity, complete rendering, usable type or correct attribution. The ten-sheet portrait job earns 60 here while its last three sheets have no file cards. Never select it from that column alone.

[Paper code](paper.py) and [output with hashes](paper.txt) read the printed PDFs. The small control uses the stroke ends inside the corresponding card at the height of each word, assuming these jobs’ provider-first path order. The four large jobs use text occurrence only. They require the gitignored PDFs in the [print replay](../../Probes/printing/README.md) and [Flow replay](../../Probes/flow-on-paper/README.md). Regeneration changes timestamps. We tested browser output, without physically printing it.

## What would count as improvement?

First choose a question a particular picture should answer. The opening view might need to distinguish places worth visiting. A close view might need to show exactly who uses a symbol. A journey might need to keep two branches available for comparison. Name the required subjects, allowed actions and what the evidence cannot establish in advance. Record the scan, filters, camera, device, viewport and journey. Keep failures in the denominator even if a redesign hides the difficult cases.

| Reader task | Primary observation | Independent challenge |
| --- | --- | --- |
| Find a file and its parent | First correct card **and** correct enclosing folder, out of all assigned cases | Repeat the filename in another real folder. Separate spontaneous discovery from a named search. |
| Follow a relationship | Correct source, endpoint, direction and level of evidence. Count confident false links and explicit uncertainty separately. | Offer an adjacent plausible row, a file-level endpoint, hidden connections and a reversed orientation. Verify the answer in the source. |
| Keep bearings | Previously found landmarks hit on first attempt after each change, including the return. Also report entry failures and exits from view. | Keep camera-only changes as controls. Preserve the first miss and the actual film. |
| Explain and apply | A correct change explanation with evidence and a stated limit. Then solve a different, previously unseen example. | Have a second reader apply the explanation. Check an untrained comparison group to separate learning from guessing and prior knowledge. |
| Decide if it was worth using | Effort, time, abandonment and willingness to use it for teaching | A fast wrong answer or a beautiful unsupported claim stays visible. Record preference independently of correctness. |

**Live comparison to run before choosing a layout.** Start from [the ordinary offline trip](../../Probes/release/README.md) and [the owner's earlier journey](../../../../10/2026-10-02/2026-10-02.1.record.md#L154-L160). Give a colleague a reason to investigate a change. Have them find the relevant area, follow one connection, keep two branches, check whether the neighbours are linked, collapse a folder and get back. Capture intended targets before moves, the first failed action, orientation during motion and settled positions. Repeat from a saved view and on the exported page. Give a fresh matched task in the keyboard/search path. Counterbalance which path comes first. Never quietly replace the difficult map with the two-file slice. The slice is a useful reference for the local question only.

**How to validate the measures.** The [nine-question pilot](reader.md) is for finding bad questions and misreadings. For a comparative study, freeze a baseline, an alternative, the meaning of a consequential error and the smallest worthwhile gain *before* viewing new responses. Use multiple unfamiliar systems with comparable tasks, rotate which design gets which system and order, and block by prior experience. Keep some systems and readers entirely outside iteration. Distinguish a person, a task and a codebase as sources of variation. Report raw outcomes, uncertainty and paired differences where applicable. Resample whole readers and account for repeated systems if generalizing to new ones. For a small sample, report cases and leave the comparison open. Plan recruitment around precision or power for the chosen difference using [Lakens’ guidance](https://lakens.github.io/statistical_inferences/08-samplesizejustification). No universal sample size, node cap or tolerable falsehood rate follows from the literature.

For each automatic measure write down the task, expected direction and failure case. On held-out comparisons see whether it predicts the direction of the **reader outcome** better than scope size alone. Report reversals and ties per task, including controls. Drop it as a decision rule if it fails, even when it still describes a useful rendering property. A verified false relation or blocked ordinary action warrants repair. A warning about geometry suggests where to look. Without human evidence, leave claims of human comprehension open.

## Reproduce the pilot

Use the checkout directly or create one offline HTML file. The browser check runs all six assignments and deliberately incorrect, skipped and uncertain answers in a separate control. The test responses are synthetic. The optional summary reads one consented JSON file per person and prints counts and median times by form and question. Keep independent groups separate. Timing for attempts with display changes is excluded from those medians, and these attempts remain in the other counts. Nothing here contacts readers or collects responses.

```sh
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-19/Research/visual-perception
out=$(mktemp -d)
node "$study/pack.cjs" "$out/Follow-a-file.html"
node scripts/browser-lane.mjs --label reader --max-seconds 150 -- node "$study/verify.cjs" "$out/Follow-a-file.html"
# With PyMuPDF 2.2 and the four large jobs present
python3 "$study/paper.py"
# Once volunteers have chosen to share their local files
node "$study/responses.cjs" /path/to/responses/*.json
```

The pilot tests stills on a desktop. People can request native size, point with a mouse or use the arrow keys and Enter. It does not replace a live interaction test, test accessible alternatives to the pictures or estimate a population effect. Run the [separate screen replay](screen/README.md) to reproduce measurements of the working Explorer.
