# `tests/integration/fixtures/c-include-excluded/gen/table.def`

## Metadata
- Layer: 4
- Archetype: unsupported
- Code Path: `tests/integration/fixtures/c-include-excluded/gen/table.def`
- File Bytes: 107
- Generated At: 2026-12-07T05:04:57.927Z

## Authored
### Purpose
The generated table `main.c` includes: its size and its lookup, which the C reader reads from here for the names the including file uses.

### Notes
_No reader handles this kind of file yet, so the generated sections are empty for that reason, not because the file exposes or uses nothing. Revisit this note when a reader arrives._
- Written 2026-11-19 for the equivalence of the history's tree with the whole tree; see `src/main.c`. No reader handles the kind on its own, but the C reader opens the file through `main.c`'s include.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
