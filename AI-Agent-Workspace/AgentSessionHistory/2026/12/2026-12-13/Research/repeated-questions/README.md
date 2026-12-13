# What prompts a return to the chats?

December 13, 2026 · [The question](../../2026-12-13.1.record.md#turn-1) · [All 156 examples](#owner-turns)

The most frequent question in this selection is **why does this file exist?** It comes up when writing a description and when considering deletion. The next question is often **what happened the last time we tried the obvious fix?** The archive can settle the first while the second still needs an experiment.

Since September the pattern has changed. **What did we learn about using the map?** and **what does the owner expect the team to do independently?** recur on eight dev days each. December 12 alone accounts for eight of the sixteen recent requests about working together. Leave that day out and maps and collaboration each have eight turns on seven days. A link someone else can use comes up on five recent days in its own right.

| Primary reason for looking back | Turns | Dev days | Through April 1 | From September 26 | Of those, December 12 |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Why a file or method exists, what to keep or describe](#file-purpose) | 31 | 21 | 28 | 3 | 0 |
| [What a reader should detect and what would prove it](#reader-accuracy) | 29 | 20 | 29 | 0 | 0 |
| [Product intent, terminology and authored documentation](#intent-and-language) | 29 | 18 | 26 | 3 | 0 |
| [How the Explorer should behave](#using-the-map) | 27 | 19 | 14 | 13 | 5 |
| [Working together, judgment and forgotten questions](#working-together) | 20 | 12 | 4 | 16 | 8 |
| [Verification, regressions and preparing a commit](#verification) | 14 | 11 | 14 | 0 | 0 |
| [What travels with a link or a copy](#sharing) | 6 | 6 | 1 | 5 | 1 |
| **Total** | **156** | **75** | **116** | **40** | **14** |

The counts measure how often someone asked to recover earlier work. The December 12 team [changed what the scanner remembers about named clients](../../../2026-12-12/Probes/path-choices/README.md#what-changed-underneath-the-wire). The request that led there was about teaching a colleague with one link. A count of scanner work would tell a different story.

## Where looking back pays

- **File purpose.** [December 8, 2025](../../../../../2025/12/2025-12-08/2025-12-08.2.md#L1685) required the originating conversation, source and complete Live Doc together. [March 23](../../../../../2026/03/2026-03-23/2026-03-23.2.md#L907) stopped a shortcut. [October 8](../../../../../2026/10/2026-10-08/2026-10-08.1.record.md#turn-5) explains why doing the writing first can expose code that has no reason to stay. [December 8, 2026](../../../2026-12-08/2026-12-08.1.record.md#turn-7) puts the explanation in a top-level comment. The reason survived the change of format.
- **Evidence.** For a file that re-exports other files’ symbols, [who decided to keep it?](../../../../../2025/12/2025-12-10/2025-12-10.1.md#L1732) became [what did it cost?](../../../../../2025/12/2025-12-18/2025-12-18.5.md#L282) and [what happens if we remove it?](../../../../../2026/01/2026-01-17/2026-01-17.1.md#L1628) Follow the [original warning about Internals](../../../../../2025/12/2025-12-16/2025-12-16.1.md#L2246) through [November’s distinction between a whole file and unspecified involvement](../../../../../2026/11/2026-11-18/2026-11-18.1.record.md#L3436). It explains why [today’s payment example](../../Probes/lookup/README.md) needs the source to separate two methods.
- **Earlier failures.** On January 30 the owner [asked what stripping strings as well as comments had done](../../../../../2026/01/2026-01-30/2026-01-30.1.md#L803), then [pointed out that the search missed a drop in accuracy](../../../../../2026/01/2026-01-30/2026-01-30.1.md#L949). Reproduce the loss with an independent comparison. The same pattern appears in [last passing checks](../../../../../2025/12/2025-12-07/2025-12-07.3.md#L1161) and [intermittent failures](../../../../../2026/01/2026-01-06/2026-01-06.1.md#L1269).
- **A familiar name can change meaning.** A [March membrane](../../../../../2026/03/2026-03-24/2026-03-24.1.md#L3587) enclosed a directory. [The map survived its old name](../../../2026-12-10/2026-12-10.1.record.md#L975). In [December’s 3D study](../../../2026-12-12/2026-12-12.1.record.md#turn-44), a skin can enclose a different group. Check the membership before reusing an old rule. A related repeat is [removing the panel in November](../../../../../2026/11/2026-11-03/2026-11-03.1.record.md#turn-9) and [where to put its evidence in December](../../../2026-12-12/2026-12-12.1.record.md#turn-30).
- **Send a view.** [March 30](../../../../../2026/03/2026-03-30/2026-03-30.1.md#L2434) asked about refresh. [November 29](../../../../../2026/11/2026-11-29/2026-11-29.1.record.md#L835) asked who chooses what the recipient inherits. [December 12](../../../2026-12-12/2026-12-12.1.record.md#turn-26) asked how to explain a complex system with one path. Reopen what the recipient sends back and see which evidence is still in sight.
- **Judgment.** Pair [“stop generating implementations”](../../../../../2026/01/2026-01-27/2026-01-27.2.md#L3108) with [“how is this a fork?”](../../../2026-12-08/2026-12-08.1.record.md#turn-6). One protects an open choice. The other rejects reopening a settled one. The same applies to [“humanlike”](../../../2026-12-12/2026-12-12.1.record.md#turn-7). The first search missed the [more recent instructions for giving visitors ordinary tasks](../../../2026-12-12/2026-12-12.1.record.md#turn-8).

**A limit on the method.** [A brownfield project’s existing documentation](../../../../../2026/01/2026-01-06/2026-01-06.1.md#L4461) was a new question. And just 21 minutes after [asking for the reasons behind files due for deletion](../../../../../2026/09/2026-09-26/2026-09-26.1.md#L636), the owner [warned against treating recovered certainty as current policy](../../../../../2026/09/2026-09-26/2026-09-26.1.md#L654). For a recurring question, take the original prompt, the next correction and one present example to the decision.

## How to read the counts

The Historian searched owner text across the archive from October 2025 through the close of the December 12, 2026 dev day. The root checked the locators against the archive, recomputed counts and reviewed original passages. This is a hand-selected set. Other requests may exist. Captures and phrasing vary across periods.

The [November extractor](../../../../../2026/11/2026-11-22/Probes/design-philosophy-reading/extract-owner-messages.mjs) returned 3,881 blocks through that cutoff. The Historian checked missing turn headings and supplemented 87 blocks, including labels beginning with Received, attachments before fences and owner text recorded as Markdown blockquotes. Search terms included archaeology, archaelogy, history mining, searching chats, earlier discussions, what was tried or rejected, and direct requests to the historian. Check who spoke and separate their own words from quotations. No double counting an export alongside a maintained record.

Count a request, invitation or corrective follow-up to recover specific earlier work once per owner turn. A repeated request made afresh counts. Pasted copies, routine startup, agent suggestions, a Git-only lookup and the product’s History feature do not. Assign one primary question even where several overlap. For example, [December 10 Turn 5](../../../2026-12-10/2026-12-10.1.record.md#turn-5) covers card descriptions and opening multiple scans as well as sharing. This coding puts it in sharing. Group by the date of the archive directory, including work after midnight and multiple sessions on one day. Dates overlap across subjects. The first period covers 58 distinct dates with examples, the second 17.

## Owner turns

Each link below counts once and goes to the owner block or its enclosing turn. The early sessions use line numbers. The archive also contains the responses and subsequent corrections. Follow those before carrying an idea forward.

### File purpose

2025-10 · [29 line 4534](../../../../../2025/10/2025-10-29/2025-10-29.md#L4534)

2025-11 · [16 line 4947](../../../../../2025/11/2025-11-16/2025-11-16.md#L4947) · [16 line 5213](../../../../../2025/11/2025-11-16/2025-11-16.md#L5213) · [19 line 1155](../../../../../2025/11/2025-11-19/2025-11-19.md#L1155)

2025-12 · [01 line 188](../../../../../2025/12/2025-12-01/2025-12-01.md#L188) · [08.2 line 1570](../../../../../2025/12/2025-12-08/2025-12-08.2.md#L1570) · [08.2 line 1685](../../../../../2025/12/2025-12-08/2025-12-08.2.md#L1685) · [09.2 line 1193](../../../../../2025/12/2025-12-09/2025-12-09.2.md#L1193) · [09.2 line 1379](../../../../../2025/12/2025-12-09/2025-12-09.2.md#L1379) · [14.1 line 1791](../../../../../2025/12/2025-12-14/2025-12-14.1.md#L1791) · [19.1 line 269](../../../../../2025/12/2025-12-19/2025-12-19.1.md#L269)

2026-01 · [07.1 line 2151](../../../../../2026/01/2026-01-07/2026-01-07.1.md#L2151) · [13.1 line 207](../../../../../2026/01/2026-01-13/2026-01-13.1.md#L207) · [13.1 line 1983](../../../../../2026/01/2026-01-13/2026-01-13.1.md#L1983) · [13.1 line 2157](../../../../../2026/01/2026-01-13/2026-01-13.1.md#L2157) · [13.1 line 3225](../../../../../2026/01/2026-01-13/2026-01-13.1.md#L3225) · [15.1 line 2986](../../../../../2026/01/2026-01-15/2026-01-15.1.md#L2986) · [15.1 line 3829](../../../../../2026/01/2026-01-15/2026-01-15.1.md#L3829) · [16.1 line 465](../../../../../2026/01/2026-01-16/2026-01-16.1.md#L465)

2026-02 · [16.1 line 282](../../../../../2026/02/2026-02-16/2026-02-16.1.md#L282) · [18.1 line 851](../../../../../2026/02/2026-02-18/2026-02-18.1.md#L851) · [18.1 line 3475](../../../../../2026/02/2026-02-18/2026-02-18.1.md#L3475) · [18.1 line 3932](../../../../../2026/02/2026-02-18/2026-02-18.1.md#L3932) · [20.1 line 1013](../../../../../2026/02/2026-02-20/2026-02-20.1.md#L1013)

2026-03 · [09.1 line 1047](../../../../../2026/03/2026-03-09/2026-03-09.1.md#L1047) · [17.1 line 2958](../../../../../2026/03/2026-03-17/2026-03-17.1.md#L2958) · [23.2 line 611](../../../../../2026/03/2026-03-23/2026-03-23.2.md#L611) · [23.2 line 907](../../../../../2026/03/2026-03-23/2026-03-23.2.md#L907)

2026-09 · [26.1 line 634](../../../../../2026/09/2026-09-26/2026-09-26.1.md#L634)

2026-10 · [08 turn 5](../../../../../2026/10/2026-10-08/2026-10-08.1.record.md#L294)

2026-12 · [08 turn 6](../../../../../2026/12/2026-12-08/2026-12-08.1.record.md#L380)

### Reader accuracy

2025-10 · [31 line 811](../../../../../2025/10/2025-10-31/2025-10-31.md#L811)

2025-11 · [05 line 2531](../../../../../2025/11/2025-11-05/2025-11-05.md#L2531) · [20 line 167](../../../../../2025/11/2025-11-20/2025-11-20.md#L167)

2025-12 · [09.2 line 1020](../../../../../2025/12/2025-12-09/2025-12-09.2.md#L1020) · [10.1 line 1732](../../../../../2025/12/2025-12-10/2025-12-10.1.md#L1732) · [13.1 line 3355](../../../../../2025/12/2025-12-13/2025-12-13.1.md#L3355) · [16.1 line 884](../../../../../2025/12/2025-12-16/2025-12-16.1.md#L884) · [18.5 line 282](../../../../../2025/12/2025-12-18/2025-12-18.5.md#L282)

2026-01 · [13.1 line 499](../../../../../2026/01/2026-01-13/2026-01-13.1.md#L499) · [13.1 line 2456](../../../../../2026/01/2026-01-13/2026-01-13.1.md#L2456) · [14.1 line 1137](../../../../../2026/01/2026-01-14/2026-01-14.1.md#L1137) · [14.1 line 1574](../../../../../2026/01/2026-01-14/2026-01-14.1.md#L1574) · [14.1 line 4268](../../../../../2026/01/2026-01-14/2026-01-14.1.md#L4268) · [16.1 line 2451](../../../../../2026/01/2026-01-16/2026-01-16.1.md#L2451) · [17.1 line 181](../../../../../2026/01/2026-01-17/2026-01-17.1.md#L181) · [17.1 line 1628](../../../../../2026/01/2026-01-17/2026-01-17.1.md#L1628) · [26.1 line 3332](../../../../../2026/01/2026-01-26/2026-01-26.1.md#L3332) · [27.1 line 490](../../../../../2026/01/2026-01-27/2026-01-27.1.md#L490) · [27.2 line 2991](../../../../../2026/01/2026-01-27/2026-01-27.2.md#L2991) · [27.2 line 3108](../../../../../2026/01/2026-01-27/2026-01-27.2.md#L3108) · [27.2 line 3200](../../../../../2026/01/2026-01-27/2026-01-27.2.md#L3200) · [28.1 line 2674](../../../../../2026/01/2026-01-28/2026-01-28.1.md#L2674) · [29.1 line 788](../../../../../2026/01/2026-01-29/2026-01-29.1.md#L788) · [29.1 line 987](../../../../../2026/01/2026-01-29/2026-01-29.1.md#L987) · [30.1 line 803](../../../../../2026/01/2026-01-30/2026-01-30.1.md#L803) · [30.1 line 949](../../../../../2026/01/2026-01-30/2026-01-30.1.md#L949)

2026-02 · [03.1 line 784](../../../../../2026/02/2026-02-03/2026-02-03.1.md#L784)

2026-03 · [09.1 line 712](../../../../../2026/03/2026-03-09/2026-03-09.1.md#L712) · [10.1 line 1360](../../../../../2026/03/2026-03-10/2026-03-10.1.md#L1360)

### Intent and language

2025-10 · [17 line 109](../../../../../2025/10/2025-10-17/2025-10-17.md#L109) · [19 line 853](../../../../../2025/10/2025-10-19/2025-10-19.md#L853) · [21 line 1923](../../../../../2025/10/2025-10-21/2025-10-21.md#L1923) · [27 line 3113](../../../../../2025/10/2025-10-27/2025-10-27.md#L3113) · [27 line 3186](../../../../../2025/10/2025-10-27/2025-10-27.md#L3186) · [27 line 3273](../../../../../2025/10/2025-10-27/2025-10-27.md#L3273)

2025-11 · [10 line 247](../../../../../2025/11/2025-11-10/2025-11-10.md#L247) · [10 line 285](../../../../../2025/11/2025-11-10/2025-11-10.md#L285) · [11 line 3764](../../../../../2025/11/2025-11-11/2025-11-11.md#L3764) · [19 line 5](../../../../../2025/11/2025-11-19/Antigravity/0e8d4bb2-6c35-4c7d-9e9d-18bb07d5a3f7/Incorporating%20Future%20Vision.md#L5) · [19 line 67](../../../../../2025/11/2025-11-19/Antigravity/0e8d4bb2-6c35-4c7d-9e9d-18bb07d5a3f7/Incorporating%20Future%20Vision.md#L67) · [19 line 139](../../../../../2025/11/2025-11-19/Antigravity/0e8d4bb2-6c35-4c7d-9e9d-18bb07d5a3f7/Incorporating%20Future%20Vision.md#L139) · [19 line 161](../../../../../2025/11/2025-11-19/Antigravity/0e8d4bb2-6c35-4c7d-9e9d-18bb07d5a3f7/Incorporating%20Future%20Vision.md#L161) · [19 line 191](../../../../../2025/11/2025-11-19/Antigravity/0e8d4bb2-6c35-4c7d-9e9d-18bb07d5a3f7/Incorporating%20Future%20Vision.md#L191) · [19 line 297](../../../../../2025/11/2025-11-19/Antigravity/0e8d4bb2-6c35-4c7d-9e9d-18bb07d5a3f7/Incorporating%20Future%20Vision.md#L297) · [19 line 75](../../../../../2025/11/2025-11-19/Antigravity/a040f9e7-b254-49e0-b13e-098b3caa76b9/Enforcing%20MDMD%20Linking,%20Restoring%20Coverage.md#L75)

2025-12 · [06.2 line 126](../../../../../2025/12/2025-12-06/2025-12-06.2.md#L126) · [06.2 line 462](../../../../../2025/12/2025-12-06/2025-12-06.2.md#L462) · [12.1 line 599](../../../../../2025/12/2025-12-12/2025-12-12.1.md#L599) · [15.1 line 496](../../../../../2025/12/2025-12-15/2025-12-15.1.md#L496) · [19.1 line 535](../../../../../2025/12/2025-12-19/2025-12-19.1.md#L535)

2026-01 · [12.1 line 300](../../../../../2026/01/2026-01-12/2026-01-12.1.md#L300)

2026-02 · [20.1 line 315](../../../../../2026/02/2026-02-20/2026-02-20.1.md#L315) · [24.1 line 200](../../../../../2026/02/2026-02-24/2026-02-24.1.md#L200) · [24.1 line 2731](../../../../../2026/02/2026-02-24/2026-02-24.1.md#L2731)

2026-03 · [17.1 line 1359](../../../../../2026/03/2026-03-17/2026-03-17.1.md#L1359)

2026-09 · [27.1 line 1358](../../../../../2026/09/2026-09-27/2026-09-27.1.md#L1358)

2026-11 · [21 turn 13](../../../../../2026/11/2026-11-21/2026-11-21.1.record.md#L3819) · [29 turn 9](../../../../../2026/11/2026-11-29/2026-11-29.1.record.md#L1151)

### Using the map

2025-11 · [21 line 3407](../../../../../2025/11/2025-11-21/2025-11-21.md#L3407) · [21 line 3621](../../../../../2025/11/2025-11-21/2025-11-21.md#L3621)

2025-12 · [06.1 line 1393](../../../../../2025/12/2025-12-06/2025-12-06.1.md#L1393) · [07.2 line 303](../../../../../2025/12/2025-12-07/2025-12-07.2.md#L303) · [08.1 line 665](../../../../../2025/12/2025-12-08/2025-12-08.1.md#L665) · [18.1 line 148](../../../../../2025/12/2025-12-18/2025-12-18.1.md#L148)

2026-01 · [08.1 line 300](../../../../../2026/01/2026-01-08/2026-01-08.1.md#L300)

2026-03 · [23.1 line 1466](../../../../../2026/03/2026-03-23/2026-03-23.1.md#L1466) · [23.1 line 4810](../../../../../2026/03/2026-03-23/2026-03-23.1.md#L4810) · [23.1 line 6197](../../../../../2026/03/2026-03-23/2026-03-23.1.md#L6197) · [24.1 line 3587](../../../../../2026/03/2026-03-24/2026-03-24.1.md#L3587) · [26.1 line 514](../../../../../2026/03/2026-03-26/2026-03-26.1.md#L514) · [28.1 line 1213](../../../../../2026/03/2026-03-28/2026-03-28.1.md#L1213)

2026-04 · [01.1 line 1847](../../../../../2026/04/2026-04-01/2026-04-01.1.md#L1847)

2026-09 · [30.2 turn 34](../../../../../2026/09/2026-09-30/2026-09-30.2.record.md#L1828)

2026-11 · [03 turn 9](../../../../../2026/11/2026-11-03/2026-11-03.1.record.md#L745) · [05 turn 10](../../../../../2026/11/2026-11-05/2026-11-05.1.record.md#L381) · [16 turn 1](../../../../../2026/11/2026-11-16/2026-11-16.1.record.md#L24)

2026-12 · [06 turn 8](../../../../../2026/12/2026-12-06/2026-12-06.1.record.md#L279) · [10 turn 4](../../../../../2026/12/2026-12-10/2026-12-10.1.record.md#L137) · [10 turn 25](../../../../../2026/12/2026-12-10/2026-12-10.1.record.md#L967) · [11 turn 6](../../../../../2026/12/2026-12-11/2026-12-11.1.record.md#L481) · [12 turn 14](../../../../../2026/12/2026-12-12/2026-12-12.1.record.md#L977) · [12 turn 23](../../../../../2026/12/2026-12-12/2026-12-12.1.record.md#L1266) · [12 turn 30](../../../../../2026/12/2026-12-12/2026-12-12.1.record.md#L2037) · [12 turn 31](../../../../../2026/12/2026-12-12/2026-12-12.1.record.md#L2198) · [12 turn 44](../../../../../2026/12/2026-12-12/2026-12-12.1.record.md#L2681)

### Working together

2026-03 · [27.1 line 201](../../../../../2026/03/2026-03-27/2026-03-27.1.md#L201) · [30.1 line 187](../../../../../2026/03/2026-03-30/2026-03-30.1.md#L187) · [31.1 line 202](../../../../../2026/03/2026-03-31/2026-03-31.1.md#L202)

2026-04 · [01.1 line 280](../../../../../2026/04/2026-04-01/2026-04-01.1.md#L280)

2026-10 · [01 turn 1](../../../../../2026/10/2026-10-01/2026-10-01.1.record.md#L31) · [01 turn 2](../../../../../2026/10/2026-10-01/2026-10-01.1.record.md#L97)

2026-11 · [03 turn 14](../../../../../2026/11/2026-11-03/2026-11-03.1.record.md#L898) · [21 turn 1](../../../../../2026/11/2026-11-21/2026-11-21.1.record.md#L30)

2026-12 · [06 turn 14](../../../../../2026/12/2026-12-06/2026-12-06.1.record.md#L520) · [07 turn 3](../../../../../2026/12/2026-12-07/2026-12-07.1.record.md#L109) · [08 turn 1](../../../../../2026/12/2026-12-08/2026-12-08.1.record.md#L19) · [10 turn 11](../../../../../2026/12/2026-12-10/2026-12-10.1.record.md#L388) · [12 turn 4](../../../../../2026/12/2026-12-12/2026-12-12.1.record.md#L125) · [12 turn 5](../../../../../2026/12/2026-12-12/2026-12-12.1.record.md#L358) · [12 turn 7](../../../../../2026/12/2026-12-12/2026-12-12.1.record.md#L433) · [12 turn 8](../../../../../2026/12/2026-12-12/2026-12-12.1.record.md#L456) · [12 turn 10](../../../../../2026/12/2026-12-12/2026-12-12.1.record.md#L517) · [12 turn 29](../../../../../2026/12/2026-12-12/2026-12-12.1.record.md#L1533) · [12 turn 33](../../../../../2026/12/2026-12-12/2026-12-12.1.record.md#L2266) · [12 turn 34](../../../../../2026/12/2026-12-12/2026-12-12.1.record.md#L2304)

### Verification

2025-10 · [25 line 1484](../../../../../2025/10/2025-10-25/2025-10-25.md#L1484) · [25 line 1812](../../../../../2025/10/2025-10-25/2025-10-25.md#L1812)

2025-11 · [18 line 3604](../../../../../2025/11/2025-11-18/2025-11-18.md#L3604) · [20 line 51](../../../../../2025/11/2025-11-20/Antigravity/83f976da-d7f4-4c75-a16d-561dfbea1a4b/Refining%20UI%20Interactions.md#L51) · [21 line 3132](../../../../../2025/11/2025-11-21/2025-11-21.md#L3132)

2025-12 · [01 line 297](../../../../../2025/12/2025-12-01/2025-12-01.md#L297) · [07.3 line 1161](../../../../../2025/12/2025-12-07/2025-12-07.3.md#L1161) · [12.1 line 1382](../../../../../2025/12/2025-12-12/2025-12-12.1.md#L1382) · [13.1 line 126](../../../../../2025/12/2025-12-13/2025-12-13.1.md#L126) · [15.1 line 1232](../../../../../2025/12/2025-12-15/2025-12-15.1.md#L1232) · [15.2 line 892](../../../../../2025/12/2025-12-15/2025-12-15.2.md#L892)

2026-01 · [06.1 line 1269](../../../../../2026/01/2026-01-06/2026-01-06.1.md#L1269) · [06.1 line 2146](../../../../../2026/01/2026-01-06/2026-01-06.1.md#L2146)

2026-03 · [24.1 line 4088](../../../../../2026/03/2026-03-24/2026-03-24.1.md#L4088)

### Sharing

2026-03 · [30.1 line 2429](../../../../../2026/03/2026-03-30/2026-03-30.1.md#L2429)

2026-11 · [29 turn 5](../../../../../2026/11/2026-11-29/2026-11-29.1.record.md#L812)

2026-12 · [05 turn 5](../../../../../2026/12/2026-12-05/2026-12-05.1.record.md#L172) · [10 turn 5](../../../../../2026/12/2026-12-10/2026-12-10.1.record.md#L177) · [11 turn 2](../../../../../2026/12/2026-12-11/2026-12-11.1.record.md#L174) · [12 turn 26](../../../../../2026/12/2026-12-12/2026-12-12.1.record.md#L1442)
