# What reading other people's projects showed, December 31

The owner asked for "a hell of a lot more examples", "especially from languages other than the JS/TS ecosystem", and
expected that "scanning new projects has always been a cause for us to find new interesting things about our software".
Some thirty projects were cloned and scanned. This is what they showed and what was mended the same day.

## Files that led nowhere

A file standing alone in a map says "nothing uses this". It was wrong here:

| Project | Before | Why | After |
| --- | --- | --- | --- |
| Rails, Ruby | 2,988 of 3,552 files alone, 553 ties | only `require` was followed; Ruby finds a class by its name (`Active::Record`) | 46 alone, 17,006 ties |
| Bitcoin, C++ | 747 of 777 `.cpp` files led to by nothing | a call stopped at the header that declares a function | led on to the file that has it |
| utPLSQL, Oracle | 77 ties; most kinds of file (`.pks`, `.pkb`, `.tps`…) unread | no reader for PL/SQL | 2,183 ties |
| Brain Simulator III, C# | all 23 windows (`.xaml`) alone | no reader for XAML | none alone |
| Online Boutique, five languages | no tie between any two of its programs | nobody read gRPC: the `.proto` file and either end of a call | every program that calls another leads to it |

The first two projects served as measurements only. They are not among the examples.

## C and C++, held against the linker

A C file is joined to another by the linker, so the linker can say what the reader should have found. `linker-says.mjs`
compiles each source on its own (`gcc -c`), asks `nm` which names it has and which it lacks, and writes who uses whom.
`against-the-linker.mts` lays a scan beside it. Nothing here runs what it compiled.

| Project | Found of what the linker has | Right of what was drawn |
| --- | --- | --- |
| DOOM | 99.8% | 98.6% |
| Valkey | 86.3% | 92.2% |
| Quake III | 82.9% | 89.9% |
| LevelDB | 75.0% | 96.3% |

Before that day the first column was 0 for all four. What is still missing or too much, as looked at by hand: names that several
files define (Quake III builds four programs from one folder, and the linker's table has all of them), functions behind
a pointer or a macro that builds a name, methods whose class the reader could not tell in C++.

## Lines no reader could read

| Kept from being read | Where it was met | Now |
| --- | --- | --- |
| 5,616 lines of curl's `openssl.c`, whole | `#ifdef` that opens a brace in one branch and closes it in another | one branch is read, the other is said to be left |
| Quake III's `common.c`, whole | words a compiler of 1999 knew (`QDECL`, `__declspec`) | read |
| CRLF files with a macro over several lines | clones made on Windows | read alike; `tests/integration/live-docs/line-ends.test.ts` holds every sample program to it |

On twelve C and C++ projects at most about 1.1% of the lines are left unread, and no file is lost whole.
