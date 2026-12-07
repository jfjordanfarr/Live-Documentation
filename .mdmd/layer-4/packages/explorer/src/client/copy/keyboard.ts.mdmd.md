# `packages/explorer/src/client/copy/keyboard.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/copy/keyboard.ts`
- File Bytes: 5334
- Generated At: 2026-12-07T05:04:52.554Z

## Authored
### Purpose
Copy by the keyboard on the thing attended to. It answers the page's own `copy` event (Ctrl+C or ⌘+C) when nothing is selected and no field holds the focus, with the text [subject.ts](subject.ts.mdmd.md) gives for the thing that holds the keyboard's focus (when that focus came from the keyboard), else the thing under the pointer, else the thing that holds the focus; and shows "Copied" at the thing ([clipboard.ts](clipboard.ts.mdmd.md)). `subjectOfElement` walks out from an element to the first that names a thing.

### Notes
- Written on 2026-12-02 ([Turn 2 of that day's record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-02/2026-12-02.1.record.md#turn-2)). Answering the event with `clipboardData.setData` needs no permission and no secure context, since it is the person's own gesture; seen working in Chromium on a served page and on the scanning page opened from disk, under its policy.
- A selection, or a field, keeps the browser's copy: the rule of 2026-11-30 that text is selected and copied as on a page stands ([local-map-selection.spec.ts](../../../../../tests/e2e/local-map-selection.spec.ts.mdmd.md)).
- The focus is taken first only when it is `:focus-visible`, so that after a click on a card's name, the pointer moved to another card is what Ctrl+C copies.
- The page resolves a drawn id to its file's path in the picture shown, at a moment of the history its path then, and a World Map piece to its folder (`index.ts`). A 3D sphere or bubble is drawn in WebGL and carries no element, so it is not copied; the 3D names and chips are, by their marks.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `SubjectResolvers` {#symbol-subjectresolvers}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/copy/keyboard.ts#L13)

##### `SubjectResolvers` — Summary
What the page tells the keyboard's copy: how a drawn id and a board name become what they copy.

#### `FoundSubject` {#symbol-foundsubject}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/copy/keyboard.ts#L21)

##### `FoundSubject` — Summary
A thing found on the page, and the element it was found at.

#### `subjectOfElement` {#symbol-subjectofelement}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/copy/keyboard.ts#L27)
- Returns: [`FoundSubject`](#symbol-foundsubject)
- Parameters: `resolve`: [`SubjectResolvers`](#symbol-subjectresolvers)

##### `subjectOfElement` — Summary
The thing an element lies in, walking out from it to the first element whose marks name one; null when none does.

#### `installCopyByKeyboard` {#symbol-installcopybykeyboard}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/copy/keyboard.ts#L48)
- Parameters: `options`: [`SubjectResolvers`](#symbol-subjectresolvers)

##### `installCopyByKeyboard` — Summary
Listen for the page's copy; the returned function stops listening.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`clipboard.showCopied`](./clipboard.ts.mdmd.md#symbol-showcopied)
- [`subject.CopySubject`](./subject.ts.mdmd.md#symbol-copysubject) (type-only)
- [`subject.copyText`](./subject.ts.mdmd.md#symbol-copytext)
- [`subject.pieceSubject`](./subject.ts.mdmd.md#symbol-piecesubject)
- [`subject.subjectOfMarks`](./subject.ts.mdmd.md#symbol-subjectofmarks)
<!-- LIVE-DOC:END Dependencies -->
