# Fault lines: the owner's messages, 2025-12-01 to 2025-12-09

A reader's report of 2026-11-29, historical, made for the fault-lines map. Quotations are the owner's (jfjordanfarr) unless marked as the agent's. "(already mined)" means the item is quoted in `AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-09/Research/owner-scenarios-mined.md`; such items are given only as pointers.

## Coverage

All fifteen sources are under `AI-Agent-Workspace/AgentSessionHistory/2025/12/`. Every one is **read in part**: each owner message found by `grep -n -E '^(jfjordanfarr|User): '` was read in its own sentences; pasted terminal output, lint lists, git status and pasted chat were skimmed; agent replies were read only where listed.

| Source | Agent replies read |
| --- | --- |
| `2025-12-01/2025-12-01.md` (the directory paste 782–1381 skimmed) | none |
| `2025-12-02/2025-12-02.md` | 101–144, 201–208 |
| `2025-12-03/2025-12-03.md` | 728–738 |
| `2025-12-04/2025-12-04.md`, `2025-12-06/2025-12-06.2.md`, `2025-12-06/2025-12-06.3.md`, `2025-12-07/2025-12-07.2.md`, `2025-12-07/2025-12-07.3.md`, `2025-12-08/2025-12-08.1.md`, `2025-12-08/2025-12-08.2.md`, `2025-12-09/2025-12-09.1.md`, `2025-12-09/2025-12-09.2.md` | none |
| `2025-12-05/2025-12-05.md` | 1550–1569 |
| `2025-12-06/2025-12-06.1.md` | 3020–3061, 3400–3462 |
| `2025-12-07/2025-12-07.1.md` | 1037–1097 |
| `Summarized/` | not read |
| `owner-scenarios-mined.md`, `sharing-in-the-record.md` | searched only (grep for citations of these days) |

## A. Pairs and runs

**A1. The barrel file or the origin file: where a connection comes from.** The owner was looking at the Local Map of `confidenceCalibrator.ts`, where a type re-exported through `index.ts` was drawn from the barrel.
- 2025-12-06, `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-06/2025-12-06.1.md:2715`: > I feel like the red "extends" would make the most sense deriving from its origin file rather than the barrel file but I'm open to allowing that to rest for the time being if it seems unruly to solve
- Same file `:2851`:
  ```
  I personally think that it's A-okay if it's both, but if we were only to choose one (to receive the pink highlight -- both should still connect to `confidenceCalibrator.CalibratedRelationship`) then I would likely choose the output pin of `relationshipExtractor.RawRelationshipCandidate` as the source of that hot pink line.
  ```
- The agent then built "Prefer origin over barrel", choosing barrels by file name (the agent's report, `:3046`).
- Same file `:3424`, answering the agent's suggestion that generation should not link to barrel files: > We should produce whatever structure is most true. If a file depends on a barrel file, then it depends on the barrel file, no? If there are multiple dependency relationships, we should show multiple. […] If one of our drawn connectors were to find itself severed […] would that severance cause no effect, or some effect? If it has an effect, then good thing we drew the original connector!
- The agent's ruling at `:3426` split the cases: dependency edges follow imports through barrels, and extends edges go to the defining file. The split is the agent's, not the owner's.
- 2025-12-06, `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-06/2025-12-06.3.md:856`: > **is it structurally wise to do away with the barrel export file**? […] if it's right and worth it, I'm here for it.
- For pairing: `AGENTS.md:68` says "Prefer a symbol's origin file over a barrel re-export when resolving links." The owner's test at `:3424` argues for the barrel edge as well.

**A2. A file that is both dependency and dependent: drawn twice, or once.**
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-06/2025-12-06.1.md:1967`: > I think we should have an additional visual indicator for duplicate nodes (nodes that appear as inputs and outputs at the same time). This could perhaps highlight some kind of _tension_ in them.
- Same file `:3062`: ``Interesting! Now `index.ts` doesn't appear on both Inbound and Outbound dependencies columns.`` The clone indicator was not raised again in this scope. I am not sure the change was intended.

**A3. Lines on the Circuit Board: kept behind the cards, then cut.**
- The owner endorsed the lines on 2025-12-03 (`AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-03/2025-12-03.md:674`) and was undecided on 2025-12-04 (`AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-04/2025-12-04.md:1742`: > I haven't't fully decided what I want to do with the connectivity mess just yet).
- Same file `:2826`: > I suggest that we skip drawing them altogether in that view and opt instead to just highlight the files that are related to it in much the same way we highlight the file itself.
- Settled, `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-06/2025-12-06.1.md:824`: > But even that was so noisy that we cut it in favor of highlighting related files with dependency-relationship-colored highlighting.

**A4. A colour for each kind of relationship: wanted, then removed.**
- 2025-12-04, `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-04/2025-12-04.md:43`: > We should make those pins appear meaningfully different, in the same way that we have made meaningfully different other types of connections and files with test-backing
- On 2025-12-06 the owner had to ask what the agent's red and gold lines meant (`AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-06/2025-12-06.1.md:1789`).
- 2025-12-07, `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-07/2025-12-07.3.md:336`: > We may wish to rethink the choice of having different line colors for different connection types, and should perhaps allow the colored badges on the public symbols themselves tell the story of the type of connection they hold. It is leaving us with too much visual noise to really handle cleanly by eye.
- Done, `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-08/2025-12-08.1.md:862`: > We might discuss a future where we can leverage those semantic colors in some other way on the connector (i.e. a special glow) but for now, we're trying to keep the connectors pretty uniform

**A5. Which colour means input: left to the agent, then fixed.**
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-03/2025-12-03.md:794`: > Remember: Input = left, Output = right. However you want to color code that (which is green versus which is blue) is A-okay by me, but stick to it: Input = left, Output = Right.
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-04/2025-12-04.md:116`: > This should help the eye easily understand that green (left) means in put and blue (right) means output, and that a single symbol can carry those two colors within it.
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-06/2025-12-06.1.md:1040`: > Every output becomes an input somewhere else, and so on.
- For pairing: today blue is "what an interface offers" and green "what uses it" (`AGENTS.md:68`). The words have changed from input and output.

**A6. Left and right: reversed by the owner, then made relative.**
- 2025-12-03: the agent recommended keeping dependents on the left (`AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-03/2025-12-03.md:733`). The owner answered at `:742`: > Uh, yes. Switch these. For sure. Inputs are left, outputs are right.
- Agents flipped the sides again three times on 2025-12-04 (`AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-04/2025-12-04.md:295`, `:327`, `:373`).
- On 2025-12-06 the owner said left, right and center might become relative (already mined, `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-06/2025-12-06.1.md:2061`).
- For pairing: "stick to it" against today's "a reader may mirror the picture" (`AGENTS.md:68`).

**A7. The detail panel as a Markdown renderer: "always", then the authored part only (a self-correction).**
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-07/2025-12-07.1.md:1101`, answering the agent's heading "The Detail Panel Becomes a Markdown Renderer": > As it should always have been.
- Same file `:1616`: > I haven't decided yet whether I prefer the new format or the old.
- Same file `:2002`: > Let's back up for just a second: one thing I notice right off the bat is that I really should have specified that "Detail Panel as a Markdown renderer" should primarily apply just to the **Authored Content** section of the Live Documentation. […] All that said, the fact that I can now see the descriptions and summaries on the public symbols, I'll readily admit that I'm pleased to have that information!
  This is also terse badges against full words (theme 2).

**A8. Sliders for tuning, against too many places to configure.**
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-05/2025-12-05.md:1827`: > hand me some checkboxes and sliders that I can use to tweak the visuals and try alternative combinations out with.
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-07/2025-12-07.2.md:1950`: > that's something always best done with the human eye and a slider.
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-06/2025-12-06.2.md:1465`: > my main point is that we have many bespoke places to configure things, and there really doesn't need to be that level of complexity based on what we're delivering.
- The panel fought the defaults (`AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-06/2025-12-06.1.md:1393`; `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-08/2025-12-08.1.md:665`).
- The defaults kept moving under the owner's eye:
  - Curves: `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-05/2025-12-05.md:2372`, then `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-06/2025-12-06.1.md:976`, then `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-08/2025-12-08.1.md:852`.
  - Dimming went from > a bit extreme. Let's soften (`AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-07/2025-12-07.2.md:1881`) to > Those really should be illegible at the symbol level (same file `:2402`), then to 0.4 and 0.4 (`AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-07/2025-12-07.3.md:980`), then to 0.5 and 0.1 (`AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-09/2025-12-09.1.md:737`).

**A9. "Don't let me make these calls" against "trust me".**
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-06/2025-12-06.1.md:1967`: > (I'm terrible at visualizations -- don't let me make these calls).
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-07/2025-12-07.2.md:1224`, overruling the agent's view that self-links need no special drawing: > Oh no, it would definitely need special rendering. Otherwise it's going to look like a disaster.
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-07/2025-12-07.3.md:890`: > you'll just have to trust me that providing visual intuition is worth the effort.
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-05/2025-12-05.md:4387`: > What I lack in image imagination, the LLMs of today lack in image analysis.

**A10. Duplicated code: a smell, then necessary.**
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-07/2025-12-07.2.md:844`: > Code duplication smells like architectural boundaries that were not drawn quite right.
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-06/2025-12-06.2.md:3595`, on the Explorer server reading source to find inheritance: > Terrifying and antithetical to the spirit of using MarkDown as the common source of truth.
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-09/2025-12-09.1.md:403`: > Some duplication is unfortunately necessary even in awesome codebases.
- For pairing: "a second implementation of one problem means the architecture is wrong" (`AGENTS.md`, design philosophy).

**A11. Our own workspace first, or every language whole.**
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-05/2025-12-05.md:1601`: > I'm much more interested, given our pristine-for-our-own-workspace implementation, in forging ahead to Phase 4 (yes, this skips phase 3 -- we will be missing the same valuable information on the polyglot artifacts of our workspace, but our typescript files should at least have this kind of intelligence available in them).
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-06/2025-12-06.2.md:2324` (already mined): "be holistic".
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-08/2025-12-08.2.md:1174`: > Worst case scenario, we can have "Asset-level intelligence" on certain languages for which no feasible path to symbol-to-symbol intelligence can be forged […] And for **every** language we want support in, we should be building out a serious suite of monoglot and polyglot fixtures, tests, and benchmarks!

**A12. A file-level line from a code file: an error, or an honest fallback.**
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-07/2025-12-07.1.md:2356`: > Why would we have anything outbound from a node that isn't from a public symbol (especially if it's an Implementation-archetyped Live Documentation file)?
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-08/2025-12-08.2.md:916`: > it's "intended" in the same way that a bright purple default texture is "intended" for 3D assets which fail to have their textures applied
- Same file `:1108`: > You have resolved the obvious rendering issue and traded for a subtle underlying logic/architecture issue […] Is Ruby simply a language in which we must accept Asset-Archetype-level visual semantics even though they are Implementation-Archetyped files?
- Then `:1174` (A11) accepts "Asset-level intelligence" as the worst case.

**A13. Markdown as the source of truth, and JSON that renders.**
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-05/2025-12-05.md:1040`: > Markdown is our lightweight AST that we're kind of building everything up from (i.e. our visualization layer).
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-06/2025-12-06.2.md:4160`: > that headless version which emits JSON really frankly _should_ be the source of truth for _rendering_ the Local Map view in the Explorer as well.
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-07/2025-12-07.1.md:304`: > I want the Live Documentation Explorer to be capable of working as a static site off of pure JSON data -- no node server required.
- Same file `:1035`: > why not just bundle the documentation -- the markdown -- as part of the deliverables for the static site export?
  The agent agreed at `:1045` ("The Live Doc *is* the canonical artifact.").

**A14. One at a time, against in parallel (authored sections).**
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-08/2025-12-08.2.md:1690`: > The context required to do the job right on **one** indicates a near-impossibility of a multi-edit being substantively valuable or correct. We do it right and we do it completely the first time.
- Same file `:1769`: > I see you trying to parallelize and it is the wrong course of action. Focus on getting one right, then move on to the next.
- The same correction came a day later (`AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-09/2025-12-09.2.md:1379`).
- For pairing, with doubt, since these were one agent's simultaneous edits rather than builders: "We are in the age of parallel builders" (`AGENTS.md:44`, the owner on 2026-11-19).

## B. Strong single statements

**What it is and who it is for**
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-03/2025-12-03.md:1143`: > The Circuit Board cares about the file system. The Local Map cares about the inputs and outputs of Symbols. The Force Graph cares about the overall emergent visible architecture of the software in whole. The 3 visualizations are complementary and all necessary. All distinct.
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-06/2025-12-06.2.md:1465`: > We want truth: directory-level truth at the Circuit Board, Symbol-level truth at the Local Map, and workspace-wide emergent structural truth in the Force Graph
- Same file `:1560`: > Omnisearch should always be top and center. Your userbase is potentially pretty accustomed to VS Code.
  Compare the colleagues in requirements, QA and compliance (already mined, `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-05/2025-12-05.md:3691`).
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-08/2025-12-08.2.md:1171`: > The software we "sell" (it's open source, MIT licensed, totally free to use and change and do whatever you want with it) is genuine polyglot workspace-wide intelligence, such that any arbitrary change can confidently have known what other files might be impacted. The idea is that we take the entire _public_ programmatic surface of a workspace of files and convert it into MarkDown
- Already mined: the Explorer has "no more and no less information" than the Live Docs (`AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-06/2025-12-06.2.md:2324`); folders that are not code (`AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-08/2025-12-08.2.md:292`).

**Honesty and what is hidden**
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-07/2025-12-07.3.md:136`: > Internals are still interesting even if they are not visible to us -- the amount of code falling into a black hole is worth knowing, visually, intuitively.
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-09/2025-12-09.2.md:259`: > We don't have visibility into files not in the workspace. That's acceptable.
- Same file `:263`: > Showing broken links would be incredibly useful, and something that our Explorer doesn't do!
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-03/2025-12-03.md:984`, on the Local Map losing its directory boxes: > you threw out the directories. I honestly think that's smart. An audio engineer will tell you that it's far better EQ practice to trim what you don't need versus boost what you like.

**Text**
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-02/2025-12-02.md:199`: > I can understand some amount of text resizing/truncation to handle highly zoomed-out/zoomed-in scenarios
  For pairing with "Never shrink text to make room" (`AGENTS.md`).

**Authored words and how much a person writes**
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-08/2025-12-08.2.md:1769`: > Asking our users to do this is nontrivial, and we need to show a best-practices example of having done this thoughtfully, correctly, and completely.
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-07/2025-12-07.2.md:1184`: > Why is self-reference not a feature of the Live Documentation MarkDown **itself**?

**Local, static, hosted** (absent from the sharing report)
- Teams smart card and GitHub Pages (already mined, `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-07/2025-12-07.1.md:304`). A hosted showcase where users "enter public repos" (already mined, same file `:1035`).
- Same file `:2004`: > **If a MarkDown link in an Authored Content section points to a file inside the workspace but _outside_ the Live Documentation files, we must create a hyperlink using a configured code repository URL prefix (static site mode) or open the file in VS Code (server mode)**.

**The owner and the agent**
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-01/2025-12-01.md:297`: > If you bump into any true blockers or fork-in-the-road decisions that you need a PM's (my) attention on, go ahead and stop and let me know.
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-06/2025-12-06.2.md:420`, on the Copilot instructions: > That file is nearly 100% human authored, and every line has a thought-out purpose.
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-08/2025-12-08.1.md:862`: > Every change happens by your hand, and development continues linearly with only us for maximum auditability.
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-07/2025-12-07.3.md:1068`: > It's only us in this repo. Every mess is our mess, made by us. […] we are still early enough that every commit flies straight into main.
  For pairing with today's day branches.
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-01/2025-12-01.md:782`, the owner on their own waffling: ``We've just waffled back and forth on `workspace:*`.``

**Doing it whole, and when to stop**
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-09/2025-12-09.1.md:407`, on a light theme: > it's an extra. We can worry about that in a commit forward **unless the principle of doing it right, once** hits you hard here
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-03/2025-12-03.md:1117`: > Let's try to get ourselves to "readable" and commit -- then we can worry about enhancements to it
- `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-09/2025-12-09.1.md:795`, on making a click stick: > It also vastly improves our mobile compatibility.

## C. Questions that returned

- **What a click does.**
  - `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-04/2025-12-04.md:266`: > I'm not totally confident that any click should cause automatic zooming (but I could be argued into a reasonable default zoom on node click).
  - `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-05/2025-12-05.md:1813`: > I don't know if I love this behavior […] I think that a single click should focus the sidebar to the clicked element and a double click should recenter the view within the perspective of the selected node.
  - The click on a directory came back as a work item on 2025-12-06 (`AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-06/2025-12-06.2.md:1355`).
  - Pins, 2025-12-09 (`AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-09/2025-12-09.1.md:1056`): > (but am not sure whether I want a click _anywhere_ else to free the pin -- we still have click-and-drag navigation
- **Lines above the cards and below the pins.** Asked all day on 2025-12-04, and again at `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-05/2025-12-05.md:3840` and `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-06/2025-12-06.1.md:824` (> I feel like I've been really unambiguous). The history was searched on 2025-12-07 (`AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-07/2025-12-07.2.md:303`).
- **The pins for a whole file.**
  - `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-05/2025-12-05.md:3842`: > What might the utility be of retaining the generic node-level input and output pins? […] That's a genuine question.
  - Asked again at `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-06/2025-12-06.1.md:1144`. Whether assets get an "Internals" row: > Man, I'm torn. (same file `:1195`).
  - The output pin was removed from code files (`AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-06/2025-12-06.2.md:2848`), and the question came back as A12.
- **Where the controls live.** Drop the left sidebar for three buttons over the view (`AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-05/2025-12-05.md:1813`), then move the options into the left sidebar (`AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-06/2025-12-06.2.md:1465`).
- **Keep the barrel file?** (A1, `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-06/2025-12-06.3.md:856`.) The owner gave no answer in this scope.

## D. Tensions not in the list of themes

1. **The product writing into the person's source code.**
   - `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-05/2025-12-05.md:1548`: > or whether our software could provide it for free, **then** generate the proper docstring via our docstring bridging mechanism over into the actual function!
   - Same file `:1601`: annotations > to _collect_ those type references from languages where inferring those "types" is more dubious.
   - Pair these with today's "code read as text and never run" and "an unannotated codebase".
2. **The Explorer as a place to write.** `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-07/2025-12-07.1.md:304`: > It would make writing changes _from_ the Explorer _to_ the documentation files more difficult
3. **Public surface only, against wanting to see inside.** The product reads only the public surface (B, `:1171`), and "Internals" is a "black box" (`AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-05/2025-12-05.md:3555`). Yet the owner wants to see what flows into it (B, `:136`). They also wonder whether a C# class (`AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-06/2025-12-06.2.md:3344`) or a CSS file (`AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-09/2025-12-09.1.md:403`) deserves nodes or symbols of its own. What counts as a node or a symbol is not settled for each language.
4. **Code shaped for the agent's editing tool.**
   - Files over 1000 lines are split because the edit tool fails on them (`AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-04/2025-12-04.md:747`; `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-06/2025-12-06.3.md:281`).
   - Modules are sized by > can that module be improved independently? (`AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-08/2025-12-08.1.md:251`).
   - The tool's limits shape the architecture.
5. **A picture with a story built in.** The "French Corset" self-loop is meant to call up a film scene and "self-constriction" (`AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-07/2025-12-07.2.md:240`, `:1224`), so that a codebase with more such loops will "look different _at first glance_". That may sit against "nothing grades itself". I am not sure: the owner frames it as showing, not judging.
6. **The owner as the first user.** The visualizations are "so powerful and useful to me" (already mined, `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-05/2025-12-05.md:1827`), and every default is set by the owner's eye on this repository (A8). Whether those defaults suit others is never asked.
7. **The owner was already checking for contradictions across documents.** `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-07/2025-12-07.1.md:458`: > ensure that we're not inadvertently declaring our intention to do two opposing things within the context of our #file:layer-1 #file:layer-2 and #file:001-link-aware-diagnostics docs, cumulatively.

## Not covered

- Agent replies outside the listed lines. The pasted chat at `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-02/2025-12-02.md:1` and the NotebookLM audit at `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-06/2025-12-06.2.md:318` were only skimmed.
- Where an LLM may be used inside the product: the owner says nothing on it in this period. The remarks about LLMs all concern the agents' image analysis.
- Extension against CLI: barely touched. Only `:2004` (B) separates server mode from static mode.
- What became of A1, A2, A7 and section C after 2025-12-09.
