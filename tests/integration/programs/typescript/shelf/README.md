# Shelf fixture

_Current, December 6, 2026._ A small invented command-line tool in TypeScript that keeps a shelf of notes. It exists to be looked at: one file, [registry.ts](src/commands/core/registry.ts), is joined to more files than the 2D map draws as cards unasked (Pin That Many Use, forty-eight), so that its picture is folded, and the browser cases about the folded picture stand on a sample that does not grow as this repository does.

Build its Explorer with `npm run live-documentation:visualize:shelf`, which writes `dist/explorer/samples/shelf`. The Live Docs are generated into a temporary copy; this folder is never written to.

## What is where

| Directory | What it holds |
| --- | --- |
| `src/commands/core/` | The registry, the types and errors it uses, and the help that reads it: the pin's own folder, three joined files, drawn as cards. |
| `src/commands/` | Forty-nine commands, each registering itself: more than the cards left unspent, so the folder keeps them among its cells and counts them on its handle. |
| `src/cli/`, `src/util/`, `src/plugins/` (two levels deeper), `src/backgroundJobScheduling/`, `src/internationalization/` | Files that use the registry, or that it uses, in folders off the pin's path: each closed and counted. Two names are long: one breaks between its words, one is a single word that its box must hold whole. |
| `tests/` | Tests of the registry and of two commands, closed and counted at the scan root. |
