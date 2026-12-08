# `scripts/oracle/PlSqlEmitter.java`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/oracle/PlSqlEmitter.java`
- Entry: program [`main`](#symbol-main)
- File Bytes: 10884
- Generated At: 2026-12-08T20:42:25.550Z

## Authored
### Purpose
The PL/SQL oracle's emitter: a Java program, built by [`plsql-compare.ts`](./plsql-compare.ts.mdmd.md) beside the parser it generates from the ANTLR project's PL/SQL grammar, that prints as JSON what the grammar says about each file: its parse errors; every top-level CREATE of a package, package body, procedure, function, view, table, trigger, type, type body, synonym or sequence, with its line; the procedures and functions a package spec or body holds; and every table read or written, routine a call statement runs and function called with arguments, with the parts of each name as written.

### Notes
- Written on 2026-11-19 in scratch for the SQL reader's third leg and kept here on the fourth ([the probe](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/sql-reader/README.md)). It does not compile on its own: the grammar's generated `PlSqlLexer` and `PlSqlParser` and the ANTLR runtime are on its class path only inside the comparison's scratch folder. It records what is written, not what it is, since the grammar resolves no names.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The PL/SQL oracle's emitter: what the ANTLR project's PL/SQL grammar (grammars-v4 sql/plsql, at the commit
plsql-compare.ts pins) says about each file named on standard input, one path a line, relative to the root given
as the only argument, printed as JSON:

  parseErrors  the first errors the parser reports, when it cannot read the file; such a file says nothing else;
  creates      every top-level CREATE of a package, package body, procedure, function, view, table, trigger, type,
               type body, synonym or sequence, with its name and the line of its CREATE, and every procedure and
               function a package spec or body holds, with the package that holds it;
  references   every place a statement names an object: a table or view read or written (FROM, INSERT, UPDATE,
               DELETE, MERGE, a foreign key's REFERENCES), a routine a call statement runs, and a function called
               with arguments, each with the parts of its name as written and its line.

The grammar does not resolve names: it cannot tell a package's member from a schema's function, a collection's
element from a call, or a package's own procedure called by one part from a standalone one. The record says what
is written, not what it is. It is built and run by plsql-compare.ts, never by the product.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `PlSqlEmitter` {#symbol-plsqlemitter}
- Type: class
- Source: [source](../../../../scripts/oracle/PlSqlEmitter.java#L26)

#### `main` {#symbol-main}
- Type: method
- Source: [source](../../../../scripts/oracle/PlSqlEmitter.java#L121)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `org.antlr.v4.runtime.*`
- `org.antlr.v4.runtime.atn.PredictionMode` - `PredictionMode`
- `org.antlr.v4.runtime.misc.ParseCancellationException` - `ParseCancellationException`
- `org.antlr.v4.runtime.tree.ParseTree` - `ParseTree`
<!-- LIVE-DOC:END Dependencies -->
