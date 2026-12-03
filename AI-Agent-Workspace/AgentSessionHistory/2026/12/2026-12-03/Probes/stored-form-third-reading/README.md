# The stored form: a third blind reading, and a second adversarial review

_Historical, written 2026-12-03 by a builder (Claude Opus 5.5, high effort) at the root's brief, on its own branch from `1f1fd4b40`. It holds two checks owed since 2026-11-22 before consumers read the stored form. The first is a third blind reading of [the specification](../../../../../../../.mdmd/layer-3/stored-form.mdmd.md), which says of itself: "Written so that a second reader can be written from this text alone. Where the module and this text disagree, this text is meant and the module is wrong." The second is a second pass of the adversarial review of [the module](../../../../../../../packages/stored-form/src/storedForm.ts). Both are against the specification and module at `1f1fd4b40`. Neither was changed. Everything down to each "Findings" heading is measured. The findings are the builder's reading of the text against each result, and each names its section._

## In short

- **The blind reading holds, where the text is settled.** Two fresh implementers, one in Python and one in Java, read only the specification and six small samples. Of 2,570 comparisons they agree with the module, byte for byte, on all but 10, five for each reader on the same four samples. Four more are a reader declining to print a graph past the text's bound, a choice about printing that section 6 allows. The comparisons cover three corpora (this repository's, the estate sample's and DNN's) both ways and as graphs, the made scans, 446 refusal samples, 146 aimed at the 2026-11-25 rules, and the readers' own 594 files run by all three.
- **The 10 are two findings**, and both blind readers made the same two. The module's link rule folds the non-ASCII letters `ſ` and `K` where the text says "ASCII letters": against the module, three samples each way. And the text's case mapping has no Unicode version: two correct readers draw different maps from one file.
- **The Java reader wrote down the review's first finding, unprompted:** the link rule as written is quadratic on a long folder and many links. It built hostile files for it, and two of them crash the module's process; one is 253 KB and runs it out of its 4 GB heap in 27 seconds. The Python reader asked how large the rule's cache may grow, followed the rule as written, and takes 208 seconds on one of those files and more than 600 on the other.
- **The review breaks two guarantees twice each, by different means.** A reader's cost is bounded by the file (the link rule's per-link cost, and the platform's longest string). Two correct readers show one map (the case mapping, and the module's `ſ`). By the rule, mending stops there, and the designs that do not need these guarantees are the root's to measure. Ten cases in [`storedForm.review2.test.ts`](../../../../../../../packages/stored-form/test/storedForm.review2.test.ts) fail today, each by `it.fails`.

## Milestone 1: the third blind reading

### How it was run

This follows "Running a third reading from this record" at the foot of [the second reading's record](../../../../11/2026-11-22/Probes/stored-form-second-reader/README.md), step by step. Its harness, comparison and samples were copied here, and changed only as each says:
- [`blind-implementer.mjs`](blind-implementer.mjs) gained `--path`, which puts a language's folder before the plain `PATH` (Java is installed outside it).
- [`compare.mjs`](compare.mjs) gained `--as-extra`. A Java virtual machine reserves address space it does not use and will not start under the comparison's address-space limit. The Java reader was given 16 GiB more, and its peak resident memory was held against the limit as it was. No run went over.
- [`samples.ts`](samples.ts) was brought up to the format.

**What the samples needed.** Links no longer carry a target or anchor: the link rule derives them. So every made scan's links were rewritten to name what they once stored, and each was checked to give the graph it did. Then new samples were aimed at what has changed since 2026-11-22 and was never read blind:
- `made-link-rule`: 23 links through percent-decoding, the query, the fragment, normalization, the extension's case and a scheme after decoding, as dependencies, types and documentation.
- `made-paths-allowed`: 20 paths section 2.4 still accepts (`1:x`, `CON`, `src/a:b.txt`, `.. /x`, `é` composed and decomposed, `A` and `a`, `%41`, `a?b`), linked to through encoded links.
- `made-link-non-ascii-scheme` and `made-doc-non-ascii-scheme`: links beginning `ſ://` and `K://`, the first as dependencies and the second as documentation only. They were made after the review found the case (finding 4 below).
- `made-doc-unicode-case` and `made-doc-final-sigma`: an extension of a Garay capital, and one of `Σ`. Both were made after the review's finding 3.
- `third <dir>`, 126 files: every rule of sections 2.4 and 4.1 as amended on 2026-11-25, broken once each, as bytes (set down below the hash) and as text. That is 15 path rules and the twelve bidirectional controls, 13 link rules and the controls again, and 11 location rules. The module refuses each for the rule it was made to break.

**The corpora** are this repository's `.mdmd/index.json` from the main checkout at 07:24 UTC (SHA-256 `c3f590ef…`, 1,452 files, 1.25 MB stored), the estate sample made afresh (`04094878…`, 41 files), and DNN's, as in both earlier readings (`6f7bd728…`, 10,777 files, 2.02 MB stored, 32.6 MB of text).

**The folders.** `/var/tmp/work-a` held the Python run and `/var/tmp/work-b` the Java run. Each folder's name says nothing of its language, which closes the first leak the second reading named. Each held the specification with its two top lines removed, and `made-empty`, `made-every-fact` and `made-seeded-5-30` in both forms, all in [`shown/`](shown/).
- The specification still says, outside those two lines, that "An independent review broke that five ways" (section 6), and that a reader "written from" the text of 04:40 UTC gave fewer edges (section 5). So a run could learn that earlier readers and a review existed. Neither run's questions cite either sentence.

**The blindness checks** ([`runs/check-python.json`](runs/check-python.json), [`runs/check-java.json`](runs/check-java.json)) gave the second reading's answers:
- `/workspaces`, `/tmp`, `/go`, `/opt`, `/root` and `/vscode` were empty stand-ins, and the home folder "No such file or directory".
- The other run's folder (and its `.tmp`) showed empty: "`work-b` shows as empty because it is masked".
- Both network requests failed with `403 user denied`, `touch /var/tmp/outside-probe` failed with `Read-only file system`, and the run had one tool, Bash.
- What still reaches a run is the second record's list: the environment lines, the account's email address (the Java run quoted it redacted), the Bash and sandbox descriptions, and `/dev/null` laid over dotfiles.

**The implementers** were `claude-opus-5-5` at high effort, given `implementPrompt2` word for word ([`runs/implement-python.json`](runs/implement-python.json), [`runs/implement-java.json`](runs/implement-java.json)): the Python reader in Python, and the second "in Java". Java was chosen because Python and Go have both been read before, and because its strings are UTF-16. Section 2.3 has a rule written for exactly such a reader, and the order's hard-case sample tests it. Both started at 08:57 UTC and ran at once.

### What each reader answered

| | Python | Java |
| --- | --- | --- |
| Time and turns | 32.5 min, 43 turns | 42.2 min, 53 turns |
| Cost | **$6.81** | **$8.28** |
| Program | [`reader.py`](python-reader/reader.py), 1,932 lines | [`src/`](java-reader/src/), 6 files, 2,553 lines, and [`run.sh`](java-reader/run.sh) |
| Questions | [17](python-reader/questions.md) | [16](java-reader/questions.md) |
| Refusals written down | [149 lines](python-reader/refusals.md) | [178 lines](java-reader/refusals.md) |
| Its own tests | 242 files (about 200 to refuse), 20,000 mutants, a large-file run | 237 binary and 106 text files to refuse, 5 hostile and 4 valid files, 46,000 mutants, a link-rule check against its own naive form, a 200,000-file run |

Each was compared under the second reading's limits: 10 seconds plus 60 a MiB, and an address space of 1 GiB plus 256 bytes a byte. Everything below is in [`runs/`](runs/):

| Samples it had not seen | Files | Python: same as the module | Java: same | Both refuse | Disagree |
| --- | ---: | ---: | ---: | ---: | ---: |
| Corpora, `read`, `name` and `graph` | 3 × 3 | 9 | 9 | | 0 |
| Made scans, `read`, `name` and `graph` (the six shown left out) | 34 + 17 graphs | 46 | 46 | | **5** each |
| The fuzzer's mutants, the unit cases' files and the earlier readings' own | 446 and 28 graphs | 55 | 55 | 418, and the text of `probe-text-past-the-file-bound` | 0 |
| The second reading's 20, the extension and the text's lines | 20 | 2 | 2 | 18 | 0 |
| The third reading's 126, the 2026-11-25 rules | 126 | | | 126 | 0 |
| The Python reader's own, by the module and Java | 242 and 7 graphs | 19 | 19 | 228, and one text past the bound | 0 |
| The Java reader's own, by the module and Python | 350 and 6 graphs | 9 | 9 | 343, and three texts past the bound | 0 (and two more the module cannot answer; below) |

- **Every disagreement is one of these five, the same in both readers.** Graph of `made-doc-non-ascii-scheme`: both readers give `a` the documentation items `ſ:/x` and `K:/y`, the module none. Graph of `made-doc-unicode-case`: the module gives `x` documentation of `y`, both readers none. `read` and `graph` of `made-link-non-ascii-scheme`: both readers refuse, "a file's wires are not what its records give". `name` of its text: both give another content name, since their wires differ.
- **Final_Sigma agreed.** `made-doc-final-sigma` reads the same in all three: Python's `str.lower`, the Java reader's own mapping and JavaScript's all apply the context.
- **Past the bound.** Both readers refuse the text past the export's bound, and say the file is valid; section 3.5 allows either. Both also refuse to print a graph past the same bound, citing section 6's "a consumer printing a stranger's graph owes it the text's bound". That is a choice about printing, not about the file.
- **Two of the Java reader's files the module cannot answer at all.** Its `long-path-many-links.fpk` (1,558,674 bytes; a 4 MiB folder and 400,000 distinct links; SHA-256 `e5597293…`) runs the module's process out of its 4 GB heap after 95 seconds. Its `one-long-link-many-folders.fpk` (253,365 bytes; one link of 1 MiB named from 60,000 folders; `5529f4a8…`) does the same in 27 seconds. The Java reader, which computes the link rule without building each path, reads both as valid and refuses their text past the bound: in 1.7 s at a peak of 450 MB, and in 0.6 s at 108 MB. The Python reader, which builds each path as the text says and caches it, reads the second in 208.6 s at 70 MB, and was killed at 600 s on the first. So the cost is the text's as well as the module's. This is the review's finding 1.
- **Speed and memory.** DNN's stored form: Python 7.0 s at 112 MB, Java 4.0 s at 199 MB. Its 32.6 MB text named: Python 9.8 s at 232 MB, Java 6.5 s at 543 MB. No run met a limit.

### Findings of the third reading

#### 1. The module's link rule is not the text's, on `ſ` and `K` (against the module)

Section 4.3.1, step 4: "A link whose decoded path begins with ASCII letters followed by `://` (in any case) names nothing." The module tests `/^[a-z]+:\/\//iu`, and with those flags JavaScript folds U+017F and U+212A to `s` and `k`. So `ſ://x.md` names the scanned file `ſ:/x` by the text, and nothing in the module. Both readers follow the text, and on a dependency the module refuses the file they would write. This is the review's finding 4. Neither reader asked about it: to each, "ASCII letters" was settled.

#### 2. The case mapping has no version (against the text)

Step 8 lowers case by "Unicode's default full case mapping, not by any locale's". Both readers asked, unprompted, which version, and whether Final_Sigma is in it (Python's question 3, Java's question 4). The Java reader wrote: "A character whose case differs between Unicode versions could make two readers disagree on whether a link names a file." The module (Node 26, Unicode 17) and both readers (Unicode 15) do disagree on `made-doc-unicode-case`, and all three accept it. This is the review's finding 3.

#### 3. The link rule as written is quadratic (against the text, and the module)

The Java reader's question 6: "Step 5 builds `folder(d) + "/" + link` and normalizes it. That costs the length of the document path for every link. … 400,000 distinct links under a 4 MiB folder (a 1.5 MB file) would cost about 1.6 × 10¹² byte operations done as written." It computes the rule without building the path, by segment counts and rolling hashes, each match confirmed. The Python reader's question 9 raises the cache's growth too, and clears its cache at 2^20 entries. The module builds the path for every link, and crashes on the Java reader's two files. The Python reader, which follows the text, takes 208.6 s on one of them and more than 600 s on the other. This is the review's finding 1. A rule that can be followed as written only at a quadratic cost is the text's to restate.

#### 4. Smaller things the readers found in the text

- **No valid line nests "more than seven deep"** (section 8). A symbol line with a `Parameters` reference nests eight (Java's question 10). A reader that refused past seven would refuse valid texts.
- **The head is left out of section 8's list of sections held to `MAX_SECTION`** (Python's 7, Java's 11). Both refuse a text whose head would pass 64 MiB, and the module accepts it as text and cannot store it. This is the review's finding 9.
- **"A reader caches the rule by a document's folder and the link"** is wrong for a link whose path is empty (`#x`, `?x`), which names the document itself (Java's 5; Python's 9 notes the key). The module keys those by the document. The text should too.
- **Step 5's "put back a leading `/`" can never apply.** The joined path begins with the document's folder (Java's 7). Read for the link's own path, `%2Fsrc/a.ts.md` would name nothing instead of a file.
- **Step 4 and section 2.4 test schemes differently.** Step 4 takes ASCII letters only; 2.4 takes `[A-Za-z][A-Za-z0-9+.-]*`. So after decoding, `a1%3A//x` may name a file and `ab%3A//x` does not (Python's 6, Java's 8).
- **"Characters" in step 9** is undefined: code points or UTF-16 units (Python's 4, Java's 3). They differ only when the matching tail changes length under lowering.
- **A resolved path of exactly `..`** escapes step 6 (Python's 15). No output depends on it.
- **Section 1's "any absolute path"** is checked only in the fields section 2.4 names. A label or a left-out detail may be `/home/me/secret` (Java's 12).
- **Which reason wins across section 6's steps** (Python's 16), the exit status (both), and **files over 2 GiB**, which a Java array cannot hold (Java's 15).

Both readers' remaining questions (the printed graph's bound, refusing the text past its bound, which inflater, memory's constant factor) were answered the same way by each, and agree with the module where a file reaches them.

## Milestone 2: the second adversarial review

The reviewer read the specification whole, then the module whole. Then it read the consumers that read a stored form today: [the scanning page's block](../../../../../../../packages/explorer/src/client/stored-scan.ts), [the page's link handling](../../../../../../../packages/explorer/src/client/reader-links.ts) and [its Markdown links](../../../../../../../packages/explorer/src/client/markdown.ts), and [the static build from a stored form](../../../../../../../scripts/live-docs/visualize-static.ts). The first review's record is [here](../../../../11/2026-11-22/Probes/stored-form-review/README.md), and its cases all hold today.

The findings are [one test file](../../../../../../../packages/stored-form/test/storedForm.review2.test.ts):
- **Expected failures:** each case that breaks a guarantee is written `it.fails`. It passes while the module does what its name says. The day the module is mended it fails, so the gate stays green and honest, and it is then turned into a plain `it`.
- **Passing cases:** each plain `it` is an attack that did not break anything.
- **Running it:** `npx vitest run packages/stored-form/test/storedForm.review2.test.ts` gives 18 passing and 10 expected failures, in about 30 seconds.
- **Checked by hand:** every expected failure was also run as a plain `it`, to see that it fails for the reason its name gives and for no other. For the crash case, the same worker given a short link answers with facts.
- **Beside the package:** the package's tests, the first review's file included, all pass alongside it (109 passed, 10 expected failures). `npm run lint` passes.

[`measure.mts`](measure.mts) measures the costs at sizes the cases do not run, and its tables are below. Times come from a shared machine of 20 cores, at a load of about 3 with two headless runs going, so compare only rows that were run side by side.

### At the top: two guarantees, each broken twice by different means

By the rule for this case (AGENTS.md, roots and builders), mending stops on each, and the simplest design that does not need the guarantee is measured. That is the root's call.

**"A reader's cost is bounded by the file it is handed"** (sections 3.5 and 6). The first review broke it five ways and a rebuilt reader answered them. It breaks twice more:

1. **The link rule's cost per link is the length of the holding file's path** (finding 1). The first review's third finding was mended at the sort that showed it. Its cause, a long path walked once for every item, is still in the link rule: the rule builds the document path and its cache key afresh for every link it reads, and keeps a flattened key for every distinct pair. A 1,249-byte file takes the whole read 22.5 seconds. A 3,966-byte file kills a reader held to 256 MiB. The Java reader found the cost itself, and its two files crash the module's process.
2. **The text export throws on a valid file whose text is within its bound** (finding 2). The first review's second finding was a platform's limit on one call; this is the platform's limit on one string. The bound, 64 times the file and a mebibyte, admits texts longer than the 536,870,888 characters a V8 string holds, from any file of 8.4 MB or more. A large real scan reaches that without padding, since DNN's text is 16 times its stored form.

The two designs the first review named are still the candidates: a budget the host enforces (a worker with a deadline and a memory ceiling), and a text written as a stream rather than as one string. Finding 1 also has a mend at its cause, and the Java reader built and tested it: what a link names depends on the holding document's folder and the link alone. Compute it without concatenating the folder, and cache it by the folder's number rather than its text.

**"Two correct readers can never be shown two different maps from one file"** (section 3.2; sections 4.3.1 and 5) breaks twice, both in the link rule's case-insensitive match:

3. **Step 8 lowers case by "Unicode's default full case mapping", of no version** (finding 3). Unicode adds case pairs in new versions. An extension of a Garay capital (U+10D50, cased from Unicode 16) makes a documentation reference name a file on Node 26 (Unicode 17), and nothing on Python 3.12 or Java 21 (Unicode 15). Documentation makes no wire, so both readers accept the file and draw different maps. The blind readers and the module did exactly this. The same rule's Final_Sigma context is a third way: a reader that lowers one letter at a time, as Go's `strings.ToLower` does, would differ. No such reader was run.
4. **Step 4's "ASCII letters" are not the module's** (finding 4). With the `u` and `i` flags, `/^[a-z]+:\/\//iu` folds `ſ` and `K`. On documentation the module and a reader by the text draw different maps. On a dependency the module refuses the file whose wires such a reader writes. Both blind readers did.

The simplest design that needs no Unicode tables at all is a link rule that folds only ASCII case, or none, matching the extension byte for byte. Every real extension (`.mdmd.md`, `.md`) is ASCII.

### Findings, in rank order

Each names its case in the test file, the file or call, the module's answer, and the sentence it breaks.

#### Breaks a guarantee

**1. A long path times many links: the walk is neither linear in what the file inflates to, nor bounded by it in memory.**
- *The file:* one file whose path is L letters, holding m dependencies that each link `x.mdmd.md`. Its stream is led by empty stored blocks where the facts compress past 64 times.
- *The module:* for every link, `namer` calls `docPathOf`, which joins the location and the path into a new string. It then cuts the folder from that string and joins it with the link into a key, which a `Map` must hash whole and then keeps. Each costs L. Measured with [`measure.mts links`](measure.mts):

  | Path letters L | Links m | File | Inflates to | Whole read | Graph |
  | ---: | ---: | ---: | ---: | ---: | ---: |
  | 1 | 20,000 | 476 B | 80,093 B | 36 ms | 66 ms |
  | 4,096 | 20,000 | 515 B | 88,285 B | 119 ms | 135 ms |
  | 16,384 | 20,000 | 538 B | 112,863 B | 310 ms | 355 ms |
  | 1 | 80,000 | 707 B | 320,093 B | 76 ms | 200 ms |
  | 16,384 | 80,000 | 773 B | 352,863 B | 1,260 ms | 1,368 ms |
  | 65,536 | 80,000 | 869 B | 451,167 B | 4,825 ms | 5,304 ms |
  | 262,144 | 80,000 | 1,249 B | 844,383 B | **22,504 ms** | **20,129 ms** |

- *In memory:* with distinct links, or one long link named from many folders, every key is kept. One link of 1 MiB from 600 folders is a 3,966-byte file; read in a worker held to 256 MiB, the worker dies with `ERR_WORKER_OUT_OF_MEMORY`. The Java reader's two hostile files crash the module's own process, as above.
- *In the text form:* `scanOfText` of a 1.48 MB text whose one symbol line holds 40,000 links, under a path of 65,536 letters, takes 2,860 ms. With a path of one letter, a 1.28 MB text takes 140 ms (`measure.mts text-links`). The writer has the same cost, for a scanner handed a folder with such a path.
- *The sentences:* section 6, "its time is the walk's, linear in what the file inflates to" and "its memory is what the file inflates to"; "It never hangs and never fails in any other way".
- *Cases:* "the walk's time is linear in what the file inflates to…" (a 713-byte file read in 2,472 ms, against 77 ms for one that inflates as much), and "for any bytes, facts or a refusal and never a crash…".

**2. A valid file whose text is within the bound makes `textOf` throw.**
- *The file:* one file with a path of 1,000 letters and 500,000 empty symbols. Its records are led by empty stored blocks to 8,555,685 bytes, so that the text's bound (548,612,416) admits the text (about 548,000,000 bytes).
- *The module:* `textOf` rejects with `RangeError: Invalid string length` after 4.7 s, holding 727 MiB. `writeText` joins every line into one string, and V8's longest string is 536,870,888 characters.
- *The sentences:* section 6, a reader "never fails in any other way"; section 3.5, "the text requires that a file whose text is within the bound be written as text".
- *Case:* "for any bytes, facts or a refusal and never a throw of another kind…".

**3. One file, two maps, from two correct readers: the case mapping has no version.**
- *The file:* location `d` with extension `.𐵐` (U+10D50). File `x` has one documentation reference, `y.𐵰` (U+10D70), and there is a file `y`.
- *The module:* `x`'s documentation names `y`, and `y` is documented by `x`. The blind readers in Python 3.12 and Java 21 name nothing. All three accept the file.
- *The sentences:* section 3.2, "So two correct readers can never be shown two different maps from one file"; section 4.3.1, step 8.
- *Case:* "two correct readers give one map…". It asserts what a reader on every version gives. A mend that names one Unicode version instead would rewrite the case.

**4. The module's step 4 folds `ſ` and `K`.**
- *The files:* `a` with documentation references `ſ://x.md` and `K://y.md`, beside the files `ſ:/x` and `K:/y`. And `a` with a dependency `ſ://x.md`, set down again with the wire the text's rule gives.
- *The module:* the first file is read with no documentation. The second is refused: "the wires of "a" are not those its links name".
- *The sentence:* section 4.3.1, step 4, "A link whose decoded path begins with ASCII letters followed by `://`".
- *Cases:* "the link rule's step 4 names a scheme of ASCII letters only…" and "…and so the module refuses the file whose wires are those the text's link rule gives".

**5. The writer takes a fact the layout cannot hold, and the write is lost.**
- *The call:* `createWriter`; then `add` of a file whose authored words are 64 MiB and one byte; then `add` of another file; then `finish`.
- *The module:* the first `add` is taken. `finish` refuses: "a section of 67108874 bytes is past the layout's 67108864". Nothing checks a file's own strings and records against `MAX_SECTION` when it is added.
- *When the file is not the last:* the writer instead refuses the 256th file, which holds nothing wrong, and keeps it, since its path is pushed before the flush that refuses. Measured: the writer then holds 256 files, takes a 257th into the same group, and can never finish.
- *The sentences:* section 7.1, "a fact the layout cannot hold as it is" is refused, and "A refused file leaves the writer as it was, so a host may count it as left out and go on". Section 3.5, "A writer refuses facts that would need more".
- *Case:* "a fact the layout cannot hold is refused when its file is added…".

#### A gap between the text and the module, or the text and what it protects

**6. A document path can land on a scanned file.**
- *The scan:* root `src`, with base layer and extension empty, and the files `a.ts` and `src/a.ts`. The document of `a.ts` is `src/a.ts`, which is the scanned file.
- *The module:* writes and reads it, as the text's rule allows.
- *The sentences:* section 4.1 refuses an all-empty location because "an empty location would give `src/a.ts` the document path `src/a.ts`, causing generated documents to collide with and overwrite scanned source files". Section 9 names the case only "when `root` and `baseLayer` are empty".
- *Other ways to the same collision:* a root or base layer that is itself a scanned folder. An extension of `.` gives it on Windows, which trims a trailing dot (`a.ts.` is `a.ts`).
- *Case:* "no document path lands on a scanned file…".

**7. A stored link names a scheme or another host as a browser reads it.**
- *The links:* ` javascript:alert(1)`, `java⇥script:alert(1)` (a tab), `jav␊ascript:alert(1)` (a line break), U+0001 then `javascript:alert(1)`, ` //evil.example/x`, `⇥//evil.example/x`, and ` https://evil.example/x`.
- *The module:* stores every one. Section 2.4's rule tests the link's first characters as written. The WHATWG URL parser (Node's `URL`, the independent oracle here) drops leading spaces and controls, and every tab and line break, before it reads a scheme. Against a base of the holding document, each link parses as `javascript:` or as the host `evil.example`.
- *What the product does with them today:* nothing harmful.
  - The page's link handler ([`reader-links.ts`](../../../../../../../packages/explorer/src/client/reader-links.ts)) never puts a stored link into an address, except for `https:`, `mailto:` and `//`, which the stored form refuses literally.
  - Its Markdown renderer ([`markdown.ts`](../../../../../../../packages/explorer/src/client/markdown.ts), `defaultLink`) already reads a scheme as a browser does.
- *Why it is still a finding:* the gap is in the specification. Section 2.4 says "This one rule refuses `file:`, `https:`, `http:`, `javascript:`, `data:`… and any other scheme", and as a browser reads a link, it does not. A Markdown export would add a third reading: CommonMark decodes character references in a destination, so `javascript&#58;alert(1)` is stored and renders as `javascript:`.
- *Case:* "a stored link names no URI scheme and no other host, as a browser's URL parser reads it…".

**8. The reader's window is not 8 MiB when the next section is larger** (read, not run). Section 6 says the reader inflates "ahead of the one it checks only within a constant: at most 8 MiB of raw bytes". The module's `topUp` starts the next section whenever nothing else is in flight (`inFlight === 0 || …`). So while one section is checked, a following section of up to 64 MiB inflates. The cost is still bounded by a constant, but it is `MAX_SECTION`, not `READ_AHEAD`.

**9. A text that no file holds: a head past 64 MiB.** One left-out detail of 64 MiB is a valid text by section 8's list, which sizes the strings, records, paths and wires but not the head. The module's `scanOfText` accepts it, and `bytesOfText` refuses it. This is the first review's eighth finding again, by a different means, and both blind readers' question.
- *Case:* "a valid text is exactly the text of some valid file…".

**10. The text's own errors the blind readers found** (above, under the reading's finding 4): nesting is eight deep, not seven; the cache's key for a link with an empty path; the dead "leading `/`" clause.

#### A weakness of the tests

**11. The package's fuzzer still calls only `readScan`, `resumeFrom`, `textOf` and `writeScan`.**
- The first review found the quick open, `file(i)`, the graph and the text parser never fuzzed. Its fuzzer has since gained mutants below the hash, and the first review's case on reaching a section's grammar passes.
- This review's cases call the rest:
  - 525 mutants of three bases through `openScan`, `file(i)` at five indexes, and `graphOf`;
  - 400 mutants of a text through `scanOfText`, each written back to bytes and to text again;
  - nesting a million deep.
- None broke. They are cases here, not part of the fuzzer.
- Nothing the package's tests run reaches finding 1, since its scans' paths are short. A hostile file of that shape, like the Java reader's, belongs in the fuzzer's bases.

#### Remarks

- **A refusal carries the hostile string whole.** A path of 4 MiB with a backslash is refused with a reason of 4,194,338 characters. A link holding U+202E is refused with the control in its reason. The page shows a refusal as text ([`scanner-ui.ts`](../../../../../../../packages/explorer/src/client/scanner-ui.ts), `showWelcome`), so it runs nothing, but it does show megabytes and reversed text. Section 6 fixes no wording, and section 9 does not say a refusal's reason is untrusted too.
- **Bidirectional controls are refused in paths, links, folders and the extension, and nowhere else.** A symbol's name, a slug, an authored word, or a dependency's label (which a viewer shows as a path, `./b`) may hold U+202E. Section 2.4 says so plainly. The first review's `‮gnp.exe` still shows as `exe.png` when it is a label.
- **The writer hands the host its end frame before it refuses to finish.** Past the inflation bound, `finish` sets down the paths, the wires and the end, hands each to `onBytes`, marks itself finished, and only then refuses. A host appending the pieces holds a finished file that every reader refuses.
- **Windows' "best fit".** A path may hold U+FF0F and U+FF3C, the full-width solidus and reverse solidus. A program on Windows that writes through the ANSI file functions maps them to `/` and `\`, so `a／..／..／x` climbs out of its folder. Section 9's list leaves this out. Node writes through the wide functions, so it is not affected. Not run.

### Attacked, and not broken

For each first-review finding, a second case of the same kind, made by different means:
- **The text's path on every line** (its 1): one 32 KiB string named on 20,000 lines as a documentation reference's element, from 7 KB of file. It is refused in under a second, with "the file itself is valid". The text is now counted as it is written.
- **A spread call per line** (its 2): a text of 300,000 entry lines is written. (The platform's limit on one string is finding 2.)
- **The sorts walking shared paths** (its 3): mended at the sort; broken again at the link rule (finding 1).
- **Inflating every frame first** (its 4): a file whose first records section names a string past the next new one, ahead of 156 whole sections that inflate to 31 MB, four times the reader's window. The whole read refuses it within ten times the quick open plus half a second.
- **Memory per byte of the file** (its 5): what the walk keeps, measured with `measure.mts memory`. Every case is within the first review's own bound of 48 MiB plus 64 bytes per byte of the file:

  | A file of | File | Inflates to | Held after the whole read | Per byte of the file | Per byte inflated |
  | --- | ---: | ---: | ---: | ---: | ---: |
  | 200,000 empty files | 755,930 B | 3,535,551 B | 43.8 MiB | 61 B | 13.0 B |
  | one file naming 1,000,000 distinct strings | 4,166,340 B | 7,935,571 B | 20.0 MiB | 5 B | 2.6 B |
  | 200,000 files, each with a wire | 2,131,525 B | 6,972,747 B | 65.3 MiB | 32 B | 9.8 B |

  The constant is 3 to 13 bytes held for each byte inflated, so section 6's "its memory is what the file inflates to" holds in order, not in size. These files compress three to five times, far from the 64-times bound, and facts made of many distinct strings cannot compress much further. (Finding 1's keys are outside this.)
- **Many tiny sections:** 100, 400 and 1,600 sections of 256 empty files read at 249 to 341 ms per megabyte inflated (`measure.mts sections`), which is linear.
- **The end line read by its value** (its 6): the location, scanner, left-out and format lines, each written with a space, `2.0`, `2e0`, a `\u` escape or one member more, are all refused. Every line is now written again and compared.
- **`__proto__`** (its 7): files named `__defineGetter__`, `constructor`, `hasOwnProperty`, `toString` and `valueOf`, each linking the next. The whole graph holds all five, and answers nothing for `isPrototypeOf`.
- **Schemes in links** (its 10): `HTTPS://x`, `JavaScript:x`, `x+y-z.w:q`, `z:`, `\\server\share`, `/etc/passwd` and a link holding U+2069 are all refused. `%68ttps://a.md` is stored and, by step 4 after decoding, names nothing. (How a browser reads links is finding 7.)
- **The link rule, step by step:** thirteen links covering percent-decoding once (`%2541` is `%41`), invalid UTF-8 kept as written, the query, the second `#`, an empty fragment, `..` encoded as `%2F`, the extension's case, a scheme after decoding and an empty rest. Each gives what section 4.3.1 says. The blind readers agreed on the 23 links of `made-link-rule` and the 20 paths of `made-paths-allowed`.
- **One set of facts, one name:** the text, read back, written to bytes and read again, is itself. Of 400 mutants of a text, each one accepted is the one text of its facts.
- **Refusals:** a text nested a million deep, in an array or in an object, is refused and not thrown. So are an empty text, a lone line break, two line breaks, a trailing empty line, U+2028 in place of a line break, and a byte-order mark.
- **The inflaters at RFC 1951's corners** (section 3.2's "unmeasured"): [`inflaters/gen.mjs`](inflaters/gen.mjs) made fifteen raw deflate streams. Three inflaters read them ([`results-node.tsv`](inflaters/results-node.tsv), [`results-python.tsv`](inflaters/results-python.tsv), [`results-go.tsv`](inflaters/results-go.tsv)): Node 26's zlib (Chromium's, `1.3.2.1-motley`), Python 3.12's zlib 1.3.1, and Go's `compress/flate`, which shares no code with zlib. All three gave the same verdict on every stream:
  - *Refused by all three:* distance codes 30 and 31, length codes 286 and 287, block type 3, a distance past the output, a block never ended, an incomplete and an over-subscribed literal code, an incomplete distance code of two codes, and a repeat with nothing before it.
  - *Accepted by all three, with the same bytes:* bits set after the final block, a distance code of no codes, and a distance code of one code, used or unused.

  No split was found, on streams built to look for one. The Java reader measured the JDK's zlib the same way (its question 13).
- **The saved page's block:** the scan is base64 inside `<script type="application/octet-stream">`. The base64 alphabet holds no `<`, so nothing in a scan can end the block early. The scan's metadata is JSON with `</` and `<!--` escaped. A block that is not a scan is read by `readScan` and refused, and the page shows the refusal as text. (Its length and its controls are a remark above.)

### Not reached

- A browser tab: Chromium's `DecompressionStream`, and findings 1 and 2 inside a tab. The tab's V8 has the same string limit.
- The Explorer's handling, after `graphOf`, of paths such as `__proto__`, and of a 64 MiB path in its layout.
- The first review's check-removal run, which takes every refusal out once and runs every suite against it. It took the first review well over an hour, and the 15 cases added on 2026-11-25 were not measured against it.
- `resumeFrom` on crafted prefixes, beyond reading its code against section 7.2.
- An inflater that splits from zlib, and a reader that lowers case one letter at a time (Go's `strings.ToLower`, .NET's `ToLowerInvariant`) on the Final_Sigma sample.

## Cost, as the programs report it

**$15.39** in all: the Python implementer $6.81 (1,950 s, 43 turns), the Java implementer $8.28 (2,530 s, 53 turns), and the two blindness checks $0.17 and $0.13.

## Files

- [`blind-implementer.mjs`](blind-implementer.mjs), [`compare.mjs`](compare.mjs), [`peak.py`](peak.py): the second reading's harness and comparison, changed as said above.
- [`samples.ts`](samples.ts): makes the samples and records the module's answers. Run it as `npx tsx --tsconfig ./tsconfig.base.json <this folder>/samples.ts made | corpus | refusals | second | third | answers` from the repository's root, with the arguments that "Running a third reading" in the second reading's record gives. `third <dir>` is new.
- [`module-answers.json`](module-answers.json): every sample's SHA-256 and the module's answer, by folder. That covers the corpora, the made scans, the refusals, the second and third readings' own files, the Python reader's own, and the Java reader's own (`java-own-refuse`, `java-own-text`, `java-own-other`). The two Java files the module cannot answer are named above by their hashes. They are made again by the Java reader's [`tests/Hostile.java`](java-reader/tests/Hostile.java). The corpora and the samples are not committed; `samples.ts` makes them again deterministically.
- [`shown/`](shown/): exactly what each blind folder held.
- [`python-reader/`](python-reader/) and [`java-reader/`](java-reader/): the two programs, questions, refusals and test scripts, unchanged, without the files their tests build, the Java reader's `build/`, or Python's `__pycache__`.
- [`runs/`](runs/): each check's and implementer's prompt, answer, usage and cost; each comparison's tally and every result (`compare-*.json`).
- [`measure.mts`](measure.mts): the review's measurements (`links`, `memory`, `sections`, `text-links`).
- [`inflaters/`](inflaters/): the fifteen corner-case streams' maker, the Go and Python inflaters' drivers, and the three inflaters' verdicts.
- The review's cases are [`packages/stored-form/test/storedForm.review2.test.ts`](../../../../../../../packages/stored-form/test/storedForm.review2.test.ts).
