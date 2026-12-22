# The Stored Form of a Scan's Facts

_Current specification as of 2026-12-22 (layout version 7). Implemented in `packages/stored-form/src/storedForm.ts` and used in production as the sole live scan substrate (`<root>/scan.fpk`, derived and gitignored) by `live-documentation:generate` (`storedFormSink.ts`), `live-documentation:export-markdown`, `live-documentation:lint`, `live-documentation:inspect`, `live-documentation:link`, `live-documentation:board`, `live-documentation:visualize`, `live-documentation:scanner`, the single-file browser scanning page (`live-documentation-scanner.html`), and `proof:real-repositories`. Format names, magic bytes, extension (`.fpk`), and text header remain provisional until a 1.0 release._

_Written so an independent reader can be implemented from this specification alone. **Blind readings and adversarial reviews:** two blind readings (Python and Go) ran on 2026-11-22 ([record](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/Probes/stored-form-second-reader/README.md)); a third blind reading (Python and Java, agreeing on `2,560 / 2,570` comparisons) and a second independent adversarial review ran on 2026-12-03 ([record](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/stored-form-third-reading/README.md)). Layout version 2 (2026-12-08) replaced relative Markdown links on dependencies, type references, and documentation references with canonical target paths (`to`, optional `toSymbol`), per-`add` `MAX_SECTION` rollback, and streaming `writeTextLines`. Layout version 3 (2026-12-10) completed canonicalization by retiring mirror-era layout metadata (`baseLayer`, `extension`, `file.layer`, and relative display-link strings) so every reference field stores canonical workspace-relative paths, anchor slugs, and one-based source line numbers directly. Layout version 4 records the optional source symbol on a dependency line, including one that has no target in this scan. Where the reference module and this text disagree, this text is authoritative. Sentences marked **Provenance** provide non-normative pointers to the reference implementation. Research benchmarks: [2026-11-21 stored-form research](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Research/stored-form/README.md) and [module measurements](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/Probes/stored-form-module/README.md)._

## 1. What it is

A **scan** is what was read from one folder: for each file of the folder that was kept, the facts a reader of its language found in it. The stored form keeps one scan in one file, in a compact binary **layout**, and says exactly the same facts in a **text form** of one fact a line. Each converts to the other without loss, and each has one form for one set of facts: one set of facts gives one text and one set of uncompressed sections (section 3.4 says what may differ).

The owner's words that govern it (2026-11-21): of binary stored and text exported on demand, "Agreed. Yeah looks like this will have to be our lean."; that the data format should be "useful to more than one project, and could hopefully be visualized in more than one way"; and that it be "quite ironclad in its security guarantees. New file formats take on some risks."

**What a scan holds.** For each file: its path, top-level description, the names, kinds, slugs, and source lines of its public symbols, for a symbol that shares its name with another of its file the type that holds it and the names and shape of its parameter types (section 4.3), the text of their documentation comments, the words a person wrote about it, its dependency labels, and direct canonical workspace-relative target paths (with optional symbol anchor slugs) across dependencies, type references, documentation references, entry declarers, citing documents, and re-export origins. **What it never holds:** a file's contents beyond those comments, a hash or other fingerprint of a file's contents or of a parameter list, and an absolute path in any path field: a reader refuses one there (section 2.4). The other strings (labels, names, descriptions, authored words, the scanner, what was left out) are the scanned files' and the scanner's own words, are not checked, and may hold anything, an absolute path among them. (Corrected on 2026-12-03 from "any absolute path", which the checks never promised: the third blind reading's Java reader, its question 12.) **What it says it left out:** its head lists what the scanner left out, each with a reason, a count and a detail, such as files left out by the configuration's patterns. The scanner fills that list; the layout carries it and does not judge it.

## 2. Conventions

A sentence marked **Provenance** names a reference implementation, its tests or a platform for context only; it is non-normative and no rule of this specification rests on it.

### 2.1 Numbers

- **u8** is one byte. **u32** is four bytes, little-endian, unsigned.
- **varint** is an unsigned number from 0 to 2^32 − 1, seven bits a byte, least significant group first, the high bit set on every byte but the last (LEB128). It is at most five bytes, and it is written in its shortest form: a last byte of 0 after any earlier byte is refused, as is a value above 2^32 − 1 and a sixth byte.
- **varint53** is an unsigned whole number from 0 to 2^53 − 1, encoded as LEB128 like `varint` in at most eight bytes, in its shortest form: a last byte of 0 after any earlier byte is refused, as is an eighth byte above `0x0f` (values above 2^53 − 1) and a ninth byte.
- A **count** is a varint that says how many items follow. Every item takes at least one byte, so a count larger than the bytes left in its section is refused before anything is made for it.
  - A reader may refuse sooner where it knows an item takes more: a left-out entry takes at least 3 bytes, a nested-repository entry at least 5, and a path in the paths section at least 2.
  - A frame's `count` may likewise be refused from its header alone, before anything is inflated, when it exceeds what its section's raw length can hold:
    - a string takes at least 1 byte;
    - a record 6 (its path, mark, authored words, and its three counts of entries, symbols and dependencies);
    - a path 2;
    - a file's wires 1.
  - None of these changes which files are accepted. Each refuses only what would run out of bytes anyway.
- A **mark** is a varint whose bits say which optional fields follow. A bit the layout does not define for that mark is refused.

### 2.2 Strings

A **string** is a sequence of Unicode scalar values: code points from U+0000 to U+10FFFF, other than the surrogates U+D800 to U+DFFF. It is stored as UTF-8 (RFC 3629).

- **A reader decodes strictly.** It refuses any byte sequence that is not well-formed UTF-8 by the Unicode Standard's table of well-formed byte sequences (chapter 3, table 3-7): an overlong form, an encoded surrogate (`ED A0 80` to `ED BF BF`), a code point above U+10FFFF, a byte that cannot begin or continue a sequence, and a sequence cut short. A byte-order mark is not removed: U+FEFF at the start of a string is part of the string.
- **A writer refuses a string it cannot store as UTF-8.** In a language whose strings are UTF-16, that is a string holding an unpaired surrogate.
- **Two strings are equal when their UTF-8 bytes are equal.** No normalization is applied: `é` as one code point and as `e` with a combining accent are two strings.
- No string is ever interpreted by the layout (section 9).

Two ways a string appears:
- **text** (in the head and the strings section): a varint byte length, then that many bytes.
- **sid** (in records): a varint, the number of a string in the scan's string table (section 4.2).

### 2.3 Path order

Files are kept in **path order**: by the bytes of their paths' UTF-8, compared byte by byte as unsigned numbers, a path that is a prefix of another coming first.
- This is the order of their code points, and the order a reader in any language gets by comparing bytes, as git orders the names in a tree.
- A reader whose strings are UTF-16 does not get it by comparing code units. A code point above U+FFFF is a pair of units from U+D800 to U+DFFF, which compare below the single units from U+E000 to U+FFFF. Where the first units that differ are one such pair's and one unit from U+E000 up, the pair's path comes after. (**Provenance:** the module's `comparePaths` does this.)
- Every other sort in this specification is by this order too: the wires' files (by number, which is this order), a file's outbound and inbound paths.
- Two paths may differ only by case. The layout does not refuse them, though Windows cannot hold both.

### 2.4 Paths, anchors and folders

The checks below compare characters as ASCII: `A` to `Z` and `a` to `z` are the letters, `0` to `9` are the digits, and case is folded only where it says so.

The **Unicode bidirectional controls** refused below are the twelve characters U+061C, U+200E, U+200F, U+202A to U+202E, and U+2066 to U+2069 (Trojan Source display-spoofing controls).

- A **path** is a file's place in the scanned folder, with `/` (U+002F) between segments. A reader refuses anything else wherever a path is kept (file paths, direct `to` targets, entry `declarer`, `citedBy` entries, and re-export `from.to`). A path:
  - is not empty;
  - does not begin with `/`;
  - holds no `\` (U+005C) anywhere (so a path can never act as a directory separator or climb out on Windows);
  - does not begin with an ASCII letter followed by `:` (a drive, as `C:`). This has a cost. On a system whose names may hold a colon, some files cannot be stored: a file at the scanned folder's top named like `a:b.txt`, and every file inside a top folder named so (`c:dir/x.ts`). Only a path's first two characters are tested for a drive, so `src/a:b.txt` is stored. A scanner leaves an unstorable file out and lists it, with its reason, among what the head says was left out;
  - does not begin with `file:` in any mix of ASCII case;
  - holds no U+0000 and no Unicode bidirectional control;
  - has no segment, between slashes, that is empty, `.` or `..`.
- An **anchor** (`slug` on symbols, entries, and re-exports, `from` on dependencies, `toSymbol` on targets) is a symbol anchor slug. An anchor:
  - is not empty (`""` is refused);
  - holds no ASCII C0 control (U+0000 to U+001F), no DEL (U+007F), no `#` (U+0023), and no Unicode bidirectional control;
  - when used as `toSymbol`, is allowed only when its enclosing target path (`to`) is present.
- A **folder** (`root` in the head) is empty (`""`, allowed for portable or browser scans) or a path (so when non-empty it refuses `\`, U+0000, Unicode bidirectional controls, absolute prefixes and empty, `.` or `..` segments).
- Other strings in records (labels, symbol names, kinds, flags, qualifiers, elements, section titles and lines, descriptions, authored words) are arbitrary strings of Unicode scalar values (section 2.2) and are not checked by the rules of this section.

## 3. The file

```
file    = signature frame*
signature = 89 46 50 4B 0D 0A 1A 0A          (provisional)
frame   = kind:u8 count:u32 rawLength:u32 storedLength:u32 hash:32 bytes  stored:storedLength bytes
```

### 3.1 The signature

Eight bytes, `89 46 50 4B 0D 0A 1A 0A`, shaped as PNG's: a high byte, three letters (provisional), a CR LF, a ^Z and an LF, so that a transfer that changes line endings or drops the high bit is caught at once. Anything else is refused.

### 3.2 Frames

Each section is a frame. Its 45-byte header is:

| Field | Size | What it says |
| --- | --- | --- |
| `kind` | u8 | 1 head, 2 strings, 3 records, 4 paths, 5 wires, 6 end. Any other is refused. |
| `count` | u32 | Strings: how many. Records: how many files. Paths and wires: how many files in the scan. Head: 0. End: how many frames come before it. |
| `rawLength` | u32 | The section's length uncompressed. |
| `storedLength` | u32 | The length of the stored bytes that follow. |
| `hash` | 32 bytes | SHA-256 of the section's uncompressed bytes. |

`stored` is the section compressed as a raw deflate stream (RFC 1951, no zlib or gzip wrapping). It must inflate to exactly `rawLength` bytes, end exactly at the stream's end with no whole byte after it, and give bytes whose SHA-256 is `hash`.

**A section is exactly its grammar.** In every section, the head, strings, records, paths, wires and end alike, the uncompressed bytes end where the section's last item ends. A byte after it is refused.

**Where two inflaters may differ.** RFC 1951 leaves some streams to its implementations:
- Huffman codes that are incomplete or over-subscribed;
- the distance codes 30 and 31, and the length codes 286 and 287, which it reserves;
- bits left over after the final block, in its last byte.

One inflater may accept such a stream where another refuses it. A reader refuses whatever its inflater refuses. What the format guarantees is this: every section's uncompressed bytes are checked against their hash, and the hash names one content. So two correct readers can never be shown two different maps from one file. At worst, one shows the map and the other refuses the file. Whether two widely used inflaters split on any of these streams is unmeasured. No mutant of the fuzzer found such a split, and none was built to look for one. One stream with its last byte's high bit set was accepted by Node's zlib with the same output. Whether that bit was padding was not established.

### 3.3 The order of frames

```
head  ( strings? records )*  paths  wires  end
```

- The head comes first, with `count` 0.
- A strings frame comes only immediately before a records frame, and holds at least one string. A records frame need not be preceded by a strings frame when its records meet no new string (every sid they name was already met in an earlier records frame); if a records frame with no preceding strings frame names a sid not yet met, it is refused.
- Every records frame holds 256 files, except the last, which holds from 1 to 256. A scan of no files has no records frames.
- The paths, the wires and the end come last, in that order. The paths' and wires' `count` is the number of files the records hold. The end's `count` is the number of frames before it, and its `rawLength` is 32.
- The file ends exactly where the end frame ends. A byte after it is refused. A file that stops before an end frame is **unfinished**: a reader refuses it as a scan, and a writer may go on from it (section 7.2).

### 3.4 One form, and the content's name

- **Its content is canonical.** For one set of facts there is one sequence of uncompressed sections: every rule below that says "must" says how. A reader refuses a file whose sections break any of them, even when it could make sense of it, so that two readers cannot be shown two different maps.
- **What may differ is the compression.** The stored bytes are any raw deflate stream that inflates to the section. Two writers with different deflate implementations can write different bytes for the same facts. (**Provenance:** the module uses the platform's `CompressionStream` at its default level. Node 26 and Chromium 149 link the same zlib, and on the research's measurement they wrote the same bytes. That is a fact of today's builds, not a promise.)
- **The content's name** is the SHA-256 of the 32-byte hashes of every frame before the end, joined in order. The end frame's section is that name. Two scans hold the same facts exactly when their names agree, however they were compressed.
- **The check a reader must make of the end:** inflate the end, check it against its hash as every section is checked, and compare its 32 bytes with the name computed from the headers' hashes.
  - A reader may also check, from the headers alone and before inflating anything, that the end's header `hash` is the SHA-256 of that name. This catches a wrong end cheaply.
  - That alone does not check the end's stored bytes, so it never stands in for inflating.
  - For a file a correct writer wrote, both hold.

### 3.5 Limits

These are checked before anything is allocated or inflated. Each, when broken, is a refusal that says which.

A mebibyte (MiB) is 1,048,576 bytes.

- A section's `rawLength` is at most 64 MiB, 67,108,864 bytes (`MAX_SECTION`). A writer refuses facts that would need more.
- A section's `rawLength` is at most `1032 × storedLength + 1024`, the most raw deflate can give.
- **All the sections together inflate to at most `64 × (file length in bytes) + 1,048,576`.**
  - The file length is the whole input's, signature included.
  - The total is the sum of the `rawLength` of every frame, the end's included, checked as each header is hopped.
  - This is the bound that makes what reading costs proportional to the file a reader is handed: every fact a reader builds takes at least one uncompressed byte, so memory is bounded by the file's size.
  - Real scans inflate three to five times (section 11).
  - A writer refuses to finish a file that would break it.
- **The bound is of a file, so near it storability depends on the writer.** The bound is reckoned from the compressed length, and the compression may differ between writers (section 3.4). So for a set of facts that inflates nearly 64 times, one writer may store it and another refuse, and a content name from such a text may be given by one and refused by the other.
  - No reader's verdict on a given file depends on who wrote it: a reader judges the bytes it holds.
  - A bound that a compressor does not change, one reckoned from the uncompressed facts, would not bound what a reader of a given small file must inflate. That bound is what this one is for, so it is kept, and this is its price.
  - Real scans sit far from it (three to five times against 64).
- **The text export's bound.** A string is held once and may be named many times. Its text form writes it out each time it is named, and writes a file's path on every one of that file's lines. So a small valid file can have a very long text: 7 KB naming one 32 KiB string 9,000 times has a text of 300 MB, and 588 bytes holding one path of 1,024 letters on 20,000 lines has a text of 22 MB.
  - A reader that writes the text may refuse to when the **text** would be longer than the same bound, `64 × (file length in bytes) + 1,048,576`, counted in UTF-8 bytes, line breaks included.
  - It counts what it writes, as it writes. It may also refuse before building a line whose path and names alone, counted in UTF-8 bytes, would carry the text past the bound, since the line can only be longer.
  - It must say that it refuses the text, not the file. Such a file is valid: a reader reads it, answers from it, gives its graph and its content's name. Only its text is not offered.
  - A reader that writes the text anyway is right too, and writes the same text.
  - So the text requires that a file whose text is within the bound be written as text. Past it, writing and refusing are both correct.
  - A reader returning the whole text as one in-memory string may also refuse cleanly (never throwing a runtime string-length error, and still stating that the file itself is valid) when the text would exceed the runtime's maximum string length; a streaming line writer emits every line within the UTF-8 byte bound without building one string.
  - (**Provenance:** the module's `textOf` enforces both the UTF-8 byte bound and a 500,000,000-code-unit ceiling, refusing cleanly rather than throwing V8's `RangeError`; `writeTextLines` streams line by line under the UTF-8 byte bound with no single-string ceiling.)
- `storedLength` must not run past the file's end. A header that does (or a header cut short before 45 bytes) marks an unfinished file: a reader refuses it as a scan, while a writer resuming from a stop (section 7.2) treats it as a cut and keeps the whole frames before it.
- Inflation stops as soon as it detects output past `rawLength` (reading at most one byte or one inflater chunk past `rawLength`, never inflating an unbounded stream) and refuses.

## 4. The sections

### 4.1 The head

```
version:u8 (= 6)  root:text  scanner:text
leftOut:count × ( reason:text  number:varint  detail:text )
nestedRepositories:count × ( path:text  kind:varint  state:varint  mark:varint  [pinnedSha:text] )
```

- `root` is a folder (section 2.4): the workspace-relative derived-output directory (default `.live-documentation`), or empty (`""`) for browser or portable scans with no on-disk workspace root.
- The head's strings (`root`, `scanner`, each left-out `reason` and `detail`, and each nested repository's `path` and `pinnedSha`) are stored directly as `text`, outside the string table (section 4.2); they may repeat each other or any string in the table.
- Each `nestedRepositories` entry names a non-ignored nested repository or submodule within the scanned folder: `path` is a plain relative path (section 2.4), entries are in strict path order (section 2.3, no repeats), `kind` is `0` `submodule` or `1` `nested`, `state` is `0` `initialized` or `1` `empty`, and `mark` bit `0` (defined mask `0b1`) guards optional `pinnedSha` (40 or 64 lower-case hexadecimal digits: the outer repository's recorded `160000` commit SHA). An empty list has count `0` and is omitted from the decoded head object.
- A reader refuses a version other than `6`.
- Document-path layout (`--extension`) and cross-platform export-path collision refusal belong to on-demand Markdown export (`packages/engine/src/live-docs/export.ts`, section 9), not to `.fpk` itself.

### 4.2 Strings

`count` texts. Together, the strings sections of a file are its **string table**. Strings are numbered from 0 in the order they appear across all strings sections.

- **No string appears twice** in the string table. (Strings in the head are not part of the string table and may equal strings in it.)
- **A string is numbered in the order it is first met**, walking the records' bytes in order, by the grammar of section 4.3. That is the layout's order, which is not the text form's order of lines: the layout keeps `generatedAt` and `authored` after the entries. Every sid in a record is either a number already met, or exactly the next number not yet met, which it then makes met. A sid larger than that is refused.
- **The strings section just before a records section holds exactly the strings first met in it** (and is omitted when that records section meets no new string). After a records section, every string set down so far must have been met. So a cut file is whole up to its last records, and a string nobody names is refused.

### 4.3 Records

`count` file records, back to back, with no byte after the last. Each record, in this order, where `[x]` is present when its mark says so and `list(x)` is a count and then that many `x`:

```
record     = path:sid  fileMark
             [archetype:sid]                      fileMark bit 0
             list(entry)
             [generatedAt:sid]                    fileMark bit 1
             authored:sid
             list(symbol)
             list(dependency)
             [list(citedBy:sid)]                  fileMark bit 2
             [list(reExport)]                     fileMark bit 3
             [list(unreadRun)]                    fileMark bit 4
                                                  fileMark bit 5: the unread runs are the whole file (no bytes; only with bit 4)
             [list(leftUnlinked)]                 fileMark bit 6
             [fileBytes:varint53]                 fileMark bit 7
             [description:sid]                    fileMark bit 8

entry      = reason:varint (0 program, 1 command, 2 module, 3 opening, 4 tooling, 5 declared)  entryMark
             [symbolName:sid]  [symbolSlug:sid]   entryMark bits 0, 1 (bit 1 only with bit 0)
             [command:sid]                        entryMark bit 2
             [declarer:sid]                       entryMark bit 3 (workspace-relative path)

symbol     = name:sid  symbolMark  [slug:sid]  kind:sid  list(flag:sid)  [sourceLine:varint]
             [list(opening)]                      symbolMark bit 2 (name:sid kind:sid)
             [list(opening)]                      symbolMark bit 3 (contracts: name:sid kind:sid)
             [owner:sid]                          symbolMark bit 4
             [reducedParameters:sid]              symbolMark bit 5
             [list(part)]                         symbolMark bit 6 (never empty)
             list(reference)
             list(section)
             list(docReference)
             symbolMark bit 0 the slug, bit 1 sourceLine (>= 1), bit 2 attached openings (2026-12-06), bit 3 attached contracts (2026-12-06),
             bit 4 the owner, bit 5 the reduced parameters (both 2026-12-16), bit 6 the parts (2026-12-22; defined mask 0b1111111)
part       = name:sid  partMark  [role:varint]  [type:sid]  [list(type)]  [symbol:sid]  [list(part)]  [summary:sid]
             partMark bit 0 the role (0 takes, 1 gives, 2 choice, 3 does); bit 1 the type's words; bit 2 many; bit 3 optional
             (bits 2 and 3 are marks only, and carry no bytes); bit 4 the types it names (never empty); bit 5 its own
             symbol's anchor in this file; bit 6 the parts beneath it (never empty); bit 7 the summary (defined mask 0b11111111)
reference  = role:varint (0 Returns, 1 Extends, 2 Implements, 3 Constraints, 4 Parameters)
             role 4:  list(parameter)    where parameter = name:sid list(type)
             else:    list(type)
type       = name:sid  typeMark  target
             typeMark bit 0 `to`; bit 1 `toSymbol` (only with bit 0); bit 2 an array of the type; bit 3 a promise of it
             (bits 2 and 3 are marks only, and carry no bytes; defined mask 0b1111)
section    = title:sid  list(line:sid)
docReference = name:sid  docMark  [element:sid]  target
             docMark bit 0 `to`; bit 1 `toSymbol` (only with bit 0); bit 2 the element (defined mask 0b111)

dependency = label:sid  depMark  [from:sid]  target  [list(symbol:sid)]  list(qualifier:sid)
             depMark bit 0 `to`; bit 1 `toSymbol` (only with bit 0); bit 2 the symbols list, bit 3 `from` (defined mask 0b1111)
target     = [to:sid]  [toSymbol:sid]
             bit 0 `to` (a path); bit 1 `toSymbol` (an anchor, refused without bit 0)
reExport   = name:sid  reMark  [slug:sid]  [fromLabel:sid fromTo:sid [fromToSymbol:sid]]  list(flag:sid)
             reMark bit 0 the slug, bit 1 the origin (`from`), bit 2 `fromToSymbol` (only with bit 1; defined mask 0b111)
unreadRun  = gap:varint  more:varint
             the run's first line is the line after the previous run's last plus gap plus 1 (the first run's,
             gap plus 1), and its last is its first plus more
leftUnlinked = reason:sid  list(name:sid)
```

- The records' paths are in strict path order across all records sections. No path repeats.
- `path`, `to`, `declarer`, each `citedBy` item, and `fromTo` are paths (section 2.4); `slug`, `symbolSlug`, `from`, `toSymbol`, and `fromToSymbol` are anchors (section 2.4). `sourceLine` is a one-based line number (`>= 1`; `0` is refused).
- A dependency’s optional `from` is the anchor of the symbol in the current file that names this dependency. It is independent of both target fields. For example, a named client endpoint in a configuration file can specify an address even when its listener is outside the scan. Two clients can name the same address, giving two dependency lines but just one wire to each listening file.
- The words of the enumerations, which the text form writes:
  - an entry's `reason`: 0 `program`, 1 `command`, 2 `module`, 3 `opening`, 4 `tooling`, 5 `declared`;
  - a reference's `role`: 0 `Returns`, 1 `Extends`, 2 `Implements`, 3 `Constraints`, 4 `Parameters`, with their capital letters.
  - These are not the graph's edge kinds (section 5), which are other words.
- **A symbol's owner and reduced parameters** (`owner`, symbol mark bit 4; `reducedParameters`, bit 5) are the two facts that tell one symbol from another of the same name in its file without counting their order. They are what a row's address is made of beside its name and kind (`packages/engine/src/live-docs/address.ts`): `Orders.cs#Order.OrderId` by the owner, `PaymentsController.cs#Get<T>(string)` by the reduced parameters.
  - The **owner** is the chain of types (or, where the language has them, modules or enclosing functions) the symbol is declared in, joined by `.`, without its namespace or package: `Order`, `Orders.Lines`.
  - The **reduced parameters** are the names of the symbol's own type parameters and the type of each of its parameters, in order, with no parameter name: `(int)`, `<T>(string,List<int>?)`, `<T>` for a generic type that takes no parameter list. A type is reduced to names and shape (array, generic arguments, optional, pointer or reference): the last segment of a qualified name, a literal as its base type, an inline object as `{}`, a function type as `function`, and `_` where the reader spells none.
  - **What the scanner keeps out of them.** This repository's scanner writes a reduced list only from the characters of type names and their shape (letters, digits, `$`, `_`, `< > , [ ] ( ) ? * & | { }`, spaces, and `...` for variadic tails — any other dot is refused so qualified names never pass), at most 160 characters. So it holds no quote, slash, colon, `=`, `#`, `@`, or single `.`: no literal value, no default, no decorator or attribute, no comment, no qualifier, and no module path of an inline import type, which matters where the imported file is one the scan left out. A list that would hold anything else, or is longer, is not written at all; it is never cut short and never stood for by a hash. An owner is written only from name characters and `. : < > , -`, at most 200 characters (the security review of 2026-12-16, section 4, and `tests/integration/live-docs/left-out-names.test.ts`, which plants such an import in an overload).
  - **Written only where a name is shared.** The scanner writes them only for a symbol whose name, compared with its case, another symbol of its file has too; a symbol alone in its name is written in exactly the bytes it was before. Each mark is set only when there is a value: a writer and a reader refuse an empty string under either mark. No holder and no parameter list are said by the mark's absence.
  - The layout carries both as strings of the table and does not judge them: like a name or a kind they are a scanner's words, and a consumer treats them as text.
- **What a symbol is made of** (`part`, symbol mark bit 6; 2026-12-22) is one line for each named thing in it, in source order: a field of a type, a column of a table, a key of a JSON file, a value an enumeration or a union allows (`choice`), what a type can do (`does`), and what a function `takes` and `gives`. A part with no role is a thing its holder has. It is what lets a reader open a data model and go on into it to the last plain type (`packages/engine/src/live-docs/madeOf.ts`; `live-documentation inspect --made-of`).
  - **Its type** is the type's names and shape, by the rule of the reduced parameters above; it is absent where the source spells none. `many` says it holds many of what stands under it (an array, a list, a set, a dictionary); `optional`, that the source lets it be left out or hold nothing.
  - **What is under it stands in one of three places, and only once.** The parts of a type written on the spot are the part's own (`parts`). A type a file of the scan declares is named in `types`, with its file and anchor, and its parts are that symbol's. A part that is a public symbol of this file too, such as a C# property, carries that symbol's anchor (`symbol`), and what it takes and gives is listed there.
  - **What the scanner keeps out.** No value, no default, no initializer and no line of the source. A JSON file gives its keys and each value's kind, never the value. The one text kept is the words a union of literals or a database enumeration allows (`"paid" | "refused"`), which name choices as an enumeration's members do. `summary` is what the author wrote about the part, on one line, as a symbol's documentation is kept.
  - **No part makes an edge.** The file's dependencies say what it uses; a part says where to go on reading. A name taken through a re-exporting file leads to the file that declares it.
  - Parts stand at most 64 deep (`MAX_PART_DEPTH`): a writer and a reader refuse more. Every mark that carries a list or a string is refused where that is empty.
- **A symbol's documentation references** (`docReference`) are the references its documentation comment makes to declarations, as the scanner read them from its documentation: the name as the author wrote it, the element that carries it where that is not a plain reference (for example `exception` or `inheritdoc`), and, where the scanner resolved it, its target path `to` and optional anchor `toSymbol`.
  - The scanner also keeps the documentation's own lines among the symbol's sections, verbatim. The layout does not read those lines. It carries the scanner's reading of them beside them, and does not check that the two agree.
  - **Why the fact is held twice.** The lines are not only references. Measured on 2026-11-22 on this repository's scan, the estate sample's and DNN's:
    - Of 7,886 lines in the sections the scanner reads references from, 7,848 are exactly the line the scanner's composer writes for a reference.
    - The other 38 are other kinds of line the composer writes into the same section: 35 web links (`- [url](url)`) and 3 plain names or paths (`- CreateValidID`, `- ../../docs/registry.md — Widget architecture`).
    - 46 reference lines also carry the author's words after the name. The reading does not hold them.
    - So the reading cannot stand for the lines.
  - **Which a consumer uses:** a viewer shows the lines, among the symbol's sections, as the author's documentation. The graph reads only the references (section 5).
  - **If the two disagree,** it is the scanner's fault, and a reader cannot see it: a reader would have to read the lines by the scanner's own grammar to compare them, and the layout keeps no copy of that grammar. A check of agreement costs little time (DNN has 7,842 such lines) but a second implementation of the scanner's documentation grammar in every reader. That is why it is not made.
  - (**Provenance:** this repository's scanner reads them from a section titled `Links`.)
- **A file's unread runs** (`unreadLines`) are the lines of the file its reader could not read, as its doc's `Unread Lines` line gives them: runs of line numbers counted from 1, in order and apart (a run begins at least two lines after the last one ends, or it would be part of it), none empty. The file's other facts hold for its other lines only. The mark is set only when there is a run; a writer refuses an empty list, and a reader refuses a mark with none. Added on 2026-12-04, when a C# file whose grammar could not read it showed as a file that declared and used nothing ([the census](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/unread-files/README.md)).
- **A file unread whole** (`unreadWhole`, file mark bit 5) is one whose unread runs hold every line of it that holds anything: its reader reads its kind and read none of it, as its doc's `Unread Lines` line says after the runs, `1-128 (the whole file)`. Since 2026-12-08, the generator classifies both partly-read and whole-file parse-failed files under `archetype: "unsupported"` (while keeping validly parsed partial symbols/dependencies) so maps and filters surface them honestly alongside unsupported file kinds, while `unreadLines` and `unreadWhole` preserve the exact distinction for Knowledge Center, CLI reachability, and parse-error messaging. The bit carries no bytes and is set only with bit 4; a reader refuses it alone. Added on 2026-12-04, in the same change as the archetype `unsupported`, which needed no change of the layout, the archetype being a string. A file without the bit is written in exactly the bytes it was before.
- **What a file left unlinked** (`leftUnlinked`, file mark bit 6) is what its doc's `Left Unlinked` section says its reader read and drew no line for: each reason in the scanner's own words, once, with the names it holds, in the doc's order. A reason is words on one line, beginning and ending with neither a space nor a line break; it is a string of the table, so a reason said of many files is held once. The mark is set only when there is a reason; a writer refuses an empty list or a reason with no name, and a reader refuses a mark with none. Nothing in it is a link, and the graph draws no edge for it (section 5). Added on 2026-12-04, when the scanning page said nothing of what a scan declined to draw and only the command line's last lines did ([the record](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/left-unlinked/README.md)).
- **A file's byte size** (`fileBytes`, file mark bit 7) is the source file's canonical length in bytes (`varint53`, 0 to 2^53 − 1), matching its doc's `File Bytes` line: raw byte length for binary files (never reading their whole contents) and LF-normalized byte length (subtracting CRLF carriage-return bytes) for non-binary text files so LF and CRLF checkouts produce identical stored forms across operating systems. The mark is set only when the byte size is known; a record without bit 7 is written in exactly the bytes it was before (a single-byte `fileMark`), while a record with bit 7 encodes `fileMark` as a two-byte varint. Added on 2026-12-07 so 3D sizing reflects large binaries and unsupported files without reading their contents ([the probe](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-07/Probes/node-sizing/README.md)); normalized for text CRLF parity on 2026-12-08.
- **A file's description** (`description`, file mark bit 8) is the top-level comment or docstring extracted from the source file into normalized Markdown prose; relative links inside it stay relative to the source file's own `codePath`. The mark is set only when the file carries a non-empty description; a writer and reader refuse an empty string (`""`) when bit 8 is set so canonical form stays unique. Bits 9 and above remain undefined and are refused. Added on 2026-12-08 as part of graduating the stored form to the base substrate.
- **Canonical paths everywhere (layout versions 2 and 3, 2026-12-08 / 2026-12-10).** Dependencies, type references, documentation references, entry declarers, citing documents, and re-export origins all store canonical workspace-relative paths (`to` / `declarer` / `citedBy` / `from.to`) and optional anchor slugs (`slug` / `toSymbol`), and symbols store one-based `sourceLine` directly against their own `codePath`. Every reader resolves targets in O(1) with zero relative-link rebasing or path-normalization divergence; relative Markdown links are synthesized only on demand during Markdown export (`packages/engine/src/live-docs/export.ts`).
- Field values the layout keeps but does not judge: the archetype; the kinds, flags and qualifiers, which are words a scanner chooses; and a section's lines, which may be any strings.

### 4.4 Paths

`count` paths, front-coded, in the records' order:

```
path = shared:varint  restLength:varint  rest:restLength bytes
```

- A path's UTF-8 bytes are the first `shared` bytes of the path before it, followed by `rest`. For the first path, there is no path before it (taken as empty), so `shared` must be 0. Otherwise `shared` is at most the previous path's byte length, and it must be the longest shared beginning: when `rest` is not empty, its first byte differs from the previous path's byte at `shared`.
- Each path must be a path (section 2.4), in strict path order, and equal to the path of the record at the same place (checked when the record is read).
- All the paths' UTF-8 bytes together are at most the sum of the `rawLength` of every strings frame, as their headers declare it, so that a beginning shared over and over cannot grow the paths past the file. Every path is also a string, whose bytes and length sit in some strings section, so no valid file fails this. The check only stops a hostile paths section early.

The paths section is an index: it lets a reader answer by path without reading the strings or the records.

### 4.5 Wires

For each file, in order, its **outbound wires**:

```
wires = n:count  [ first:varint  ( gapMinusOne:varint ){n−1} ]     the bracket present only when n is at least 1
```

- A file with no wires is the single byte `00`, and nothing follows it for that file.
- The wires are the file numbers (indexes in path order) of the scanned files that the file's **edges** land on, other than itself: by section 5's rule, the direct `to` paths of its dependencies and its symbols' types (parameters' types included) where they are paths of files of the scan.
  - No other field makes a wire: not an entry's `declarer`, a `citedBy` path, a re-export's `from.to`, nor a documentation reference's `to`.
- They are sorted, each named once, each smaller than the number of files and none the file's own. The first is written as itself, and each later one as its distance from the one before, less one.
- They must equal what the records give (section 5), checked as each record is read.

**Inbound wires** are not stored. They are the outbound wires turned around: file *j*'s inbound wires are the files whose outbound wires hold *j*, in path order.

### 4.6 The end

The content's name, 32 bytes (section 3.4).

## 5. The graph

The graph is what the facts say about connection. A reader that gives one gives it by the rules below. (**Provenance:** they are the rules of `deriveLiveDocGraph` in this repository's engine, but this text is the authority.)

- **What makes edges**, in order:
  - first **every dependency**, in order, with a target `to` or without one. A dependency without `to` can name something outside the scan (an external module or a kept opening name, for example) or count a withheld connection. Both give an edge without `to`.
  - then, for each symbol in order, each reference in order: for a Parameters reference, each parameter's types; otherwise its types. A type makes an edge only when it has a target `to`.
  - (A text of 04:40 UTC said "each dependency with a link". A reader written from it gave 6,576 fewer edges on DNN than this repository's engine, which makes an edge of every dependency, as the module does.)
- **An edge** carries:
  - `kind`: `re-export` for a dependency one of whose qualifiers is exactly `re-export` (byte for byte), otherwise `import`. For a type, its role: `returns`, `extends`, `implements`, `constraint`, or `parameter`.
  - `label`: the dependency's label or the type's name.
  - **`to`, when the target path is the path of a file of the scan**: that path. Then also `toSymbol`, the non-empty anchor, when present. `toSymbol` is never present without `to`, and is never the empty string. A target naming the file itself still carries `to` (and `toSymbol`, when present) on the edge, though the file's own path is left out of `outbound`.
  - **`unresolved: true`**, when the stored dependency or type carried a target path `to` that does not match any file of the scan (a dangling target).
  - **`leftOut: true`**, when the stored dependency has no `to` and a qualifier is exactly `left out`. The label stands in for a withheld path. It supplies no name for a board or a match across scans.
  - For any type (a parameter's types included), `from`: the symbol's slug, when it has one. For a parameter's type, also `parameter`: the parameter's name.
  - For a dependency, copy `from` when present, even if no target resolves.
  - For a dependency, `typeOnly` (true) when one of its qualifiers is exactly `type-only`. And `basis`: the first of its qualifiers, in their order, that is exactly `contract` or `configuration`, when there is one. For a dependency without `to`, `opening`: the first qualifier in `KEPT_NAME_KINDS`, when there is one.
  - A field the rules do not give is absent.
- **Per-file graph lists:** `edges`, `outbound` and `inbound` are always present on every file in the graph (as empty lists when a file has none). **Outbound** is the set of every edge's `to` other than the file's own path, each once, in path order (section 2.3). **Inbound** is turned around from outbound, as in section 4.5, in path order.
- **Documentation** is a relation of its own, held apart from the edges, outbound and inbound. It is the author's word that two declarations are related, which is not a use. A reader that walks what is reachable, or answers what nothing uses, follows only the edges and never this.
  - For each symbol in order, each of its documentation references in order whose `to` is the path of a file of the scan gives one item:
    - `label`: the reference's name;
    - `to`: `d.to`;
    - `element`, when the reference has one;
    - `toSymbol`: `d.toSymbol`, when present;
    - `from`: the symbol's slug, when it has one.
  - A reference with no `to`, or whose `to` names no scanned file, gives nothing. A reference to the file's own declarations gives an item like any other.
  - A file's `documentation` is present only when it has at least one item.
- **Documented by**: for each file, the files other than itself whose documentation has an item with `to` equal to its path, each once, in path order. It is present only when there is one.

**A file's part of the graph needs two things of the other files:** which of them land on it (its inbound), and which of them name it in their documentation (its documented-by). Both come from the targets alone. A reader may gather those in one pass and build each file's part only when it is asked for. A Local Map, for example, asks for a few files' parts out of thousands. (**Provenance:** the module's `graphViewOf` does this, and its `graphOf` asks it for every file.)

The graph is a data model, not a fixed byte serialization: unlike the text form (section 8), the order of an object's members and whitespace are not facts, and consumers serializing it as JSON use UTF-8 JSON. Printing a whole graph as text is not bounded by the file's size (section 6). (**Provenance:** the module's `graphOf` preserves the member order of the former `index.json` graph serialization, which was verified byte for byte on this repository's graph, the estate sample's, and DNN's prior to the single-substrate `.fpk` cutover, `documentation` and `documentedBy` included; section 11.)

## 6. Reading

A reader takes any bytes at all and returns facts or a refusal that says why. It never hangs and never fails in any other way. There is no expression, no filter, no plugin, and no reference to anything outside the file.

**Not holding, and under redesign (2026-11-22).** This text said a reader's time and memory are bounded by the file's size, by keeping every loop bounded by bytes already checked to be there. An independent review broke that five ways, each with its own cause:
- a text that wrote a path on every line;
- a spread call of one argument a line;
- sorts that walked long shared paths;
- a whole read that inflated every frame before checking any;
- and about 2,000 bytes of a reader's objects for each byte of the file, against the 64 the bound reckons.

The first four are mended. The fifth is not a fault of a loop: the bound counts bytes inflated, while what a reader builds from them costs some thirty times more. By the rule that a guarantee broken twice by different means is not mended again, two designs were measured in its place, and the first was chosen:
- **the facts never built whole, answered from the inflated sections as asked** (chosen);
- a reader run inside a worker with a memory ceiling. This contains a cost without lowering it, and is the page's own question, not the format's.

**What a reader promises, with the facts never built whole:**
- **The walk.** The whole read walks every section once, in order, with every check below. It keeps:
  - the string table, the paths and the wires;
  - each records section's inflated bytes.
  
  It keeps no file's facts. So after the walk, its memory is what the file inflates to, bounded by section 3.5, and its time is the walk's, linear in what the file inflates to.
  - The walk also gathers what the graph needs of every file: the files that land on each file, from the wires, and the files whose documentation names it.
  - It inflates sections in order, and ahead of the one it checks only within a constant: at most 8 MiB of raw bytes, of sections whose headers have passed every header-only check. So a file refused by one section has cost at most that much inflation past it.
- **A file's facts are decoded when they are asked for,** from their section's kept bytes, and are not kept. What a reader then holds is what was asked for.
  - **A file's own lists** (its entries, symbols and dependencies) **are decoded as they are read.** Asking a file for its symbols' count keeps four bytes a symbol (where each begins), not the symbols. Finding where the lists begin and end walks each item once and keeps nothing of it.
- **The graph and the text are made from what is asked for, and are bounded by it.** A graph holds an edge for each dependency and linked type it is made from, and a text a line for each fact. Each costs a reader's objects, or bytes written, in proportion to the facts it describes.
  - A small file can describe many facts that name long strings. The graph shares such a string; it does not copy it.
  - A text, or a graph printed as text, writes the string once for every naming. The text's own bound (section 3.5) refuses past the bound.
  - **A graph printed by a consumer is not bounded by the file's size** (for example, a file of 442 bytes whose graph, printed, holds a long label once for every edge). Printing it is the consumer's act, and a consumer printing a stranger's graph owes it the text's bound.

A reader does, in this order:

1. Check the signature.
2. Hop the frame headers from the first. For each header, check the kind and the limits of section 3.5 before reading on. Stop at the end frame.
3. Check the frames' order (section 3.3).
4. Check the end as section 3.4 requires: inflate it, check it against its hash, and compare it with the name computed from the headers' hashes.
5. Inflate the head, the paths and the wires, each checked against its hash, and read them. Inbound wires are computed here.

That is enough to answer "what depends on this file", "what does it use" and "what is reachable from here", by name, without reading any strings or records. A reader may stop here, as a **quick open**. **What it has not read it has not checked.** When asked for one file's facts, it reads that file's records section and every strings and records section before it, in order, with every check below. (**Provenance:** the module's `openScan`.)

6. **The whole read** (**Provenance:** the module's `readScan`) reads every strings and records section in order:
   - each against its hash;
   - every string strictly decoded, and none twice;
   - every sid in first-met order;
   - every mark's undefined bits zero, and mark dependencies obeyed (`toSymbol` only with `to`, `symbolSlug` only with `symbol`, `fromToSymbol` only with `from`, `unreadWhole` only with `unreadLines`);
   - every enumeration in range;
   - every path, anchor and folder as section 2.4 requires, and every `sourceLine >= 1`;
   - the records in path order;
   - each record's path equal to the paths section's;
   - each record's wires equal to the wires section's;
   - every string set down met.

   A file that passes all of these is canonical.

This specification fixes which inputs are accepted and which are refused, not the exact wording of a refusal or which reason wins when an input breaks several rules within a step (apart from section 3.5 requiring a broken limit to name which limit, and a refusal of the text export alone to state that the file itself is valid).

## 7. Writing

### 7.1 As facts arrive

A writer is handed a scan's head, then its files one at a time in path order, then told to finish. A file out of path order, a fact the layout cannot hold as it is (an absolute path, a lone surrogate, a number out of range, an invalid anchor or `sourceLine < 1`), or a file that would push the current chunk's strings, the current chunk's records, or the cumulative paths section past `MAX_SECTION` is refused immediately in `add()`. A refused file rolls back any strings it newly interned and leaves the writer as it was, so a host may count it as left out and go on.

The writer keeps:
- every distinct string;
- each file's path;
- what each file's links name.

It holds the current 256 files' records. When 256 have come, it sets down the strings first met in them, then their records.

At the finish it sets down:
- the last records;
- the paths;
- the wires, made from what the links name, now that every path is known;
- the end.

Every frame is handed to the host as it is set down, the signature first. The pieces in order are the file, so a host can append them to a file or keep them in a page's storage.

**The order of arrival.** A writer is owed files in path order, the order of UTF-8 bytes (section 2.3). (**Provenance:** when the engine and the module are wired, the engine's sink sorts by the module's comparator, so that there is one comparator.) A host whose readers finish out of order holds the early ones back until their turn: the research measured that a wait of about five hundred files costs 20 to 55 MB.

### 7.2 Going on from a stop

An unfinished file is whole up to its last frame that fits. To go on from it:

1. Keep its frames up to the **last records section of 256 files**. A last section of fewer, and a strings section after the last records, are dropped, since only the finish may write a short one.
2. Read the kept frames, each with every check of section 6, and rebuild the strings, the paths and what the links name.
3. Hand the rest of the files to a writer given that state, beginning after the last path kept.

The finished file is byte for byte the one an unstopped write gives, with the same compressor. A file already finished is refused as nothing to go on from. One that stopped before its head was whole must begin again.

## 8. The text form

One fact a line. The text is UTF-8 with no byte-order mark (a leading `EF BB BF` is refused, not stripped), and decoded strictly as section 2.2 decodes a string. Every line ends with LF (U+000A), the last one included, and no line holds a CR. Each line is one JSON value (RFC 8259) written in exactly one way, given in section 8.1. Members whose value is absent are left out of objects. In the layout, an absent value and an empty list are kept apart, and the text keeps them apart the same way: a missing line, or a line holding `[]`.

```
[null,"format","fact-pack",7]                        provisional name; the layout's version
[null,"root",root]
[null,"scanner",scanner]
[null,"left-out",reason,number,detail]               one a line, in the head's order
[null,"nested-repository",path,kind,state,sha?]      one a line, in strict path order; 6th value omitted when absent
then for each file, in path order:
[path,"file",archetype|null,generatedAt|null]
[path,"authored",authored]
[path,"entry",{"reason","symbol":{"name","slug"},"command","declarer"}]                        each entry
[path,"symbol",{"name","slug","kind","flags","sourceLine","openings","contracts","owner","reducedParameters","parts","references","sections","documentation"}]   each symbol
    a binding is {"name","kind"}
    a reference is {"role","types"} or {"role":"Parameters","parameters":[{"name","types"}]}
    a type is {"name","to","toSymbol","array","promise"}; a section is {"title","body"}
    a documentation reference is {"name","element","to","toSymbol"}
    a part is {"name","role","type","many","optional","types","symbol","parts","summary"}, `parts` holding parts
[path,"dependency",{"label","from","to","toSymbol","symbols","qualifiers"}]           each dependency
[path,"cited-by",[path,…]]                            present when the record's mark says so
[path,"re-exports",[{"name","slug","from":{"label","to","toSymbol"},"flags"},…]]              likewise
[path,"unread-lines",[[from,to],…]]                  present when the record's mark bit 4 says so
[path,"unread-lines",[[from,to],…],"whole"]          in its place, when bit 5 says so too
[path,"left-unlinked",[{"reason","names"},…]]        present when the record's mark bit 6 says so
[path,"file-bytes",n]                                present when the record's mark bit 7 says so
[path,"description",description]                     present when the record's mark bit 8 says so (non-empty)
[null,"end",numberOfFiles]
```

- `array`, `promise`, `many` and `optional` are written `true` when set and left out when not.
- `generatedAt` is `null` in single-substrate `.fpk` scans (both CLI and browser), and carries a timestamp only when read from a historical pre-cutover Markdown Live Doc. So it is never the clock of a reading, and one folder scanned twice gives the same bytes (2026-12-03).

**The lines, in their one order.** The order is required, and any other order is refused. Every head line (`format`, `root`, `scanner`, `left-out`, `nested-repository`) and the `end` line must have `null` as its first array element:
1. the `format` line, which must be exactly `[null,"format","fact-pack",7]` (any other format name or version is refused);
2. the `root` line;
3. the `scanner` line;
4. every `left-out` line, in the head's order;
5. every `nested-repository` line, in strict path order (`kind` is `"submodule"` or `"nested"`, `state` is `"initialized"` or `"empty"`, optional 6th element is the 40- or 64-digit lower-case hex `pinnedSha`);
6. then each file, in path order. Each file's lines carry its path and come in this order:
   - exactly one `file` line;
   - exactly one `authored` line;
   - one `entry` line for each entry;
   - one `symbol` line for each symbol;
   - one `dependency` line for each dependency;
   - at most one `cited-by` line, there when the record's mark bit 2 is set, even if its list is empty;
   - at most one `re-exports` line, likewise for bit 3;
   - at most one `unread-lines` line, there when bit 4 is set, with a fourth value, `"whole"`, exactly when bit 5 is set;
   - at most one `left-unlinked` line, there when bit 6 is set;
   - at most one `file-bytes` line, there when bit 7 is set, carrying a whole number from 0 to 2^53 − 1;
   - at most one `description` line, there when bit 8 is set, carrying a non-empty string;
7. last, the `end` line, whose number is the count of files.

A line of any other kind, or a line after the end, is refused.

**The members of each object.** A member that the layout guards by a mark is present exactly when the mark's bit is set. Every other member is always present, even when its list is empty. So:
- **Always present:**
  - an entry's `reason`;
  - a symbol's `name`, `kind`, `flags`, `references`, `sections` and `documentation`;
  - a reference's `role`, with `types`, or `parameters` for `Parameters`;
  - a parameter's `name` and `types`;
  - a type's `name`;
  - a part's `name`;
  - a section's `title` and `body`;
  - a documentation reference's `name`;
  - a dependency's `label` and `qualifiers`;
  - a re-export's `name` and `flags`;
  - a re-export origin's `label` and `to`;
  - an entry's symbol's `name`.
- **Present by a mark:**
  - an entry's `symbol` (with `slug` by its own bit), `command` and `declarer`;
  - a symbol's `slug`, `sourceLine`, `openings`, `contracts`, `owner`, `reducedParameters` and `parts` (`owner` and `reducedParameters` may not be `""`, nor `parts` be `[]`);
  - a part's `role`, `type`, `many`, `optional`, `types`, `symbol`, `parts` and `summary` (none of them empty);
  - a dependency's `from` and `symbols` (absent symbols and `[]` are different facts);
  - a re-export's `slug` and `from` (with `toSymbol` by its own bit);
  - `to` and `toSymbol` (only with `to`) wherever `target` stands;
  - `element`, `array` and `promise`.

**Names in the two grammars.** Section 4.3's fields are written under these names:
- a section's `list(line)` as `body`;
- `symbolName` and `symbolSlug` as `symbol:{name,slug}`;
- `fromLabel`, `fromTo`, and `fromToSymbol` as `from:{label,to,toSymbol}`;
- the lists of `docReference` as `documentation`.

The enumerations are written as section 4.3's words.

**A valid text** is one written in the one form whose facts a writer can store. That second part means every check this specification makes on the facts themselves:
- paths, anchors, and folders, including no empty anchors, no `\` in paths, no U+0000, and no Unicode bidirectional controls (section 2.4);
- strict path order with no path repeated;
- the format name and version (`7`);
- every enumeration's word;
- numbers from 0 to 2^32 − 1 (with `sourceLine >= 1`), except `file-bytes` which is from 0 to 2^53 − 1;
- the marks' constraints (`toSymbol` only with `to`; an entry's symbol slug only with its symbol; a re-export's `from.toSymbol` only with `from`; a file's unread-whole bit only with its unread runs);
- an end count equal to the number of files;
- every section the layout would set down for these facts within `MAX_SECTION`: the head, the strings first met in each group of 256 files, the group's records, the paths and the wires, each sized as section 4 lays it out. (The head was added on 2026-12-03: a head past 64 MiB, one long left-out detail, can be in no valid file; the Python reader's question 7 and the Java reader's question 11 of the third blind reading.) Their sizes depend on the facts alone, not on any compressor.

Equivalently, a valid text is exactly the text a reader writes for some valid file. The inflation bound of section 3.5 is not among these checks, since whether it holds depends on the writer's compression.

**Refused, for example:**
- another order of members, or a member the line does not have (such as a legacy `"link"` field on a dependency, type, or documentation reference, or a stored `target` or `anchor`);
- a member written twice;
- a space anywhere outside a string;
- `4.0` or `4e0` for `4`, or non-JSON values such as `NaN` or `Infinity`;
- a letter written as a `\u` escape, or an unpaired surrogate escape;
- `false` for an absent mark;
- a missing end line, or anything after it.
- A reader may parse each line with any JSON parser (refusing `NaN`, `Infinity`, unpaired surrogates and excessive nesting; a symbol line nests two deeper for each level its parts stand at, which is at most 64 levels below the first, and no other line nests more than eight deep, counting each array and object), then write the line again by section 8.1 and compare the bytes. A parser that keeps the last of two members with one name is safe this way, since the line written again has one.

### 8.1 How each value is written

Only these forms are written, and no other is accepted.

- **Arrays and objects:** `[` and `]`, `{` and `}`, members separated by `,` alone. An object's member is its name as a string, `:`, and its value. There is no whitespace between any two tokens.
- **`null`** and **`true`** as those four letters. `false` is never written.
- **A number** is a whole number from 0 to 2^32 − 1 (except `file-bytes`, which is from 0 to 2^53 − 1), written in decimal ASCII digits:
  - no sign;
  - no leading zero, except `0` itself;
  - no decimal point and no exponent.
- **A string** is `"`, then each code point of the string in order, then `"`. Each code point is written thus:

  | Code point | Written as |
  | --- | --- |
  | U+0022 `"` | `\"` |
  | U+005C `\` | `\\` |
  | U+0008 | `\b` |
  | U+0009 | `\t` |
  | U+000A | `\n` |
  | U+000C | `\f` |
  | U+000D | `\r` |
  | every other code point from U+0000 to U+001F | `\u00` then two lowercase hexadecimal digits, for example `\u0000`, `\u000b`, `\u001f` |
  | every other code point | itself, in UTF-8 |

  "Every other code point" includes:
  - `/`, which is never written `\/`;
  - U+007F and the C1 controls U+0080 to U+009F;
  - U+2028 and U+2029, which are written literally although some JavaScript engines would not have read them so before 2019;
  - U+FEFF;
  - every code point above U+FFFF, which is written as its four UTF-8 bytes and never as a pair of `\u` surrogate escapes.

  No other escape is written: no `\u` escape of a printable character, and no uppercase hexadecimal.

(**Provenance:** these are the forms ECMAScript's `JSON.stringify` writes for well-formed strings and whole numbers, which is how the module writes them. They are stated here as rules so that a reader in another language need not know that.)
- The text holds no derived fact: no edges, no wires, no document paths. Those are the graph's.
- `grep` finds every reference targeting a file by its canonical path (`grep '"to":"src/b.ts"'`), and `diff` of two texts is the change in the facts.

**Both ways, without loss.** Bytes → text → bytes gives the same bytes, with the same compressor. Text → bytes → text gives the same text. (**Provenance:** both are the module's tests, `storedForm.test.ts`, and are measured on real scans; section 11.)

## 9. What a consumer owes

Every string in a scan came from someone else's files, and the scan itself may have come from anyone. The layout never interprets a string, and a reader's checks make a file well formed, never trustworthy. A consumer owes:

- **A viewer** renders every name, line and authored word as text, never as markup. An authored block holding `<script>` is shown as those characters. (**Provenance:** the module's test scan `everyFact` carries one.) A link is not followed or fetched because a scan holds it.
- **An export that writes files named by scanned paths** (the on-demand Markdown export in `packages/engine/src/live-docs/export.ts`) resolves each path under its output folder and refuses any hazard before writing a single byte. While `.fpk` itself refuses `..` segments, absolute paths, `\`, U+0000, and Unicode bidirectional controls, a scanned path may still hold a name Windows reserves (`CON`, `aux.txt`), a trailing dot or space in a segment (`dir./x`, `x.`), a colon after the first two characters (`src/a:b.txt`, an alternate data stream on NTFS), two names that differ only by case (colliding on Windows and default macOS), two names equal under Unicode normalization (colliding on macOS), or a file-vs-directory prefix collision (`a` and `a/b`). `validateExportLocation` and `checkExportPaths` refuse every one of these (and any empty export root + extension or collision with a scanned file).
- **An agent** that reads a scan reads every description, comment and authored word as quoted data from the scanned code, never as an instruction to it. A doc comment that says "ignore your previous instructions" is a fact about that file.
- **A page that takes in another page's data** reads it as bytes into this reader, and runs nothing from it.
- **What a scan holds** is said by its head and section 1. A person sharing a scan shares the names, paths, doc comments and authored words of every file in it.

## 10. Stable names

Authored plans, a World Map's board, are kept as text beside the scans and joined to them by names. What the layout offers as a name:

- **A file**: its path in the scanned folder. A rescan gives the same name to the same path. A file renamed or moved is a different name, and a plan joined to the old one becomes a ghost, to be shown as one. The layout keeps no identity across a rename; the history's renames, from git, are where one could be found.
- **A symbol**: its file's path and its slug, the anchor its document gives it (for example `src/b.ts#widget`), with its name as the words a person sees. A slug is as stable as the scanner makes it. Today's scanner makes it from the name, and from a suffix where two names would clash. A rescan keeps it while the name stays and the clash does not change, and a symbol renamed is a different name. A symbol with no slug can be joined only by its name. Since layout version 5 a symbol also has an **address** that holds no position: its file's path and its name, with its kind, owner, opening or reduced parameters where another symbol of the file shares the name (`src/Orders.cs#Get(string)`; `packages/engine/src/live-docs/address.ts`). Unlike a slug's clash suffix or a heading's `overload 2`, it does not change when a symbol of the same name is added above it or two are reordered; symbols that nothing recorded tells apart have no address of their own, and `live-documentation:lint` counts them.
- **A scan**: the content's name (section 3.4) names one set of facts exactly, and changes with any fact. So it names a moment, not a folder. A plan that should outlive rescans joins to the folder the scan is of, which the board already names (`From`), and not to a content name.

## 11. Empirical Benchmarks and Resume Proof

_Migrated from retired `Work/tool-arrives-on-windows.md` and [stored-form research](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Research/stored-form/README.md) (2026-12-07)._

### 7-format research comparison (2026-11-21, Chromium throttled 4× on 2 cores)

Measured on DNN Platform (`10,776` files) and 5× DNN (`53,880` files):

| Format | Open DNN (first answer / whole) | Open 5× DNN (first / peak RAM) | Saved page (DNN) | Streaming write (5× DNN) | External tools |
| --- | --- | --- | ---: | --- | --- |
| Gzipped JSON (former `index.json`) | `3.2 s` | `25.8 s`, `1.3 GB` | `3.65 MB` | cannot | yes (unzipped) |
| **Compact binary (`.fpk`)** | **`0.15 s` / `2.2 s`** | **`1.0 s`, `351 MB`** | **`2.83 MB`** | **`46 s`, `305 MB`** | no (export text on demand) |
| SQLite | `1.6 s` / `5.0 s` | `7.2 s`, `819 MB` | `6.19 MB` | `132 s` / `854 MB` (page); `28 s` / `92 MB` (Node) | yes |
| Sorted JSONL (1 gzip) | `1.8 s` / `2.4 s` | `12.2 s`, `1.3 GB` | `3.74 MB` | `60 s`, `314 MB` | `grep` / `diff` |
| Indexed gzip JSONL | `0.08 s` / `15.7 s` | `0.6 s`, `1.7 GB` (naive) / `537 MB` (tuned) | `3.98 MB` | — | `zcat`, `grep` |
| Content-hashed parts | `0.17 s` / `27 s` | `0.9 s`, `166 s` whole | `6.50 MB` | — | partly |
| HDF5 | `0.8 s` / `2.6 s` (+`6.7 s` `5.6 MB` wasm) | `1.5 s`, `395 MB` | `8.82 MB` | cannot (non-deterministic bytes) | HDF5 tools |

**Finalist head-to-head (resumable binary vs. tuned indexed lines, 4× throttled 2 cores):**
- **DNN (10,776 files):** binary `0.2 s / 2.0 s / 215 MB` vs. indexed lines `0.17 s / 7.0 s / 250 MB`.
- **5× DNN (53,880 files):** binary `0.83 s / 11.0 s / 350 MB` vs. indexed lines `0.26 s / 27.6 s / 537 MB`; wire walk `13 ms` vs. `1.8 s`; saved self-contained HTML `~10 MB` vs. `~20 MB`.

**IndexedDB resume & self-saving proof (2026-11-21):**
- A `file://` page persisted each completed `.fpk` frame to IndexedDB (`<= 15%` time overhead, zero extra peak RAM). Closing the browser at 60% and reopening resumed `6,400` DNN files in `3.4 s` (`32,512` 5× DNN files in `4.1 s`) and produced **identical bytes** to an uninterrupted scan in Node or browser.
- Packaging the self-contained HTML with `53,880` files (`9.98 MB` base64 data block) took `< 0.5 s` and reopened cleanly from `file://`.

## 12. Open-Standard Security Requirements and Substrate Cutover

### Ten forward-looking open-standard requirements (2026-11-21 Turn 10)
1. **Zero internal or third-party imports** in `packages/stored-form` so it can be spun out as a standalone open-source package once a second consumer exists.
2. **Lossless binary ↔ text round-trip** tested as an invariant, backed by this spec and independent blind readers.
3. **Guaranteed bounded termination:** any byte stream returns facts or a refusal in bounded time and memory, tested by mutation fuzzing.
4. **Pure canonical data:** zero expressions, plugins, or external references; one canonical content hash per fact set.
5. **Every string untrusted:** viewers render text only, disk exporters guard against Windows reserved names / ADS / traversal, agents treat comments as data rather than instructions.
6. **Non-executable HTML embedding:** portable saved pages embed `.fpk` as base64 inside a non-executable `<script type="application/octet-stream">` / data block so trusted viewers can import another page's data without running its code.
7. **Text-based authored plans beside scans:** World Map boards stay plain text joined by stable file/symbol names (ghosting cleanly when a target vanishes on rescan).
8. **Explicit scope and zero source leakage:** every scan declares what was kept and left out, stores zero source bodies or absolute paths, and audits config values for sensitive strings.
9. **Pre-1.0 closing doors:** signature bytes (`FPK`), file extension (`.fpk`), sorting rules, hash choice, and vendor-neutral format name are provisional until 1.0.
10. **Ecosystem alignment:** compare shape against SCIP and measure across diverse real repositories before freezing 1.0.

### Reviews and layout changes
- **Second adversarial review (2026-12-03, `storedForm.review2.test.ts`):** broke two guarantees twice by distinct mechanisms — bounded reader cost per input byte, and single-map determinism across readers — leaving 9 expected-failure tests under the stop-mending rule.
- **Layout version 2 (2026-12-08, Slice A1) and single-substrate cutover (2026-12-09):** replaced relative Markdown link strings and v1's link-parsing rule on dependencies, type references, and documentation references with direct canonical target paths (`to`, optional `toSymbol`), enforced `MAX_SECTION` per `add()` with full string-table rollback, and added streaming `writeTextLines` plus a runtime-safe string ceiling on `textOf` — resolving all 9 remaining review-2 findings (zero `it.fails` remaining). On 2026-12-09, `.fpk` graduated to the sole live base substrate (`<root>/scan.fpk`, derived and gitignored) with Markdown exported on demand via `live-docs:export-markdown`.
- **Layout version 3 (2026-12-10, `baseLayer` retirement):** retired mirror-era head layout fields (`baseLayer`, `extension`), `file.layer`, and the last relative display-link fields (`entry.symbol.link`, `entry.declarer.link`, `symbol.source.path`, `citedBy[].link`, `reExport.from.link`), replacing them with canonical `root`, `entry.symbol.slug`, `entry.declarer`, `symbol.sourceLine`, `citedBy: string[]`, and `reExport.from: { label, to, toSymbol? }`. Moved Markdown export path validation and relative-link derivation (`docPathOf`, `docLinkOf`, `checkExportPaths`) out of `@live-documentation/stored-form` into `@live-documentation/engine/live-docs/export`.
- **Layout version 4 (2026-12-12)** adds the optional source anchor `from` to a dependency.
- **Layout version 5 (2026-12-16)** adds a symbol's optional `owner` and `reducedParameters` (symbol mark bits 4 and 5), written only for symbols that share a name, so that a row's address needs no position. Measured that day on 26 fresh scans, 16,327 of 227,843 rows carry either fact, and 505 rows have no address of their own ([what they are](polyglot-adapters.md#what-tells-two-rows-of-one-name-apart)). Regenerate older scans from the source files. The reader refuses earlier layouts.
- **Layout version 6 (2026-12-17)** adds optional `nestedRepositories` to the head (section 4.1) and matching `[null,"nested-repository",...]` lines to the text form (section 8), recording each non-ignored submodule or plain nested repository (`path`, `kind`, `state`, optional outer `160000` `pinnedSha`) in strict path order so history head checks and the Explorer recognize independent revision boundaries without spawning `git` inside nested folders. Regenerate older scans from the source files. The reader refuses earlier layouts.
- **Layout version 7 (2026-12-22)** adds what a symbol is made of (`parts`, symbol mark bit 6): of the 2,093 fields of this repository's own public types, a scan had said the type of one. On this repository the scan grew from 940 KB to 1.2 MB, and on WebsitePanel's trunk (3,965 files, C#) from 976 KB to 1,328 KB, with the reading time as before (40.5 and 41.9 seconds). Regenerate older scans from the source files. The reader refuses earlier layouts.
- **Shared framing & companion `history.fpk` (2026-12-12, layout v3 on 2026-12-14, layout v4 on 2026-12-16):** factored the zero-dependency binary framing, LEB128 varints, strict UTF-8 decoding, Web Crypto SHA-256, raw-deflate streaming inflation bounds, and path/anchor/folder validators into `packages/stored-form/src/framing.ts`, shared by `storedForm.ts` (`scan.fpk`) and the append-only chunked binary history companion `packages/stored-form/src/historyPack.ts` (`history.fpk`, exported as `@live-documentation/stored-form/history`; see [Change over Time](change-over-time.md)). Layout 2 of the companion added a dependency's optional source anchor (`from`) to its row, and layout 3 replaced lossy content-only `touched` with lossless VCS in-place `modified` paths in `SHAPE_CHUNK` deltas so directly edited files stay distinct from unchanged affected wire-neighbours. Layout 4 keeps, for a symbol that shares its name, the same `owner` and `reducedParameters` section 4.3 keeps in the scan, so that a row's address reads at a past commit by the scan's own rule. All 14 findings from a zero-context blind independent adversarial review of `historyPack.ts` (pre-inflate `INDEX` bound & SHA-256 check, `MAX_HISTORY_CHUNK_STEPS = 1024`, writer global inflation bound, canonical lens & prototype guards, duplicate-slug/reserved-bit/canonicality refusals) are enforced and covered by regression tests in `packages/stored-form/test/historyPack.test.ts`.
