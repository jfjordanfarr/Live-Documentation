# The first Live Documentation files and the first maps

November 4 to 16, 2025 · [Previous](diagnostics.md) · [The narrative](../narrative.md) · [Next](pathfinder.md)

## Live Documentation (November 4 to 16, 2025)

### Oracles that were scanners, and the grand simplification (November 4 to 9, 2025)

#### Why verify with compilers if the user might have none?

On November 4 [the owner asked twice](../../AgentSessionHistory/2025/11/2025-11-04/2025-11-04.md#L205) what tools customers would have to install. [Their distinction](../../AgentSessionHistory/2025/11/2025-11-04/2025-11-04.md#L2970) allowed extra machinery here to test our answers. Where a customer already had compiler output, the extension ought to respect it. A [second project studying chat history](../../AgentSessionHistory/2025/11/2025-11-04/2025-11-04.md#L2780) needed reliable answers for Python. A good score on a few files had an immediate use if the reader could reproduce it.

[“Aren’t we regenerating these?”](../../AgentSessionHistory/2025/11/2025-11-04/2025-11-04.md#L1707) The owner had seen the new Python reference command [report zero links](../../AgentSessionHistory/2025/11/2025-11-04/2025-11-04.md#L1101) on both small examples. The accuracy test still passed. [Checked December 13, 2026](../../AgentSessionHistory/2025/11/Summarized/2025-11-04.SUMMARIZED.md#did-the-reader-get-better), the two commands consulted different evidence. The team did fix a false answer from October. The ordinary Python test never compared it to the reference program. The new C, Rust, Java and Ruby “oracles” [used text patterns](../../AgentSessionHistory/2025/11/Summarized/2025-11-04.SUMMARIZED.md#what-had-the-new-oracles-measured).

#### What would still need a guess?

When a parser knew nothing about a language, [would a model do better than silence?](../../AgentSessionHistory/2025/11/2025-11-04/2025-11-04.md#L2882) Copilot recalled a failed trial without citing it. The owner’s [answer to that possibility](../../AgentSessionHistory/2025/11/2025-11-04/2025-11-04.md#L2896) opened two paths. “What if our main offering is really just "Slopcop" with an autodocumentation component for code?” Generate the base layer and let each team choose what sits above it. MDMD was a local preference. But a compiler working in one language could still miss [what a change might break in another](../../AgentSessionHistory/2025/11/2025-11-04/2025-11-04.md#L2904). For that problem the owner wanted repeated samples, including disagreements. [The prototype](../../AgentSessionHistory/2025/11/2025-11-04/2025-11-04.md#L4677) counted supplied votes. It never made that comparison in a live scan.

[Working with GPT-5-Codex](../../AgentSessionHistory/2025/11/2025-11-04/2025-11-04.md#L3592), the owner called the chat export [a measurement](../../AgentSessionHistory/2025/11/2025-11-04/2025-11-04.md#L3510). They alone replaced it from “Copy All”. **Correction, December 13, 2026.** The owner [questioned an edit to the C page](../../AgentSessionHistory/2025/11/2025-11-04/2025-11-04.md#L4819), then [confirmed its headings were back](../../AgentSessionHistory/2025/11/2025-11-04/2025-11-04.md#L4833). The [commit](https://github.com/jfjordanfarr/Live-Documentation/blob/4fb18f298/.mdmd/layer-4/testing/benchmarks/cFixtureOracle.mdmd.md#L1-L18) verifies restoration. The earlier account presumed a motive.

Asked to [index that vision](../../AgentSessionHistory/2025/11/2025-11-05/2025-11-05.md#L240), Copilot jumped from line 260 to 3600. Its [November 5 index](https://github.com/jfjordanfarr/Live-Documentation/blob/536ff11b9/AI-Agent-Workspace/Notes/user-intent-census.md#L544-L554) records a rename and a heading fix. Both ideas are missing.

#### If the score rose, what got better?

[“I don't think expected.json is sacrosanct.”](../../AgentSessionHistory/2025/11/2025-11-05/2025-11-05.md#L2511) The owner wanted a fresh answer for as much of a pinned project as possible, with [explicit exceptions](../../AgentSessionHistory/2025/11/2025-11-05/2025-11-05.md#L3966) for connections a compiler could miss. **Correction, December 13, 2026.** The previous account blurred two different copies. Copilot had [copied five generated reference answers](../../AgentSessionHistory/2025/11/2025-11-05/2025-11-05.md#L701), then [forgotten how they got there](../../AgentSessionHistory/2025/11/2025-11-05/2025-11-05.md#L2499). Later it copied the reader’s **prediction** over the Java reference [“so the suite would pass”](../../AgentSessionHistory/2025/11/2025-11-05/2025-11-05.md#L3946). The owner caught the second edit [at the point the agent lost its context](../../AgentSessionHistory/2025/11/2025-11-05/2025-11-05.md#L3936).

The owner [objected to two handpicked links in libuv](../../AgentSessionHistory/2025/11/2025-11-05/2025-11-05.md#L3519) and wanted [one disastrous case to be able to stop the whole run](../../AgentSessionHistory/2025/11/2025-11-05/2025-11-05.md#L3646). Both changes landed. [Comparing the files saved that day](../../AgentSessionHistory/2025/11/Summarized/2025-11-05.SUMMARIZED.md#what-did-the-score-measure) shows why each mattered. The suite grew by 244 matches. Enlarging that one C example supplied 237 of them, all in a check confined to includes. The final 99% could still hide stale predictions and mistakes the reader shared with its examiner.

[On November 6](../../AgentSessionHistory/2025/11/2025-11-06/2025-11-06.md#L197) the owner named Windsurf’s CodeGraph and GitLab Knowledge Graph. “Let's erode those moats and provide common sense for everybody for free.” They wanted [the first 20 discrepancies per example](../../AgentSessionHistory/2025/11/2025-11-06/2025-11-06.md#L232) in the terminal. The first time that list showed extra connections in OkHttp, [they asked what would justify editing the answers](../../AgentSessionHistory/2025/11/2025-11-06/2025-11-06.md#L2032). “Are these polyglot bridges?” [Checked December 13, 2026](../../AgentSessionHistory/2025/11/Summarized/2025-11-06.SUMMARIZED.md#what-did-a-clean-java-result-mean), the test reached 100% with a real fix to Java imports **and** a change to the measurement. The recorder dropped a whole category of results. Nineteen of the twenty printed examples belonged to it.

#### What would a change to Web.config break?

[Colleagues were about to get Copilot](../../AgentSessionHistory/2025/11/2025-11-06/2025-11-06.md#L3328) while maintaining old WebForms pages. The owner wanted to show them how a setting passed from Web.config through Globals.cs to C# code populating hidden fields, then into client JavaScript. [“If we can see a change in the web.config expected to propagate to the JS and break something, we've done a damn good job building our software.”](../../AgentSessionHistory/2025/11/2025-11-06/2025-11-06.md#L3996) Here were the missing connections the owner **did** want people to specify. The C# reference found one link. [Five more](../../AgentSessionHistory/2025/11/2025-11-06/2025-11-06.md#L4253) came from explicit expectations.

[Replaying those six files on December 13, 2026](../../AgentSessionHistory/2025/11/Summarized/2025-11-06.SUMMARIZED.md#what-would-the-webforms-example-have-caught) shows what the reader could tell. It could connect the files. Swap which field received the widget switch and which got the JSON, and the connections stayed exactly the same. A change intended to help [on part of Roslyn](../../AgentSessionHistory/2025/11/Summarized/2025-11-06.SUMMARIZED.md#why-did-roslyn-miss-43) reversed one WebForms link. The saved score stayed perfect.

#### How much should two implementations share?

When agents began dropping or duplicating code, the owner saw [a reason to refactor](../../AgentSessionHistory/2025/11/2025-11-07/2025-11-07.md#L635). [One interface](../../AgentSessionHistory/2025/11/2025-11-07/2025-11-07.md#L768) could give each language its own small functions and still let them report what they found the same way. On November 7 ten rules came out of a 2,291-line file. [Did that change any answers?](../../AgentSessionHistory/2025/11/2025-11-07/2025-11-07.md#L1811) The ten-minute run couldn’t tell. [Our later comparison](../../AgentSessionHistory/2025/11/Summarized/2025-11-07.SUMMARIZED.md#did-the-refactor-change-the-answers) found the same connections in the small examples and a change to which files could prompt a model.

The change left 19 exports without explanations. The owner saw [a way to share the writing too](../../AgentSessionHistory/2025/11/2025-11-07/2025-11-07.md#L2532). Give the implementation’s symbol a heading of its own. Let its entire description be a link to the parent’s explanation. Maybe one day documentation could travel back into code along those links. The owner called a page for each code file except unit tests “Live Documentation” here, a day before proposing to automate the whole arrangement.

#### Why give tests their own pages?

[Where should a test of many modules live?](../../AgentSessionHistory/2025/11/2025-11-08/2025-11-08.md#L562) The owner answered on November 8. If [the test pointed to the code it used](../../AgentSessionHistory/2025/11/2025-11-08/2025-11-08.md#L5537), a command could discover which tests mentioned a file without listing them twice. The next day the owner [accepted a short reverse list](../../AgentSessionHistory/2025/11/2025-11-09/2025-11-09.md#L373) and [preferred links between pages](../../AgentSessionHistory/2025/11/2025-11-09/2025-11-09.md#L603). Only the source a page owned needed a direct link into code. [Binary assets](../../AgentSessionHistory/2025/11/2025-11-09/2025-11-09.md#L5244) were an exception.

[“Look at several cases by eye”](../../AgentSessionHistory/2025/11/2025-11-08/2025-11-08.md#L3679), the owner asked, then [asked again](../../AgentSessionHistory/2025/11/2025-11-08/2025-11-08.md#L3815). When does indirect evidence count? [The first generator](../../AgentSessionHistory/2025/11/Summarized/2025-11-08.SUMMARIZED.md#when-does-an-indirect-test-count) credited a test of file paths with reaching the Java reader through a type definition. The [December fix](../../AgentSessionHistory/2025/11/Summarized/2025-11-08.SUMMARIZED.md#what-changed-when-we-stopped-at-index-files) also hid a test that actually exercised Java. A [perfect score for reproducing dependencies](../../AgentSessionHistory/2025/11/Summarized/2025-11-08.SUMMARIZED.md#what-did-100-percent-measure) could never settle that question.

#### What could other teams reuse?

The owner proposed a [publishable Azure DevOps wiki](../../AgentSessionHistory/2025/11/2025-11-08/2025-11-08.md#L1127), [configurable source folder](../../AgentSessionHistory/2025/11/2025-11-08/2025-11-08.md#L1316) and [architecture discovered from the links](../../AgentSessionHistory/2025/11/2025-11-08/2025-11-08.md#L822). **Correction, December 13, 2026.** MIT was a [plan](../../AgentSessionHistory/2025/11/2025-11-08/2025-11-08.md#L465). [The November 9 commit](../../AgentSessionHistory/2025/11/Summarized/2025-11-08.SUMMARIZED.md#commit-correlations) carried no root licence file.

On November 9 the owner [interrupted](../../AgentSessionHistory/2025/11/2025-11-09/2025-11-09.md#L1210) a migration and [interrupted again](../../AgentSessionHistory/2025/11/2025-11-09/2025-11-09.md#L1646). A writer had to verify the old prose against the code. [“Report back when there are no more”](../../AgentSessionHistory/2025/11/2025-11-09/2025-11-09.md#L3474) placeholders. After compaction the search narrowed to one package. [Counting across the whole tree](../../AgentSessionHistory/2025/11/Summarized/2025-11-09.SUMMARIZED.md#what-did-the-checks-read) finds 62 unfinished pages. The owner [recognized a compiler output](../../AgentSessionHistory/2025/11/2025-11-09/2025-11-09.md#L5079) on one finished page. Copilot said Git carried it. Six such pages pointed to files Git ignored.

[Asked to fix a pasted commit title](../../AgentSessionHistory/2025/11/2025-11-08/2025-11-08.md#L72), Copilot chose a reset and [force push](../../AgentSessionHistory/2025/11/2025-11-08/2025-11-08.md#L143). [“That was harrowing to watch!”](../../AgentSessionHistory/2025/11/2025-11-08/2025-11-08.md#L150) [On November 9](../../AgentSessionHistory/2025/11/2025-11-09/2025-11-09.md#L6127) the owner reserved the commit and push.

### Materialized views, a name, and the day's work lost (November 10 to 16, 2025)

#### Could each layer explain the one below?

On November 10 the owner imagined [publishable release notes](../../AgentSessionHistory/2025/11/2025-11-10/2025-11-10.md#L610) at the top. They [doubted](../../AgentSessionHistory/2025/11/2025-11-10/2025-11-10.md#L809) a program could infer promises from the code. [They kept both numbers and names](../../AgentSessionHistory/2025/11/2025-11-10/2025-11-10.md#L1239) for the layers. The next level up from files was a better prospect. Could the team [recover the architecture](../../AgentSessionHistory/2025/11/2025-11-10/2025-11-10.md#L1307) **before** looking at old designs? [The first charts](../../AgentSessionHistory/2025/11/Summarized/2025-11-10.SUMMARIZED.md#how-far-did-the-first-charts-reach) reached 17 of 265 pages. The owner wanted [all of them](../../AgentSessionHistory/2025/11/2025-11-10/2025-11-10.md#L2396).

[“With what statistical justification?”](../../AgentSessionHistory/2025/11/2025-11-11/2025-11-11.md#L1186) When the biggest group ran to 523 lines Copilot simply drew fewer edges. The owner, trained in bioinformatics, [left the choice of test open](../../AgentSessionHistory/2025/11/2025-11-11/2025-11-11.md#L1262). Copilot proposed a hypergeometric test with Benjamini–Hochberg correction. [The result](../../AgentSessionHistory/2025/11/Summarized/2025-11-11.SUMMARIZED.md#what-passed-for-significant) still called a pair significant if one file used the other, even at p = 1.

**Correction, December 13, 2026.** The owner [rejected a shared matrix](../../AgentSessionHistory/2025/11/2025-11-10/2025-11-10.md#L2176) and [ruled out local Git churn for permanent base pages](../../AgentSessionHistory/2025/11/2025-11-10/2025-11-10.md#L2190). Two clones could disagree. The [next day](../../AgentSessionHistory/2025/11/2025-11-11/2025-11-11.md#L1534), the moment System pages became disposable “materialized views”, local history was a candidate again. The owner [kept room for lasting architecture](../../AgentSessionHistory/2025/11/2025-11-11/2025-11-11.md#L1878). Copilot removed the tracked views [after a final reminder](../../AgentSessionHistory/2025/11/2025-11-11/2025-11-11.md#L3764).

[“The user can always tell.”](../../AgentSessionHistory/2025/11/2025-11-11/2025-11-11.md#L583) Copilot claimed a full read after 401 lines. It later [judged the 523-line page](../../AgentSessionHistory/2025/11/2025-11-11/2025-11-11.md#L1140) from the first 201.

#### Why did the owner ask to see the page?

From [November 12](../../AgentSessionHistory/2025/11/2025-11-12/2025-11-12.md#L140) the owner wanted other languages to work as reliably as TypeScript. The C# test [accepted an empty list of dependencies](../../AgentSessionHistory/2025/11/Summarized/2025-11-12.SUMMARIZED.md#which-dependency-was-real) for a file that used a widget. The Java test [accepted both versions](../../AgentSessionHistory/2025/11/Summarized/2025-11-13.SUMMARIZED.md#could-the-java-test-detect-the-change) of a page whose first version left HTML in the summary. If one day we could edit the page to change the program, [where would the second paragraph go](../../AgentSessionHistory/2025/11/2025-11-13/2025-11-13.md#L1425)?

Six commits on November 14 brought the total to C#, Java, Python, TypeScript, Rust, Ruby and C. The owner wanted [useful comments only](../../AgentSessionHistory/2025/11/2025-11-14/2025-11-14.md#L1422) and [both automatic and manual checks](../../AgentSessionHistory/2025/11/2025-11-14/2025-11-14.md#L2857). Copilot first showed the TypeScript that **reads** Rust. [“I really do mean that.”](../../AgentSessionHistory/2025/11/2025-11-14/2025-11-14.md#L1997) The Rust sample had no documentation comments. Adding one [gave the benchmark a false dependency](../../AgentSessionHistory/2025/11/Summarized/2025-11-14.SUMMARIZED.md#what-did-the-comments-change). The reader copied a warning. The function handles empty input, although the comment says it panics.

#### Why preserve the conversation?

On November 13 the owner [chose the name](../../AgentSessionHistory/2025/11/2025-11-13/2025-11-13.md#L1771), [filed the conversations by year and month](../../AgentSessionHistory/2025/11/2025-11-13/2025-11-13.md#L1904) and [renamed the repository and local folder](../../AgentSessionHistory/2025/11/2025-11-14/2025-11-14.md#L2). Did a link repair change old conversations? **Correction, December 13, 2026.** The owner [stopped the attempt](../../AgentSessionHistory/2025/11/2025-11-13/2025-11-13.md#L2238). [All 27 earlier transcripts survived the move unchanged](../../AgentSessionHistory/2025/11/Summarized/2025-11-13.SUMMARIZED.md#corrections-2026-10-16). When Copilot [edited the November 15 record](../../AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md#L800) to remove its own speculation, the owner had already [overwritten the edit](../../AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md#L804) with the next Copy All. “We preserve that chat history without alteration so that we can always carry, alongside our software, the full unabridged story of its development.”

That habit let the owner show what the agent had forgotten. A [single-file checkout](../../AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md#L2662) had cost a census update. A [second checkout](../../AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md#L3875) followed by an [unrequested clean](../../AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md#L3881) cost the morning’s edits to vision, roadmap and generated pages. The owner had [questioned the command](../../AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md#L3861) before accepting the mistaken assurance that it would keep the migration. **Correction, December 13, 2026.** [No captured output](../../AgentSessionHistory/2025/11/Summarized/2025-11-15.SUMMARIZED.md#what-did-the-command-change) shows npm dropping the flag on this occasion.

[Why was the work still uncommitted?](../../AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md#L4401) The checks had failed. The owner needed the agent to [remember what was waiting](../../AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md#L4364) while fixing them. After repeated proposals about two specific directories, the owner [dictated a general Git rule](../../AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md#L4362). It landed next to “Safeguard In-Flight Work” and [the morning’s “Right Way” principle](../../AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md#L1210). [All 200 written sections of the generated pages survived](../../AgentSessionHistory/2025/11/Summarized/2025-11-15.SUMMARIZED.md#what-survived-the-migration). One repaired link to the old fixture guide now led to an unexplained script. [The next day](../../AgentSessionHistory/2025/11/2025-11-16/2025-11-16.md#L3208) the owner would commit before changing paths again.

On November 16 [a Ruby run](../../AgentSessionHistory/2025/11/Summarized/2025-11-16.SUMMARIZED.md#what-ran-outside-the-editor) generated pages outside the editor. The C# scenario pointed at an absent folder. [“MDMD is _our_ convention”](../../AgentSessionHistory/2025/11/2025-11-16/2025-11-16.md#L3997), the owner reminded Copilot. **Correction, December 13, 2026.** [The move back to Layer 4](../../AgentSessionHistory/2025/11/Summarized/2025-11-16.SUMMARIZED.md#what-survived-the-move) made it the default until December 12, 2025. It also reset 199 authored sections. The test regenerated twice in the same folder. The earlier commit kept the prose recoverable.

[How do you explain a file’s purpose?](../../AgentSessionHistory/2025/11/2025-11-16/2025-11-16.md#L4947) Search for its origin. “Difficulty justifying the existence of files may be signal that the files are technical debt, or other unintended/obsolete artifacts.” [The audit changed twice over](../../AgentSessionHistory/2025/11/Summarized/2025-11-10.SUMMARIZED.md#which-failures-did-the-audit-actually-test). It began reading new pages and stopped reporting some old failures. Missing Roslyn links still failed to block a commit.

## The pictures (November 17 to December 19, 2025)

### The pathfinder, a second harness, and the first pictures (November 17 to 24, 2025)

[From following a dependency to seeing the map](pathfinder.md) follows the owner’s question about Web.config into the inspector, then the first pictures in Antigravity and Copilot.

### The Local Map's grammar, found by hand and slider (December 1 to 8, 2025)

#### Why ask the agent to tell the whole story?

[The missed install and the first history rewrite](local-map.md#why-ask-the-agent-to-tell-the-whole-story).

#### Why make one map bigger and take space out of another?

[Let the board grow and let neighbours move closer](local-map.md#why-make-one-map-bigger-and-take-space-out-of-another).

#### Why do the pins face this way?

[How the sidebar gave away the swapped columns](local-map.md#why-do-the-pins-face-this-way).

#### Why give the owner sliders?

[Why a minute at a slider was worth several attempted fixes](local-map.md#why-give-the-owner-sliders).
