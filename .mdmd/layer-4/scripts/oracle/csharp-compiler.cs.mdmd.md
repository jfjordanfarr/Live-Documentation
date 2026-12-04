# `scripts/oracle/csharp-compiler.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/oracle/csharp-compiler.cs`
- Entry: program
- Unread Lines: 1-4
- Generated At: 2026-12-04T08:26:09.359Z

## Authored
### Purpose
The C# oracle's compiler: a .NET file-based program (`dotnet run`, the Roslyn package pinned in its `#:package` line) that builds one compilation for each project of a folder, each referencing the compilations of the projects it references, binds every simple name, and prints every file-to-file edge a source symbol makes, by a type or only a member, with each file's declared type names and each project's references as it was given them and as its XML's elements name them. [`csharp-compare.ts`](./csharp-compare.ts.mdmd.md) runs it and reads what it prints.

### Notes
- Written on 2026-11-21 from the November 19 probe's `compiler-edges` program ([`dotnet-gaps`](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/dotnet-gaps/README.md)), which read each project's references by a pattern that took a commented-out reference for a real one, the fault an independent review found in the reader. It is now handed MSBuild's evaluation on standard input, and where MSBuild could not evaluate a project it reads the project's XML with System.Xml, so that a comment is no element.
- Given `--signatures` (added 2026-12-03, [section 10 of the procedures record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md#10-every-signature-link-graded-by-the-compiler)), it also prints every type a signature writes, as the C# reader lists them. That covers a base list's, a constraint's, a method's or delegate's return and a parameter's, each with the outcome and the files declaring what it binds; a type parameter is said as one.
- Since the evening of 2026-12-03, at root's ruling that an oracle that answers wrongly by default is not an oracle, two things hold for every record, not only with `--signatures` ([section 11](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md#11-the-procedure-rules-taken-out-and-the-literal-design-measured)):
  - A reference's folder is found whatever its case, as Windows finds it. DNN's `DotNetNuke.Instrumentation` names `DotNetNuke.Log4Net`, a folder spelled `DotNetNuke.Log4net`.
  - A project compiles against the projects its references reach when it is SDK-style (`<Project Sdk="…">`), and only against those it names when it is classic. That is how each style's build hands references to `csc`. Each project's style is printed.
- Its symbols are one fixed set (`DEBUG`, `TRACE`, `NET48`, `NETFRAMEWORK`), not each project's `DefineConstants`. A section under another symbol, such as log4net's `#if NET_2_0`, is not compiled, and has no answer.
- Without framework or package references, a name reached only through a framework type does not bind; the probe measured 65% of DNN's and 53% of mojoPortal's simple names bound so.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `Microsoft.CodeAnalysis`
- `Microsoft.CodeAnalysis.CSharp`
- `Microsoft.CodeAnalysis.CSharp.Syntax`
<!-- LIVE-DOC:END Dependencies -->
