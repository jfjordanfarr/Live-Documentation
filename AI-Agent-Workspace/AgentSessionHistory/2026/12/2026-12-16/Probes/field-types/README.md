# Field and generic-argument types, measured against two compilers

A read-only measurement, 2026-12-16. No tracked product file was changed to make it: the readers and the composer were patched in a throwaway copy, and the two patches are kept here.

## The question

A row of a scanned file is wired to the rows of the types its signature names. The composer keeps five kinds of place (a return type, a parameter type, `extends`, `implements`, a constraint) and silently discards two the readers also hand it: a type written as a **generic argument** (`Map<string, Widget>`) and a type written on a **member of an inline object type** (`{ store: Widget }`). The project historian found no request from the owner for that discard.

So: how many wires between rows would the discarded places add, and how many of them does a compiler agree with?

## What turned out to be three separate things

Reading the code to build the measurement showed that "field types are dropped" is one sentence for three different causes.

1. **Read, then discarded by the composer.** The two kinds above. Only the TypeScript, Java, Go, Rust and Python readers produce them. (`packages/engine/src/live-docs/compose.ts`, `composeReferences`.)
2. **Never read at all.** The TypeScript reader reads a class's or an interface's `extends`, `implements` and constraints and nothing of its members: not a property's type, not a method member's parameters or return. The C# reader reads a method's and a constructor's signature and nothing of a field, property, indexer or event. The comment above the TypeScript class collector says it reads "properties"; it does not. (`symbolExtraction.ts`, `collectTypeReferencesFromClass` and `collectTypeReferencesFromInterface`; `adapters/csharp.ts`, the member switch in `visitMember`.)
3. **Lost under a type operator.** The TypeScript reader has no case for `readonly X[]` or `keyof X`, so a parameter typed `readonly Widget[]` yields no reference to `Widget`, even though a parameter is a kept place. This was not looked for; the compiler found it.

In C# a generic argument inherits the place it stands in, so it is already kept. C# has no cause 1, only cause 2.

## How it was measured

- **The scan's side.** `reader-and-composer.patch` was applied to a copy of `packages/engine/src`. It makes the TypeScript reader read member types, makes the C# reader read a field's, property's, indexer's and event's own type, and makes the composer hand a recording function every row with what each group of places resolves to, **each resolved by the shipped rule for a signature type**. It stores nothing new: the scan written by the patched copy is byte-for-byte the scan written by the tracked code, on both folders.
- **The compiler's side, TypeScript.** `typescript-oracle.mts` builds one program for each `tsconfig.json` and asks the type checker what every type name in every exported declaration's signature (members included) is declared by. It shares no code with the reader.
- **The compiler's side, C#.** `compiler-fields.patch` extends a copy of the existing Roslyn program (`scripts/oracle/csharp-compiler.cs`) to bind a field's, property's, indexer's and event's own type and to print each declaration's file and line. `compile-fields.mts` runs it; `csharp-grade.mts` sets the two sides together.
- **The folders.** This repository's working files on 2026-12-16 (commit `d909230f3` plus the day's uncommitted work, frozen into a copy so that nobody's edits moved a line during the run; the session archive left out): 2,020 files scanned, 1,109 of them TypeScript. DNN Platform at `9bc6b06f` (2026-11-17), with the leave-out list of the 2026-12-14 real-repository run: 10,854 files scanned, 3,973 C# files in 82 projects.

A wire here means one row of one file leading to one row of another file. Wires within a file are counted in the result files and left out of the tables.

## This repository (TypeScript)

Today the graded rows hold **856** such wires, all from kept signature types.

| Place | References to another file | Compiler agrees, to the row | Stops one hop short | Wrong | New wires |
| --- | ---: | ---: | ---: | ---: | ---: |
| Kept today | 914 | 896 | 18 | 0 | — |
| Generic argument (discarded today) | 151 | 150 | 1 | 0 | 142 |
| Member of an inline object type (discarded today) | 92 | 92 | 0 | 0 | 88 |
| A class's or interface's property (never read) | 434 | 423 | 11 | 0 | 431 |
| A class's or interface's method member (never read) | 116 | 116 | 0 | 0 | 116 |

Counting a wire once however many places write it:

- what the composer discards today would add **228** wires on 173 rows (+27%);
- what the reader never reads would add **542** wires on 267 rows (+63%);
- both together, **770** wires on 438 rows (+90%).

Not one of the 1,707 references to another file went to a file the compiler disagrees with. No reference the scan left unlinked was one the compiler binds to a row.

**"One hop short" is not an error, and it is not new.** All 30 cases are the same shape: the file imports `GraphFile` from `graph.ts`, and `graph.ts` only passes that name along (`import type { GraphFile } from "@live-documentation/stored-form"; export type { GraphFile }`). The wire stops at `graph.ts`; the compiler goes on to the declaration. Eighteen of the 30 are in wires shipped today. The scan stores a passed-along name as an ordinary row, with nothing to say it is not a declaration, which is why the wire stops there.

**The compiler found 124 more that nothing reads.** Of 1,750 type names the compiler binds to another file of the scan, 856 are read today, 770 by the patch, and 124 by neither. 122 of those are written only under a type operator (cause 3 above). The other two are parameters of a method written inside an inline object type, where the reader reads properties only.

The new wires join no two files the scan does not already join. Seven of them land on a declaration one file past where the import line lands, for the same pass-along reason seen from the other side.

## DNN Platform (C#)

Today the rows that write a signature type hold **12,147** wires to rows of other files, of every kind.

| Place | References to another file | Compiler agrees, to the row | Wrong | Not graded | New wires |
| --- | ---: | ---: | ---: | ---: | ---: |
| Kept today | 11,449 | 11,359 | 0 | 90 | — |
| A field's, property's, indexer's or event's own type (never read) | 1,458 | 1,456 | 0 | 2 | 1,458 |

- The never-read types would add **1,458** wires on 1,456 rows (+12%): 1,038 properties, 381 fields, 37 events.
- They join no two files the scan does not already join: the files were already joined by what their method bodies use.
- Of 1,848 member types the scan left unlinked, the compiler binds none inside the folder (1,807 it does not bind, 37 are type parameters, 4 not graded).

"Not graded" are references on declarations the compiler's record does not list, nearly all in the vendored log4net sources, where conditional compilation leaves a member inactive for the compiler and the reader reads it anyway. Two kept references the scan links are ones this compilation cannot bind; it has the folder's sources only, no framework and no binary references, so a name it leaves unbound proves nothing either way.

**The compiler sees more than the scan can hold.** It binds 3,710 own types to another file of the folder. 1,456 sit on a member the scan has a row for, and the patch read every one. The other 2,254 sit on private members, which have no row. This is the same limit as the 140 of 403 compiler pairs that start in private methods: a scan of public rows cannot carry them at row level.

## What this does and does not show

- It shows the wires would be **right**. On these two folders the shipped rule for resolving a signature type made no wrong link in 2,251 references to another file across the new places, by two independent compilers.
- It shows the **size**: +27% from a composer change alone on a TypeScript folder, +90% with the reader change; +12% on a C# folder, where the reader change is the whole of it.
- It does **not** show whether the picture is better. Ninety percent more wires between rows on a TypeScript folder is a change to what a person sees, and whether a card with those wires reads more clearly or more crowded is a question for the eye, not for this table.
- It does **not** grade Java, Go, Rust or Python, whose readers also produce the two discarded kinds, or JavaScript (342 rows here were not graded).
- It does **not** settle what to call the new places on a card. The stored form has five words for a signature place (`Returns`, `Parameters`, `Extends`, `Implements`, `Constraints`); a field's type and a generic argument would each need a word or would have to share one.

## Smaller things found on the way

- The comment on the TypeScript class collector claims properties are read.
- A name a file only passes along is stored as a row like any other. A reader of the scan cannot tell it from a declaration, and a wire can stop there.
- A signature type and an import line can lead to two different files for the same name: the signature type follows a chain of re-exports to the declaration when it can, the import line stops at the file named.

## To run it again

```bash
# 1. A copy of the engine with the patch (anywhere under the repository, so that packages resolve; keep it out of git).
cp -r packages/engine/src <copy>/src && ln -s "$PWD/packages/engine/grammars" <copy>/grammars
patch -p3 -d <copy>/src < reader-and-composer.patch
#    A tsconfig that extends tsconfig.base.json and maps "@live-documentation/engine/*" to <copy>/src/*.

# 2. Scan with the copy; the rows go to FIELD_TYPES_OUT.
FIELD_TYPES_OUT=rows.json npx tsx --tsconfig <that tsconfig> -r ./sink-preload.cjs \
  scripts/live-documentation/generate.ts --workspace <folder> --stored-form scan.fpk --no-cache

# 3a. TypeScript.
npx tsx --tsconfig ./tsconfig.base.json typescript-oracle.mts <folder> rows.json scan.fpk result.json

# 3b. C#. Needs dotnet.
cp scripts/oracle/csharp-compiler.cs csharp-compiler-fields.cs && patch csharp-compiler-fields.cs < compiler-fields.patch
npx tsx --tsconfig ./tsconfig.base.json compile-fields.mts csharp-compiler-fields.cs <folder> compiler.json
npx tsx --tsconfig ./tsconfig.base.json csharp-grade.mts rows.json scan.fpk compiler.json result.json
```

The scan of DNN took 2 min 18 s and the compilation 2 min 48 s; the TypeScript check took 19 s. Every count above is in [this-repository.result.json](this-repository.result.json) and [dnn.result.json](dnn.result.json), with every disagreement listed.
