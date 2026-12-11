# link-targets

The workspace of the browser case `tests/e2e/link-targets.spec.ts`: one source file whose top-level file JSDoc links to a document by every form CommonMark reads for a target that holds parentheses, and whose symbol docstring holds a heading line that is escaped in generated output.

| Path | What it is |
| --- | --- |
| `src/plan.ts` | Top-level file description linking `notes/plan (draft).md` in angle brackets, bare with parentheses that pair, percent-encoded, with backslash escapes, with a title in quotes, with a title in parentheses, into `app/(auth)/`, and by reference (`[by reference][plan]`); plus `draftPlan`, whose docstring holds ``#### `notes` `` |
| `notes/plan (draft).md` | The document they name, a name with a space and parentheses |
| `app/(auth)/notes.md` | A document in a folder named as a web framework's route group |

`npm run live-documentation:visualize:link-targets` scans a copy into `scan.fpk` and builds the Explorer over it into `dist/explorer/samples/link-targets`.
