# `.mdmd/layer-3/stored-form.mdmd.md`

## Metadata
- Layer: 4
- Archetype: document
- Code Path: `.mdmd/layer-3/stored-form.mdmd.md`
- File Bytes: 69911
- Generated At: 2026-12-08T22:05:34.900Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
_Current specification as of 2026-12-08 (layout version 2). Implemented in `packages/stored-form/src/storedForm.ts` and used in production by the single-file browser scanning page (`live-documentation-scanner.html`), `live-docs:generate --stored-form` / `--stored-form-only` (`storedFormSink.ts`), `live-docs:visualize --from-stored-form` / `--single-file`, `live-docs:scanner --embed`, and `proof:real-repositories`. Committed direction (2026-12-06 Turn 3): graduate `.fpk` to the base substrate with Markdown exported on demand. Format names, magic bytes, extension (`.fpk`), and text header remain provisional until a 1.0 release._
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `The Stored Form of a Scan's Facts` {#symbol-the-stored-form-of-a-scans-facts}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L1)

##### `The Stored Form of a Scan's Facts` — Summary
_Current specification as of 2026-12-08 (layout version 2). Implemented in `packages/stored-form/src/storedForm.ts` and used in production by the single-file browser scanning page (`live-documentation-scanner.html`), `live-docs:generate --stored-form` / `--stored-form-only` (`storedFormSink.ts`), `live-docs:visualize --from-stored-form` / `--single-file`, `live-docs:scanner --embed`, and `proof:real-repositories`. Committed direction (2026-12-06 Turn 3): graduate `.fpk` to the base substrate with Markdown exported on demand. Format names, magic bytes, extension (`.fpk`), and text header remain provisional until a 1.0 release._

#### `1. What it is` {#symbol-1-what-it-is}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L7)

##### `1. What it is` — Summary
A **scan** is what was read from one folder: for each file of the folder that was kept, the facts a reader of its language found in it. The stored form keeps one scan in one file, in a compact binary **layout**, and says exactly the same facts in a **text form** of one fact a line. Each converts to the other without loss, and each has one form for one set of facts: one set of facts gives one text and one set of uncompressed sections (section 3.4 says what may differ).

#### `2. Conventions` {#symbol-2-conventions}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L15)

##### `2. Conventions` — Summary
A sentence marked **Provenance** names a reference implementation, its tests or a platform for context only; it is non-normative and no rule of this specification rests on it.

#### `2.1 Numbers` {#symbol-21-numbers}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L19)

#### `2.2 Strings` {#symbol-22-strings}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L34)

##### `2.2 Strings` — Summary
A **string** is a sequence of Unicode scalar values: code points from U+0000 to U+10FFFF, other than the surrogates U+D800 to U+DFFF. It is stored as UTF-8 (RFC 3629).

#### `2.3 Path order` {#symbol-23-path-order}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L47)

##### `2.3 Path order` — Summary
Files are kept in **path order**: by the bytes of their paths' UTF-8, compared byte by byte as unsigned numbers, a path that is a prefix of another coming first.

#### `2.4 Paths, anchors and links` {#symbol-24-paths-anchors-and-links}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L55)

##### `2.4 Paths, anchors and links` — Summary
The checks below compare characters as ASCII: `A` to `Z` and `a` to `z` are the letters, `0` to `9` are the digits, and case is folded only where it says so.

#### `3. The file` {#symbol-3-the-file}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L82)

#### `3.1 The signature` {#symbol-31-the-signature}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L90)

##### `3.1 The signature` — Summary
Eight bytes, `89 46 50 4B 0D 0A 1A 0A`, shaped as PNG's: a high byte, three letters (provisional), a CR LF, a ^Z and an LF, so that a transfer that changes line endings or drops the high bit is caught at once. Anything else is refused.

#### `3.2 Frames` {#symbol-32-frames}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L94)

##### `3.2 Frames` — Summary
Each section is a frame. Its 45-byte header is:

#### `3.3 The order of frames` {#symbol-33-the-order-of-frames}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L117)

#### `3.4 One form, and the content's name` {#symbol-34-one-form-and-the-contents-name}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L129)

#### `3.5 Limits` {#symbol-35-limits}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L139)

##### `3.5 Limits` — Summary
These are checked before anything is allocated or inflated. Each, when broken, is a refusal that says which.

#### `4. The sections` {#symbol-4-the-sections}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L168)

#### `4.1 The head` {#symbol-41-the-head}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L170)

#### `4.2 Strings` {#symbol-42-strings}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L184)

##### `4.2 Strings` — Summary
`count` texts. Together, the strings sections of a file are its **string table**. Strings are numbered from 0 in the order they appear across all strings sections.

#### `4.3 Records` {#symbol-43-records}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L192)

##### `4.3 Records` — Summary
`count` file records, back to back, with no byte after the last. Each record, in this order, where `[x]` is present when its mark says so and `list(x)` is a count and then that many `x`:

#### `4.3.1 Deterministic link derivation (docLinkOf) (heading)` {#symbol-431-deterministic-link-derivation-doclinkof}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L270)

##### `4.3.1 Deterministic link derivation (docLinkOf) (heading)` — Summary
Given a location `location`, the holding file's path `fromCodePath`, a target path `to`, an optional anchor `toSymbol`, and a boolean `bareSelf` (`true` for type references and documentation references, `false` for dependencies):

#### `4.4 Paths` {#symbol-44-paths}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L283)

##### `4.4 Paths` — Summary
`count` paths, front-coded, in the records' order:

#### `4.5 Wires` {#symbol-45-wires}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L297)

##### `4.5 Wires` — Summary
For each file, in order, its **outbound wires**:

#### `4.6 The end` {#symbol-46-the-end}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L313)

##### `4.6 The end` — Summary
The content's name, 32 bytes (section 3.4).

#### `5. The graph` {#symbol-5-the-graph}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L317)

##### `5. The graph` — Summary
The graph is what the facts say about connection. A reader that gives one gives it by the rules below. (**Provenance:** they are the rules of `deriveLiveDocGraph` in this repository's engine, but this text is the authority.)

#### `6. Reading` {#symbol-6-reading}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L351)

##### `6. Reading` — Summary
A reader takes any bytes at all and returns facts or a refusal that says why. It never hangs and never fails in any other way. There is no expression, no filter, no plugin, and no reference to anything outside the file.

#### `7. Writing` {#symbol-7-writing}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L407)

#### `7.1 As facts arrive` {#symbol-71-as-facts-arrive}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L409)

##### `7.1 As facts arrive` — Summary
A writer is handed a scan's head, then its files one at a time in path order, then told to finish. A file out of path order, a file whose document path collides with an already-added file (or vice versa), a fact the layout cannot hold as it is (an absolute path, a lone surrogate, a number out of range, an invalid anchor or link), or a file that would push the current chunk's strings, the current chunk's records, or the cumulative paths section past `MAX_SECTION` is refused immediately in `add()`. A refused file rolls back any strings it newly interned and leaves the writer as it was, so a host may count it as left out and go on.

#### `7.2 Going on from a stop` {#symbol-72-going-on-from-a-stop}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L430)

##### `7.2 Going on from a stop` — Summary
An unfinished file is whole up to its last frame that fits. To go on from it:

#### `8. The text form` {#symbol-8-the-text-form}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L440)

##### `8. The text form` — Summary
One fact a line. The text is UTF-8 with no byte-order mark (a leading `EF BB BF` is refused, not stripped), and decoded strictly as section 2.2 decodes a string. Every line ends with LF (U+000A), the last one included, and no line holds a CR. Each line is one JSON value (RFC 8259) written in exactly one way, given in section 8.1. Members whose value is absent are left out of objects. In the layout, an absent value and an empty list are kept apart, and the text keeps them apart the same way: a missing line, or a line holding `[]`.

#### `8.1 How each value is written` {#symbol-81-how-each-value-is-written}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L549)

##### `8.1 How each value is written` — Summary
Only these forms are written, and no other is accepted.

#### `9. What a consumer owes` {#symbol-9-what-a-consumer-owes}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L588)

##### `9. What a consumer owes` — Summary
Every string in a scan came from someone else's files, and the scan itself may have come from anyone. The layout never interprets a string, and a reader's checks make a file well formed, never trustworthy. A consumer owes:

#### `10. Stable names` {#symbol-10-stable-names}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L598)

##### `10. Stable names` — Summary
Authored plans, a World Map's board, are kept as text beside the scans and joined to them by names. What the layout offers as a name:

#### `11. Empirical Benchmarks and Resume Proof` {#symbol-11-empirical-benchmarks-and-resume-proof}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L606)

##### `11. Empirical Benchmarks and Resume Proof` — Summary
_Migrated from retired `Work/tool-arrives-on-windows.md` and stored-form research (2026-12-07)._

#### `7-format research comparison (2026-11-21, Chromium throttled 4× on 2 cores) (heading)` {#symbol-7-format-research-comparison-2026-11-21-chromium-throttled-4-on-2-cores}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L610)

##### `7-format research comparison (2026-11-21, Chromium throttled 4× on 2 cores) (heading)` — Summary
Measured on DNN Platform (`10,776` files) and 5× DNN (`53,880` files):

#### `12. Open-Standard Security Requirements and Substrate Cutover` {#symbol-12-open-standard-security-requirements-and-substrate-cutover}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L632)

#### `Ten forward-looking open-standard requirements (2026-11-21 Turn 10) (heading)` {#symbol-ten-forward-looking-open-standard-requirements-2026-11-21-turn-10}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L634)

#### `Second adversarial review & Layout v2 Substrate Cutover (Slice A1) (heading)` {#symbol-second-adversarial-review--layout-v2-substrate-cutover-slice-a1}
- Type: heading
- Source: [source](../../../layer-3/stored-form.mdmd.md#L646)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
