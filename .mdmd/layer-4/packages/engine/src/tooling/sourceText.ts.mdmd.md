# `packages/engine/src/tooling/sourceText.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/tooling/sourceText.ts`
- File Bytes: 7088
- Generated At: 2026-12-08T20:42:22.552Z

## Authored
### Purpose
The one reading step for a source file's text: a byte-order mark decides (UTF-8, UTF-16 either way); without one, UTF-16 only where it is certain, then UTF-8, then Windows-1252; anything else is not read and is named. Every language reader takes its text from `readSourceText`, and the generator classifies each file with `decodeSourceText` to say which rule read it.

### Notes
- Written 2026-11-19 in [the Windows and command-line probe's third leg](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/windows-and-cli/README.md#third-leg-november-19), at the root's ruling: each reader had opened its own file as UTF-8, so UTF-16 C# and SQL (as SQL Server Management Studio and Visual Studio save them) gave no symbols and Windows-1252 text came out with U+FFFD, with nothing said. The C#, SQL, PowerShell and .NET readers were being changed by other builders that day; the lines that move them onto this step are in the probe's record.
- UTF-16 without a mark is taken only when every pair of bytes is one zero byte and one that is not, the zero always on the same side: no one-byte text holds a zero byte in every other place. A file with a character above U+00FF and no mark is not guessed at, and is not read.
- The decoders are the platform's (`TextDecoder`); the test holds them to PowerShell 7's `Get-Content` where PowerShell is installed.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The one reading step for a source file's text: every language reader takes
a file's characters from here, so that a file is read by one rule, whatever
the tool that saved it, and a run can say which rule read it.

Written 2026-11-19, after a cold run on Windows-shaped code found SQL and C#
saved as UTF-16 (as SQL Server Management Studio and Visual Studio save
them) giving no symbols and no warning, and Windows-1252 text garbled
silently, each reader having opened its own file as UTF-8. The rule, in
order:

1. A byte-order mark decides: UTF-8, UTF-16 little-endian or big-endian.
   The mark is not part of the text.
2. UTF-16 without a mark is recognised only where it is certain: an even
   number of bytes, every character in it between U+0001 and U+00FF, so
   that one byte of every pair is zero and the other is not. No text in a
   one-byte encoding holds a zero byte in every other place. A file with a
   character above U+00FF and no mark is not guessed at: the guess would
   weigh the frequency of zero bytes, and a wrong guess reads a file as
   nonsense.
3. Bytes that are valid UTF-8 and hold no zero byte are UTF-8.
4. Bytes that are not valid UTF-8 and hold no zero byte and no control
   character but tab, line feed, vertical tab, form feed, carriage return
   and the end-of-file mark (0x1A) are Windows-1252, what Windows
   PowerShell 5.1 and the older Windows editors write by default.
5. Anything else is not text this step knows: not read, and named.

The decoders are the platform's own (`TextDecoder`); a test holds the
results to PowerShell 7's `Get-Content` with the encoding Windows itself
would use.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `SourceTextReading` {#symbol-sourcetextreading}
- Type: type
- Source: [source](../../../../../../packages/engine/src/tooling/sourceText.ts#L39)

##### `SourceTextReading` — Summary
How a file's bytes became text, or why they did not.

#### `decodeSourceText` {#symbol-decodesourcetext}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/sourceText.ts#L47)
- Returns: [`SourceTextReading`](#symbol-sourcetextreading)

##### `decodeSourceText` — Summary
A file's bytes read by the rule of this module.

#### `unmarkedUtf16` {#symbol-unmarkedutf16}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/sourceText.ts#L81)

##### `unmarkedUtf16` — Summary
The byte order of UTF-16 without a mark, where it is certain: an even, non-zero number of bytes in which every
pair is one zero byte and one byte that is not zero, the zero always on the same side. The binary sniff
(`isBinaryContent`) asks the same of a file's head, so that what this step reads as text is never called binary.

#### `SourceReads` {#symbol-sourcereads}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/sourceText.ts#L101)

##### `SourceReads` — Summary
The run's reads of its files, where a run hands them: the file index the generator hands every reader carries them
(`WorkspaceFileIndex`, `workspaceReads` in `workspaceFiles.ts`), so that each file is read once per run and decoded
once, through the host that runs the engine. An index made otherwise, as a reader's own tests make one, has none.

#### `readSourceReading` {#symbol-readsourcereading}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/sourceText.ts#L109)
- Parameters: `reads`: [`SourceReads`](#symbol-sourcereads)

##### `readSourceReading` — Summary
A source file's reading by {@link decodeSourceText}: from the run's reads where they are handed, else from the disk
by the Node host (`nodeHost.ts`), as for a reader called with no run.

#### `readSourceText` {#symbol-readsourcetext}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/sourceText.ts#L119)
- Parameters: `reads`: [`SourceReads`](#symbol-sourcereads)

##### `readSourceText` — Summary
A source file's text, for a language reader: read by {@link decodeSourceText}, and empty when the bytes are not
text this step knows, so that such a file is read as holding nothing and the run goes on; the generator names it.
Every reader hands the run's reads it was handed (`fileIndex`), so that the file is read once in the run.

#### `throwIfMachineFailure` {#symbol-throwifmachinefailure}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/sourceText.ts#L131)

##### `throwIfMachineFailure` — Summary
For a catch around a read or a probe of a file that reads a failure as "not read" or "not there": throws on a failure
of the machine's (`machineFailure`: too many open files, a full disk, a file another process holds), so that it
reaches the generator's catch, which names it, and the history writes no summary made with it; returns for any
other, absence (`ENOENT`) among them, which is the file's answer. Since 2026-11-20; before, every such catch
swallowed the machine's failures too, and a file read in one went into a summary as empty.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`processMark.failedCall`](../live-docs/processMark.ts.mdmd.md#symbol-failedcall)
- [`processMark.machineFailure`](../live-docs/processMark.ts.mdmd.md#symbol-machinefailure)
- [`workspaceFiles.requireDiskFallback`](./workspaceFiles.ts.mdmd.md#symbol-requirediskfallback)
<!-- LIVE-DOC:END Dependencies -->
