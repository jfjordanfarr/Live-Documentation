# Questions on the specification

Each question is one place where `specification.md` did not tell me enough to write a line of
`reader.py`, said two different things, or leaned on something from outside itself. Each says
which section it is about, what is missing or in conflict, and what I chose. The choices are
in the code; to change one, change the place named.

## 1. Must `read` print the text of a valid file whose text passes the text bound?

**Section:** 3.5 (the text export's bound), against the task's `read` mode.
**What is missing or in conflict:** The task says that for a valid file, `read` prints its text
and nothing else. Section 3.5 lets a reader either write such a text or refuse it ("Past it,
writing and refusing are both correct"), and requires that a refusal say it refuses the text,
not the file. Writing it costs time and output without limit (a 7 KB file can have a 300 MB
text), and the task also says the program must never use more time or memory than the
specification allows.
**Choice:** I refuse. Once the text would pass `64 × (file length) + 1,048,576` bytes (UTF-8,
line breaks included), `read` prints one line, `refused: the text export is refused, not the
file: the file is valid, ...`. The text is built in memory and only printed once it is known to
fit, so no partial text is ever printed. A text within the bound is always printed.

## 2. Is the printed graph held to the text's bound?

**Section:** 5 ("Printing a whole graph as text is not bounded by the file's size") and 6 ("a
consumer printing a stranger's graph owes it the text's bound"), against the task's `graph` mode.
**What is missing or in conflict:** The task says to print the graph of every valid file. Section
6 says that printing a graph is the consumer's act, and that the consumer owes it the text's
bound. It does not say whether that is a "may" (as for the text) or a "must", nor exactly what
is counted.
**Choice:** `graph` is a consumer that prints, so I apply the same bound to the JSON it prints
(UTF-8 bytes, my final newline included). Past it, `graph` prints one line, `refused: the
printed graph is refused, not the file: the file is valid, ...`.

## 3. Which lowercase mapping, and which Unicode version, does the link rule use?

**Section:** 4.3.1, step 8 ("Lower case is by Unicode's default full case mapping, not by any
locale's").
**What is missing or in conflict:** "Default full case mapping" leaves two things open. (a)
Unicode's default lowercasing includes one context-sensitive mapping, Final_Sigma: `Σ` becomes
`ς` at the end of a word and `σ` elsewhere. Some libraries apply it and some map each character
alone. Step 8 lowercases the rest and the extension separately, so with an extension such as
`.Σ` the two kinds of library disagree on whether a link names a file. (b) The specification
names no Unicode version, and the case tables change between versions.
**Choice:** I use Python's `str.lower()`. It applies the full mappings (`İ` → `i̇`) and
Final_Sigma, and it uses Unicode 15.1 in Python 3.13. As I understand it, ECMAScript's
`toLowerCase` also applies Final_Sigma.

## 4. In step 9 of the link rule, what is a "character"?

**Section:** 4.3.1, step 9 ("the rest without its last as many characters as the extension has").
**What is missing or in conflict:** It doesn't say whether a character is a code point, a UTF-16
code unit (what a JavaScript string's `length` counts) or a byte. These differ when the
extension holds a character above U+FFFF, or any non-ASCII character if the unit is a byte.
Since step 8 compares lowercased forms and lowercasing can change the length (`İ` becomes two
code points), it also doesn't say whether the extension's length is taken before or after
lowercasing.
**Choice:** Code points, counted in the extension as written (not lowercased), and removed from
the rest as written (not lowercased).

## 5. How exactly is a link's path percent-decoded?

**Section:** 4.3.1, step 3.
**What is missing or in conflict:** It doesn't say whether "hexadecimal digits" includes
lowercase `a`–`f`. It also doesn't say whether well-formedness is judged per escape or over the
whole decoded path. Section 2.1 of the text uses "hexadecimal" only for its own lowercase output.
**Choice:** Both cases of hex digits are accepted. The whole path is decoded as bytes and then
checked as UTF-8 once. If any `%` lacks two hex digits, or the result is not well-formed, the
path is used exactly as written.

## 6. Step 4's scheme test differs from section 2.4's scheme test

**Section:** 4.3.1 step 4 against 2.4.
**What is missing or in conflict:** Section 2.4 refuses links that begin
`[A-Za-z][A-Za-z0-9+.-]*:`. Step 4 makes a link name nothing when its *decoded* path begins
"with ASCII letters followed by `://`". That excludes digits, `+`, `-` and `.`, so after
decoding, `a1%3A//x` names something while `ab%3A//x` does not. I could not tell whether the
difference is meant.
**Choice:** I followed step 4 literally: one or more ASCII letters, then `://`.

## 7. Is the head held to `MAX_SECTION` when judging a text?

**Section:** 8 ("A valid text ... every section the layout would set down for these facts within
`MAX_SECTION`: the strings ..., the group's records, the paths and the wires"), against 3.5
("A section's `rawLength` is at most 64 MiB") and 8 ("Equivalently, a valid text is exactly the
text a reader writes for some valid file").
**What is missing or in conflict:** Section 8's list leaves out the head. Yet a head of more than
64 MiB (a very long left-out list, say) can never be stored, since every reader refuses it, so
the "equivalently" sentence says such a text is invalid.
**Choice:** `name` holds every section to `MAX_SECTION`, the head included.

## 8. How much memory may a reader use per byte inflated?

**Section:** 6 ("its memory is what the file inflates to, bounded by section 3.5") and 3.5.
**What is missing or in conflict:** Section 6 also reports that a reader's objects once cost
about 2,000 bytes per byte of file, "against the 64 the bound reckons". So a constant factor
over the inflated bytes is plainly at issue, but no allowed factor is given. Any reader in a
language with object headers pays some factor.
**Choice:** The reader keeps the string table as one byte buffer plus an array of offsets, with
an open-addressing hash table of numbers to refuse duplicates. It keeps the paths, the wires
and inbound wires in flat arrays, and each records section's inflated bytes. It builds no
file's facts. For the text and the graph it decodes one record at a time and writes as it
decodes. Python objects remain where the spec itself calls for lookups: a dictionary from each
path to its file number, the link-rule cache, a set of each file's targets while that file is
checked, and the documented-by lists. On my tests, peak memory was 140 MB for a 2.2 MB file of
40,000 files (26 MB of text). The output is buffered (see question 1), and the buffer is held
to the bound.

## 9. How large may the link-rule cache grow?

**Section:** 4.3.1 ("A reader caches the rule by a document's folder and the link, since links
repeat within a folder").
**What is missing or in conflict:** The cache is described, but neither its key for links with
an empty path (those resolve to the document itself, not its folder) nor any bound on its size.
Without a cache, a long link or a long folder named many times costs time out of proportion
to the file. With an unbounded cache, memory grows with every distinct (folder, link) pair.
**Choice:** The key is (the document's folder, the link), or (the document path, the link) when
the link's path is empty. The cache is cleared when it reaches 2^20 entries. Results don't
change; only speed does.

## 10. A source's `sourcePath` is checked as a link, not a path

**Section:** 4.3 ("`symbolLink`, `declarerLink`, `sourcePath`, `link`, the cited-by link and
`fromLink` are links") against the field's name and section 1 ("any absolute path").
**What is missing or in conflict:** The name `sourcePath` suggests a path (section 2.4's stricter
rules, which forbid `..`). But section 4.3 lists it among links, and the sample holds
`"../../src/a.ts"`, which is not a valid path.
**Choice:** Checked as a link, as section 4.3 says. The sample agrees.

## 11. Refusing a list's count early inside records

**Section:** 2.1 ("A reader may refuse sooner where it knows an item takes more: a left-out entry
takes at least 3 bytes, and a path in the paths section at least 2").
**What is missing or in conflict:** Section 2.1 gives these least sizes only for a few items. It
doesn't say whether a reader may use other items' least sizes as well. It does say that none
of these early refusals changes which files are accepted.
**Choice:** Inside records I refuse a count larger than the bytes left divided by the least size
its item can take by the grammar of section 4.3: entry 2, symbol 7, reference 2, parameter 2,
type 2, section 2, documentation reference 2, dependency 3, cited-by 2, re-export 3. Each such
list would run out of bytes anyway, so the accepted files are the same.

## 12. Which inflater's verdict counts, and what may a reader rely on?

**Section:** 3.2 ("Where two inflaters may differ ... A reader refuses whatever its inflater
refuses").
**What is missing or in conflict:** Acceptance of an edge-case deflate stream (incomplete Huffman
codes, reserved codes, bits after the final block) is left to the inflater. Two correct
readers can therefore disagree on whether a file is valid. The spec doesn't name an inflater
or its version.
**Choice:** Python's `zlib` module (the zlib library it links), raw mode (`wbits = -15`). A
stream is refused when zlib raises an error. It is also refused when the stream does not
reach its end, when a whole byte follows its end, or when it gives more or fewer bytes than
`rawLength`. Inflation never asks for more than `rawLength + 1` bytes.

## 13. Exit status, usage errors and unreadable files

**Section:** none. Section 6 and the task speak of output, not of exit status, arguments or files
that can't be opened.
**What is missing or in conflict:** Nothing says what the program does when it can't open its file
or is called wrongly, or what exit status it returns.
**Choice:** In every case the program prints one line starting `refused:`. It exits 0 when it
printed an answer, 1 when it refused, and 2 for a usage error. As a last safety net, any
exception I did not foresee prints `refused: internal error (...)` instead of a traceback. In
all my tests and fuzzing that line never appeared.

## 14. How is the graph written as JSON?

**Section:** 5 ("consumers serializing it as JSON use UTF-8 JSON"), and the task.
**What is missing or in conflict:** Section 5 fixes members and values but no string escaping. It
gives `typeOnly` as "(true)" without saying it is a JSON boolean.
**Choice:** I write strings by section 8.1's rules, with `typeOnly` as JSON `true` and no
whitespace, then end the output with one newline. Members are in this order: an edge's `kind`,
`label`, `link`, `to`, `toSymbol`, `from`, `parameter`, `typeOnly`, `basis`; a documentation
item's `label`, `link`, `to`, `element`, `toSymbol`, `from`. Section 5 lists them in that order.

## 15. A resolved path of exactly `..`

**Section:** 4.3.1, step 6 ("A resolved path beginning with `../` or `/` names nothing").
**What is missing or in conflict:** A link can resolve to exactly `..`, with no slash after it, and
step 6 does not catch that. Steps 7 to 9 then decide. With a non-empty prefix it names nothing.
With an empty prefix it can only "name" `.` or nothing, and neither is ever a scanned path. So
no output depends on it. Still, the text reads as if `..` was meant to be caught.
**Choice:** Followed the steps literally. As far as I can tell no output can differ.

## 16. Does the order of section 6's steps decide which reason a refusal gives?

**Section:** 6 ("A reader does, in this order: 1. ... 6.", and "This specification fixes which
inputs are accepted and which are refused, not the exact wording of a refusal or which reason
wins when an input breaks several rules within a step").
**What is missing or in conflict:** The closing sentence frees the choice of reason only *within* a
step. That suggests that across steps, the earlier step's reason should win. Example: a frame
out of order (step 3) followed by a header that breaks a limit (step 2) should then be refused
for the limit. The spec never says so outright. It also doesn't say into which step two
checks fall: a byte after the end frame, and an unfinished file (no end frame).
**Choice:** I follow the steps in order. First the signature. Then every header up to the end
frame, each checked for its kind, the three limits and `storedLength`, so that an unfinished
file or a byte after the end is found here. Then frame order and counts. Then the end, then
the head, paths and wires, then strings and records in order. Within a step, the first rule
broken gives the reason.

## 17. `name` of a text whose facts inflate past the inflation bound

**Section:** 3.5 ("a content name from such a text may be given by one and refused by the other")
and 8 ("The inflation bound of section 3.5 is not among these checks").
**What is missing or in conflict:** The two sections agree. I note only that `name` therefore names
some texts whose facts might not be storable within the inflation bound by every writer.
**Choice:** `name` does not apply the inflation bound. It lays the file out with stored
(uncompressed) deflate blocks, which section 3.4 allows because the name does not depend on
compression.
