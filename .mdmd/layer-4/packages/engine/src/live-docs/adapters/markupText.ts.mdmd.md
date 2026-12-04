# `packages/engine/src/live-docs/adapters/markupText.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/adapters/markupText.ts`
- Generated At: 2026-12-04T13:30:54.130Z

## Authored
### Purpose
How HTML reads markup's text, once for every reader of markup: comments written over, and each element whose content is text to its end tag (`<script>`, `<style>`, `<textarea>`, `<title>`), with each `<script>` element's attributes and where its text lies.

### Notes
- Written on 2026-12-04 for the second brief of the day's builder `scripts` ([the day's record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1); [the hand readings and the numbers](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/inline-scripts/README.md)).
- Moved out of `html.ts` when a page's own script blocks came to be read, so that the markup readers and the reader of those blocks find a `<script>` by one reading, a block an HTML comment holds being none.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `withoutHtmlComments` {#symbol-withouthtmlcomments}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/markupText.ts#L37)

##### `withoutHtmlComments` — Summary
The markup with what HTML makes no element of written over in spaces ({@link inSpaces}), so that positions keep:
each comment, as HTML parses one, from `<!--` to the first `-->` or `--!>` after it, or at once when it is `<!-->`
or `<!--->`, so that the content a downlevel-revealed conditional comment (`<!--[if !IE]><!--> … <!--<![endif]-->`)
leaves outside every comment is kept, and a comment left open runs to the end; and the text of each `<script>`,
`<style>`, `<textarea>` and `<title>`, which HTML reads as text to that element's end tag, so that an `id=`, `src=`
or `href=` a script's code or comment writes is no element's (mojoPortal's ckeditor samples write `// Replace the
\<textarea id="editor"> …`; a script's own references are the DOM heuristic's, read from its syntax tree). `<!--`
opens a comment only where a tag may start: never inside a tag's quoted attribute value. No browser runs a script,
loads a style sheet or makes an element that a comment holds, so the readers of markup read none (the comment guard
of 2026-11-21, `commentGuard.test.ts`). A `<noscript>`'s text, raw to a browser that runs scripts, is read as markup.

#### `ScriptElement` {#symbol-scriptelement}
- Type: interface
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/markupText.ts#L42)

##### `ScriptElement` — Summary
A `<script>` element of markup, as HTML's tokenizer finds one: its start tag's attributes, and where its text lies.

#### `scriptElements` {#symbol-scriptelements}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/markupText.ts#L54)
- Returns: [`ScriptElement`](#symbol-scriptelement)[]

##### `scriptElements` — Summary
Every `<script>` element of markup outside a comment, by the same reading as {@link withoutHtmlComments}: a `<script>`
an HTML comment holds is no element, and its text runs to the first `</script` after its start tag.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`spaces.inSpaces`](./spaces.ts.mdmd.md#symbol-inspaces)
<!-- LIVE-DOC:END Dependencies -->
