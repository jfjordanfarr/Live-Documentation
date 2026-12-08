# `packages/explorer/src/client/copy/subject.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/copy/subject.ts`
- File Bytes: 6474
- Generated At: 2026-12-08T20:42:22.615Z

## Authored
### Purpose
What a thing on the page copies, in one place: `copyText` gives the command line's form of a file (its workspace-relative path), a symbol (`path#Symbol`), a directory (its path, `.` for the scan root) and a World Map thing with no folder (its board name); `copyCommands` gives a menu's Copy entries for the same thing; `subjectOfMarks` reads which thing an element stands for from the marks the page already draws (`data-node-id` with `data-symbol`, a card's `data-id`, `data-directory`, `data-file`, the World Map's `data-piece` and `data-region`, and a panel's own `data-copy-file`, `data-copy-symbol`, `data-copy-directory`). Pure: no document is needed to test it.

### Notes
- Written on 2026-12-02 for the owner's "copypaste heaven" ([Turn 2 of that day's record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-02/2026-12-02.1.record.md#turn-2); before it, "I am a copy-paste monster", [Turn 5 of 2026-11-30](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/2026-11-30.1.record.md#turn-5)). The keyboard's copy ([keyboard.ts](keyboard.ts.mdmd.md)) and the menus (`copyMenuCommands` in [index.ts](../index.ts.mdmd.md)) both read it, so the two cannot disagree.
- The forms are the command line's, `npm run live-docs:link -- --pin <path>[#Symbol]` and `--open <directory>`, so that what a person copies an agent can be handed. Internals copy the file's path, since no `#Symbol` names them there.
- A World Map door, wire, crossing or shared token returns `none`, which stops the walk outward: copying the thing a door hangs on would surprise. No form for them was chosen.
- The rule is in [Interaction and Accessibility](../../../../../../../.mdmd/layer-2/design-system/interaction-and-accessibility.mdmd.md); every place a name is drawn is in [the audit of 2026-12-02](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-02/Probes/copying/README.md).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
What a thing on the page copies. One answer, read by the keyboard's copy (Ctrl+C or Cmd+C with nothing selected,
`keyboard.ts`) and by the menus' Copy entries, so that the two can never disagree. The text is the command line's own
form of the thing: a file's workspace-relative path, `path#Symbol` for a symbol it exposes, a directory's path (`.`
for the scan root), as `npm run live-docs:link -- --pin <path>[#Symbol]` and `--open <directory>` take them.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `CopySubject` {#symbol-copysubject}
- Type: type
- Source: [source](../../../../../../../packages/explorer/src/client/copy/subject.ts#L11)

##### `CopySubject` — Summary
A thing that a copy names. A World Map thing with no folder, or a region, is named by its board name alone.

#### `MarkedSubject` {#symbol-markedsubject}
- Type: type
- Source: [source](../../../../../../../packages/explorer/src/client/copy/subject.ts#L18)

##### `MarkedSubject` — Summary
What an element's marks say: a subject; a World Map piece, which the page resolves to its folder; a thing that copies nothing; or not a thing at all.

#### `Marks` {#symbol-marks}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/copy/subject.ts#L25)

##### `Marks` — Summary
The marks of one element, read without a document: its attributes and its classes.

#### `CopyCommand` {#symbol-copycommand}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/copy/subject.ts#L31)

##### `CopyCommand` — Summary
A menu's copy entry: its words and the text it puts on the clipboard.

#### `copyText` {#symbol-copytext}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/copy/subject.ts#L39)
- Parameters: `subject`: [`CopySubject`](#symbol-copysubject)

##### `copyText` — Summary
The text a copy of the thing puts on the clipboard, in the command line's form.

#### `copyName` {#symbol-copyname}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/copy/subject.ts#L50)
- Parameters: `subject`: [`CopySubject`](#symbol-copysubject)

##### `copyName` — Summary
The thing's own name: a file's or directory's last segment, a symbol's name, a board thing's name.

#### `copyCommands` {#symbol-copycommands}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/copy/subject.ts#L63)
- Returns: [`CopyCommand`](#symbol-copycommand)[]
- Parameters: `subject`: [`CopySubject`](#symbol-copysubject)

##### `copyCommands` — Summary
The menu's copy entries for a thing, in their order: the command line's form first (Copy path, or Copy reference for a
symbol), then Copy name where the name is not the same text.

#### `subjectOfMarks` {#symbol-subjectofmarks}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/copy/subject.ts#L78)
- Returns: [`MarkedSubject`](#symbol-markedsubject)
- Parameters: `marks`: [`Marks`](#symbol-marks)

##### `subjectOfMarks` — Summary
What one element's marks say it stands for, or `undefined` when it is not a thing and the walk goes on to its parent.
The marks are the page's own: a panel's `data-copy-*`, a link's or a row's `data-node-id` (with `data-symbol`), a 2D
card's `data-id`, a hidden cell's `data-kind` and `data-path`, a directory's `data-directory`, and the World Map's
pieces, regions and links. A World Map door, wire, crossing or shared token is a thing that copies nothing, so the
walk stops there rather than copy the piece it hangs on.

#### `pieceSubject` {#symbol-piecesubject}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/copy/subject.ts#L119)
- Returns: [`CopySubject`](#symbol-copysubject)

##### `pieceSubject` — Summary
A World Map piece: its folder where it has one, which the Local Map opens; else its board name.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`pin-state.INTERNAL_SYMBOL`](../views/pin-state.ts.mdmd.md#symbol-internal_symbol)
<!-- LIVE-DOC:END Dependencies -->
