# Reading one exported Live Doc

Read this with [the skill](SKILL.md). For the current flags use the command's `--help`. The [document grammar](../../../packages/engine/src/live-docs/document.ts) and [stored form](../../../docs/architecture/stored-form.md) define what the scan retains.

1. **Metadata** identifies the file and its role. An entry can be a program, manifest command or module, service opening, tool configuration or configured entry point. Tests count as starts by their archetype. Look at why the walk started there before calling something production code.
2. **Authored** holds an author's own account when present. The generated **Description** comes from the file's opening comment or docstring.
3. **Public Symbols** gives names, kinds, source lines where available, and anchors. Follow a parameter or return type to its anchor. A link such as `#symbol-door` stays inside the file. Re-exported symbol anchors can lead to the original declaration in another file.
4. **Dependencies** distinguishes links to identified files and symbols from names left unresolved or external. A type-only reference establishes a type dependency. A contract can match a route or database object. Configuration can match an address. Check the file before claiming which function issues a request.
5. **Coverage** matters when a walk ends early. Inspect's reach report distinguishes unsupported, partly read and unread files, names left unlinked and files reached only from tests. A scan can miss computed imports and reflection. Exporting Markdown renders the stored facts on demand. Correct extraction errors in the reader that produced them.

For a worked case, compare [two questions about the same function](../../../docs/guides/tracing-impact.md#symbol-level-pathfinding). For a view code, the [codec](../../../packages/explorer/src/client/persistence/view-code.ts) wraps the compressed `?s=` value in `ld:`. It requires the same scan to recover the view.
