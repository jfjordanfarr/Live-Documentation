# Archive History Report: Emergent Groupings of Functionality from Connectivity (2025–2026)

Historical: read-only archive mining conducted on 2026-12-06 (Turn 8) across the 2025 Copilot-era transcripts, early-2026 sessions, Sep–Dec 2026 session records, Memory, `.mdmd/`, and Probes to inform evaluating **Option 2B (Louvain Emergent Communities at 3D Flow Scan Root)**. Every owner quotation was verified verbatim against its raw source transcript or session record.

---

## Executive Synthesis for Option 2B

The owner's intuition on `2026-12-06` Turn 8 (*"I think that work is finally making a longstanding comeback. And I think 2B is probably the closest?"*) is backed by 13 months of archive history — with one striking historical twist:

1. **Louvain / Leiden community detection was proposed twice before (`2025-11-11`, `2026-01-17`) and even misattributed once by Copilot (`2026-01-17`), yet Option 2B today is the FIRST time modularity-based community detection was actually implemented in this repository.** The retired 2025–2026 `coActivation.ts` engine only ever ran **connected components** over statistically pruned edges — which is why it could not split Rosetta out of `cluster-005` or partition the main 306-file `cluster-001` cobweb.
2. **Option 2B unifies two long-unmet owner ambitions:**
   - The **Nov 2025 – Feb 2026** ambition to compute deterministic, degree-corrected functional clusters from connectivity and surface them as ephemeral materialized views inside the 3D Force Graph (parked warmly in Sep 2026 only because committed Layer-3 docs had synthetic `cluster001packages` names and fought human authorship).
   - The **Nov 4–5, 2026** ambition for clickable, nested 3D shrink-wrapped emergent clusters (*"a revealed group that itself holds another wrapped group by emergent membership rather than by directory"*, `ideas.md`), listed as Option #3 (*"Communities by structure"*) on `2026-11-05` and deferred while Directory Shells (`Shell Depth`) shipped first.
3. **Option 2B uses the exact degree-corrected configuration null model** ($E[e_{ij}] = \frac{d_i d_j}{2E}$) the owner championed from bioinformatics (`WCGNA` / `MEME`) on `2026-01-17` — and faces five concrete guardrails from the record: Leiden connectivity + minimum modularity $Q$ guard, recursive pop coarsening (~6–12 children, zero 1-cell embryos), internal-centrality hub naming, positive-control tests + CLI parity, and a conscious decision on hybrid vs. unified pinned Flow.

---

## 1. Chronological Timeline of Owner Ideas, Decisions, and Pushbacks

### Era 1 — Copilot Era (Nov–Dec 2025): Bioinformatics Clustering, Statistical Rigor & Ephemeral Views

- **2025-11-10 (`2025/11/2025-11-10/2025-11-10.md:2176, 2188`) — Deterministic bioinformatics clustering from connectivity (refusing git co-change):**
  > *"I just know that I came from a bioinformatics background, and WCGNA was old school by the time I was doing it. Coexpression network analysis is tried and true, but other modern clustering methods exist too. I guess I was trying to see if there was some way we could leverage some good ol' stats with some real p-values to help us make decisions about the architecture docs we produce deterministically"* (`:2176`)
  > *"HOOO-EY! NOW we're talkin' my language! Hell yes! You think you can really do this? You think you can really use modern stats to parse out genuine clusters of functionality from the pseudocode AST we've built? Holy mackerel if you pull this off it is going to be so absolutely gobsmackingly impressive."* (`:2188`)

- **2025-11-11 (`2025/11/2025-11-11/2025-11-11.md:1188, 1262, 1294, 1530–1536`) — Statistical rigor, ephemeral materialized views, and rejecting "computer-looking" names:**
  > *"With what statistical justification? What are the statistical thresholds above which we are accepting a cluster or elements of a System doc?"* (`:1188`)
  > *"How do you want to find your clusters rigorously? ... Is there a reason we should \_not\_ be statisticually rigorous about this? Cluster inference seems like something you need stats to do reliably, no?"* (`:1262`)
  > *"Hah! Awesome! Okay I'm glad I didn't say 'hypergeometric' to see if you'd bring it up. You did. You are clear to proceed. BH test is precisely what you should be using here. Smart move."* (`:1294`)
  > *"If we are building a pristine System Layer of Live Documentation, we should have some tests to prove that one or more \_bad\_ test fixtures displays their flaws unambiguously by the very emergent structure they hold."* (`:1530`)
  > *"Combined with the very very computer-looking naming and outputs, I think that what we've imagined the 'System Layer' of documentation to be is more or less, right now, a collection of **materialized views**, written as documents. ... All 'System' documentation would actually be outputs that could be programmatically generated and requested on the fly."* (`:1534`)

- **2025-11-24 (`2025/11/2025-11-24/2025-11-24.md:2139`), 2025-12-03 (`2025/12/2025-12-03/2025-12-03.md:1143`) & 2025-12-06 (`2025/12/2025-12-06/2025-12-06.2.md:1465`) — Structuring the 3D Force Graph with detected clusters:**
  > *"The Circuit Board cares about the file system. The Local Map cares about the inputs and outputs of Symbols. The Force Graph cares about the overall emergent visible architecture of the software in whole."* (`2025-12-03.md:1143`)
  > *"We want truth: directory-level truth at the Circuit Board, Symbol-level truth at the Local Map, and workspace-wide emergent structural truth in the Force Graph (later on down the road we may even incorporate some of the clusters detected by the System Docs materialization to help give additional form/structure to the Force Graph view)."* (`2025-12-06.2.md:1465`)

### Era 2 — Early 2026 (Jan–Mar 2026): Degree-Corrected Null Models, Positive Controls & Defending Emergent Shape

- **2026-01-16 (`2026/01/2026-01-16/2026-01-16.1.md:663`) — CLI-first parity:**
  > *"I strongly believe it would be more wise to get 'islands'/'orphan' detection in the CLI first so that we have a good sense of the data expectations to bring over to the UI work"*
- **2026-01-17 (`2026/01/2026-01-17/2026-01-17.1.md:202, 388, 663, 678, 1138, 1533`) — Degree-corrected edge null model, per-symbol weights, positive controls & hub cobwebs:**
  > *"plan for a statistical background that is based on the cumulative set of all \_edges\_ (all MarkDown links to other Live Documentation files); that is both the simplest and generally the most correct (at least from my work in bioinformatic motif enrichment) mechanism of background usage."* (`:388`)
  > *"I see no reason why we need a uniform background option at all. It shouldn't be possible for our software to spit out useless or misleading statistical analysis. Do it the right way by default and make it stupidly easy for the end user (in my opnion)."* (`:663`)
  > *"if we detect two usages of symbols from the same dependency, that counts as 2 hits for that dependency."* (`:678`)
  > *"Knowing that we have distinct positive controls -- can we detect them from our own generated System documentation? If not, why not?"* (`:1138`)
  > *"It looks like an emergent... old cobweb maybe? ... there's just a bit of excess connectivity being brought about by a few of these \_ultra-connected\_ files."* (`:1533`)
- **2026-01-28 (`2026/01/2026-01-28/2026-01-28.1.md:944`), 2026-02-17 (`2026/02/2026-02-17/2026-02-17.1.md:446`) & 2026-02-24 (`2026/02/2026-02-24/2026-02-24.1.md:2511`) — Reusing deterministic clusters in 3D & defending non-directory-bound emergent shape:**
  > *"(By the way, our 'System' layer materialized docs are themselves deterministic. We may be able to reuse those stats elsewhere; for instance, optional cluster assignment in the Force-Directed graph view (color by functionality cluster? Who knows))."* (`02-17:446`)
  > *"I couldn't disagree more with this. The Force Graph view has been, in my experience, by far the most useful view that we offer. I can see the \_emergent\_ (non-directory-bound) shape of the entire application."* (`02-24:2511`)

### Era 3 — Sep–Dec 2026: Declared vs. Emergent Split, Galaxies, Archipelago & Shrink-Wrapped Balloons

- **2026-09-26/27 (`2026/09/2026-09-26/2026-09-26.1.md:183, 606`) — Old co-activation parked warmly:**
  > *"I want to see the wires cross. I want to see things which talk to each other cluster together more closely."* (`:183`)
  > *"Potentially a useful idea, but I'm happy to delete it for now. It will remain deep in the git history. One day it might pop back out as useful, but I think a focused explorer is more meaningful and more useful, based on the noisy outputs it gave in the past (albeit quite cool outputs!)."* (`:606`)
- **2026-10-02 (`2026-10-02.1.record.md:485`) & 2026-10-14 (`2026-10-14.1.record.md:195, 199`) — Strict split between Declared (`Structure`) and Emergent (`Flow`):**
  > *"Instead of (or in addition to? Honestly I prefer 'instead of') directory pseudo-nodes living in the emergent connectivity space, directory pseudo-nodes exist only for this 'declared structure' layout of the force graph"* (`10-14:199`)
- **2026-10-31 (`2026-10-31.1.record.md:70, 121, 129, 133`) — No shelf, no directory names on emergent centers, no hand-placed centers, filter-surprise minimization:**
  > *"Do directory names demarcate island and cluster centers? In the more hierarchical mode which aims to show directories ... that's the case, but out seeing the emergent structure of the software, I don't see why that would be the case."* (`:129`)
  > *"But if it requires a heavy hand on our part demarcating such centers, we've plausibly overcomplicated. Such things should emerge on their own. Indeed, the overall structure should be such that the choices for which bespoke galaxies cluster more together than others are defined by minimizing the amount of surprise that would occur by toggling on and off other file types."* (`:133`)
- **2026-11-02 (`2026-11-02.1.record.md:224, 228, 236, 298`) — Archipelago, Kuiper belt, quiet labels, most-connected hub seed.**
- **2026-11-04 to 11-07 (`2026-11-03.1.record.md:1046–1232`; `2026-11-05.1.record.md:440, 489–495`; `2026-11-06.1.record.md:485, 1003`; `2026-11-07.1.record.md:100`) — Shrink-wrapped emergent "flock of balloons", leaf-up "embryos in embryos", no 1-cell embryos:**
  > *"unbundling them like releasing the canvas wrapping around a peculiarly-shaped flock of balloons, all strung together in odd ways, and sometimes even themselves carrying another mesh, waiting to be popped to be opened up and revealed."* (`11-03:1048`)
  > *"Yes **and** skin quite deep Embryos in embryos in embryos actually is looking really great. Make no embryos which appear to have only one cell."* (`11-07:100`)
- **2026-11-18 (`2026-11-18.1.record.md:1679, 1876`) — Display switches SHOULD reshape emergent structure; dynamic membranes:**
  > *"I would hope to see different structures depending on which permutation of file types I have active. That's almost certainly very useful."* (`:1679`)
  > *"it would be interesting to me if we saw membranes kind of form and break and re-form as new hops were taken."* (`:1876`)
- **2026-12-03 (`2026-12-03.1.record.md:1166`) — Gentle drift is fine; slow multi-bubble pops are not.**

---

## 2. Prior Probes, Algorithms & Prototypes Already Tried (or Deferred)

| Date | Artifact / Algorithm | Proposed vs. Built | Outcome |
| :--- | :--- | :--- | :--- |
| **Nov 2025 – Jan 2026** | `coActivation.ts` (`git show 0de42d28~1:.mdmd/layer-3/co-activation-clustering.mdmd.md`) | Proposed spectral / Louvain / Leiden; actually built degree-corrected Poisson/BH pruning + **connected components** (Copilot misattributed Louvain on `2026-01-17:868` before correcting at `:1216`). | Retired `2026-09-27` (`0de42d28`); couldn't split Rosetta or the 306-file `cluster-001` cobweb; synthetic `cluster001` names clashed with committed docs. |
| **Oct 3–14, 2026** | Directory pseudo-nodes inside connectivity 3D graph | Built, then moved to dedicated **Structure** layout. | Strictly separated Declared vs. Emergent. |
| **Oct 31, 2026** | Hand-placed galaxy centers, orphan shelf, directory-named centers | Refused by owner (`2026-10-31:121–133`). | Replaced by hop discovery + Kuiper-belt archipelago. |
| **Nov 5–7, 2026** | 3 pluggable wrapper rules (`2026-11-05.1:491–495`): (1) Directory shells, (2) Frontier reach, (3) **Communities by structure** | Rule #1 built (`Shell Depth` + leaf-up `bubbleOf`). Rule #3 deferred (`ideas.md`: *"Not built: ... a revealed group that itself holds another wrapped group by emergent membership rather than by directory"*). | Rule #3 finally prototyped today as **Option 2B**. |

---

## 3. Concrete Guardrails for Graduating Option 2B to Production

1. **Leiden + minimum modularity $Q$ guard:** Leiden guarantees internally connected communities (raw Louvain can split disconnected sub-pockets into one label) and improves edit stability; a minimum $Q$ floor prevents inventing fake splits on tiny or flat/clique graphs (`2026-01-17:663`).
2. **Recursive pop coarsening + zero 1-cell embryos:** Coarsen popped sub-communities to ~6–12 children per pop (fixing Builder 3's 39-cluster / 14.5 s pop on `document.ts · 267`) and release any singleton directly as a free sphere (`2026-11-07:100`).
3. **Internal-centrality hub naming:** Choose cluster handles by **internal community degree/centrality** (not global degree) so shared utility hubs like `types.ts` don't hijack domain clusters; avoid computer-looking IDs (`2025-11-11:1534`) and folder labels stamped onto emergent centers (`2026-10-31:129`).
4. **Positive-control tests & CLI parity:** Commit positive-control tests (`2026-01-17:1138`) checking Rosetta / Engine / Explorer / `websitepanel` verticals plus a flat/tangled negative control, and expose the same emergent community partition in CLI `inspect` (`2026-01-16:663`).
5. **Conscious scope seam:** Decide whether Option 2B governs **Scan-root 3D Flow** first while keeping pinned 0-hop Flow's existing directory frontier shells untouched (recommended clean first increment), or later unifies pinned 3D Flow onto emergent communities too.

---

## 4. Coverage & Gaps

- **Confirmed zero prior archive hits** for Girvan-Newman, Infomap, Walktrap, SBM, MCL, DBSCAN/HDBSCAN, k-means, agglomerative clustering, Kosaraju, silhouette clustering scores, or NMI; ARI first appears today (`2026-12-06`).
- **Read in full:** `ideas.md`, `design-philosophy.mdmd.md`, `2026-09-29/Research/bearings/readers/2026-01-17.md`, `2026-11-04/Probes/cluster-wrap/README.md`, `2026-11-21/Screenshots/archipelago-veiled/README.md`, `2026-12-04/Probes/3d-in-software/README.md`, `2026-12-06.1.record.md`, `2026-12-06/Screenshots/3d-flow-scan-root/README.md`, and archived `0de42d28~1:.mdmd/layer-3/co-activation-clustering.mdmd.md`.
- **Verified verbatim in targeted source ranges:** `direction.md`, `owner.md`, `narrative.md`, `vision.mdmd.md`, `live-documentation-explorer.mdmd.md`, `architectural-decisions.mdmd.md`, and 28 session transcripts/records spanning `2025-11-10` through `2026-12-05`.
