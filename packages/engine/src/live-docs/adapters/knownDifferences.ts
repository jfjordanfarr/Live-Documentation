/**
 * The readers' ledger of known differences (`KNOWN_CAUSES`, below): cases in which a reader reads a text otherwise
 * than its language does, each kept as a test that states the language's answer, and listed in the ledger under its
 * cause until a reader is changed to read it so. A test runs such a case through {@link heldToLedger}: a case the
 * ledger lists must still be wrong, so that a mend takes it out of the ledger in the same change, and a case it does
 * not list must be right. The form is the oracles' comparison's (`compiler-differences.json`): one cause an entry, what
 * the reader reads, what is true and by what source, and how many places the corpora hold. Made on 2026-11-21, when an
 * independent review of the comment guard brought 64 cases, of which those that need a reader to know a script's
 * dialect or a markup's own code were ledgered rather than mended.
 *
 * @module
 */
/** One cause of known differences, as the ledger states it. */
export interface KnownCause {
  cause: string;
  truth: string;
  corpora: string;
  /** Each case as `<test file> > <the test's full name>`. */
  cases: string[];
}

/**
 * The ledger's causes. Every case of the readers' tests in which a reader reads a text otherwise than its language does
 * and that is not yet mended, listed under its cause: what the reader reads, what is true and by what source, and how
 * many places the corpora hold (a plain search over the corpora of 2026-11-21, dnn, mojoportal, dbatools, tsqlt, algo,
 * azurestack, eshoponweb, nopcommerce and orchardcore, unless the cause says the independent reviewer of that day
 * counted it). A test runs each case through heldToLedger (knownDifferences.ts): a listed case that passes fails, so a
 * mend takes it out of the ledger in the same change, and a failing case this ledger does not list fails. Each case is
 * `<test file> > <the test's full name>`. Every cause here waits on one of two designs, measured before it is built: a
 * dialect for each SQL script, or a markup reader that reads the code a page holds by that code's own parse
 * (2026-11-21, the second review that broke the comment guard by new means). The C# causes of 2026-12-04 are the
 * grammar's own, each a file the compiler parses whole and the grammar does not, and each line of it the doc names as
 * not read (`unreadLines.test.ts`); they wait on the engine's build of the grammar (`packages/engine/grammars`).
 */
export const KNOWN_CAUSES: readonly KnownCause[] = [
  {
    cause: "SQL, PostgreSQL's schema public: the reader takes PUBLIC for T-SQL's reserved word, so `CREATE TABLE public.t` declares nothing and `FROM public.t` names nothing.",
    truth: "PostgreSQL reserves no `public`; its default schema is named so (PostgreSQL's \"The Public Schema\"), and pg_dump writes it before every name.",
    corpora: "The reviewer counted mojoPortal's 13 PostgreSQL install scripts: 0 declarations, 517 when the schema is written quoted; a plain search finds `public.` before a name 100 times in 3 files.",
    cases: [
      "openings.test.ts > database objects in PostgreSQL's and MySQL's spellings > reads a name in PostgreSQL's schema `public`"
    ]
  },
  {
    cause: "SQL, PostgreSQL's dollar-quoted strings: the reader lexes `$$ … $$` as SQL, so an apostrophe in it opens a string that runs on, and a function's body, a dollar-quoted string, is read as statements.",
    truth: "PostgreSQL's \"Dollar-Quoted String Constants\": \"no characters inside a dollar-quoted string are ever escaped\"; the body is one string.",
    corpora: "A plain search finds a dollar quote 160 times in 8 .sql files (mojoPortal's PostgreSQL scripts).",
    cases: [
      "openings.test.ts > database objects in PostgreSQL's and MySQL's spellings > reads past a dollar-quoted string that holds an apostrophe"
    ]
  },
  {
    cause: "SQL, a module's body read by T-SQL's rule: a PostgreSQL function and a MySQL procedure are taken to run to the end of their batch, which a script of either never marks, so every table after them is taken for one their body makes.",
    truth: "PostgreSQL's CREATE FUNCTION ends at its statement's end, the body being a string; MySQL's CREATE PROCEDURE ends with its one body statement, `BEGIN … END`, which the client's DELIMITER lets hold `;`.",
    corpora: "A plain search finds no `DELIMITER` in the corpora's .sql files; the PostgreSQL functions are among the 160 dollar quotes above.",
    cases: [
      "openings.test.ts > database objects in PostgreSQL's and MySQL's spellings > ends a PostgreSQL function at the end of its statement, not of the script",
      "openings.test.ts > database objects in PostgreSQL's and MySQL's spellings > reads MySQL's `CREATE DEFINER=… PROCEDURE`, and ends a procedure at its body's `END`"
    ]
  },
  {
    cause: "SQL, PostgreSQL's and Oracle's materialized view: `MATERIALIZED` is no word the reader passes over, so the view is not declared.",
    truth: "PostgreSQL's \"CREATE MATERIALIZED VIEW\" makes a lasting view whose rows are kept.",
    corpora: "A plain search finds none in the corpora.",
    cases: [
      "openings.test.ts > database objects in PostgreSQL's and MySQL's spellings > reads a materialized view as a view"
    ]
  },
  {
    cause: "SQL, MySQL's comments: `#` to the line's end, which the reader reads as the start of T-SQL's temporary name, and `/*! … */`, which MySQL runs and the reader drops.",
    truth: "MySQL's \"Comments\": \"From a # character to the end of the line\"; \"/*! MySQL-specific code */ … MySQL Server parses and executes the code within the comment\".",
    corpora: "A plain search finds a `#` comment line once in 1 .sql file and no `/*!`.",
    cases: [
      "openings.test.ts > database objects in PostgreSQL's and MySQL's spellings > reads nothing after MySQL's `#` comment",
      "openings.test.ts > database objects in PostgreSQL's and MySQL's spellings > reads what MySQL's executable comment holds, as mysqldump writes a view"
    ]
  },
  {
    cause: "SQL, MySQL's backslash-escaped quote: the reader ends a string at `\\'`, as T-SQL does in `'C:\\Backup\\'`, so the string runs on.",
    truth: "MySQL's \"String Literals\": `\\'` is a single quote unless NO_BACKSLASH_ESCAPES.",
    corpora: "A plain search finds `\\'` twice in 1 .sql file.",
    cases: [
      "openings.test.ts > database objects in PostgreSQL's and MySQL's spellings > reads past MySQL's backslash-escaped quote"
    ]
  },
  {
    cause: "SQL, SQLite's own rules: its block comments do not nest, `temp.x` is its temporary schema, and `key`, `file` and `user` are names it makes tables of, where T-SQL nests comments, `temp` is a schema like any and those words are reserved.",
    truth: "SQLite itself, run on each script in the test (`runSqlite`); SQLite's \"Comments\": \"Comments do not nest\".",
    corpora: "A plain search finds no `CREATE TABLE temp.` in the corpora; the other two not counted.",
    cases: [
      "sqlite-oracle.test.ts > the SQL reader against SQLite, on scripts SQLite runs here > declares what SQLite makes of nested.sql",
      "sqlite-oracle.test.ts > the SQL reader against SQLite, on scripts SQLite runs here > declares what SQLite makes of temp-schema.sql",
      "sqlite-oracle.test.ts > the SQL reader against SQLite, on scripts SQLite runs here > declares what SQLite makes of reserved.sql"
    ]
  },
  {
    cause: "Markup, a `<noscript>`'s text: the reader reads it as markup, so a `<!--` in it opens a comment that hides what follows.",
    truth: "WHATWG HTML, \"noscript\": with scripting enabled the parser reads its content as raw text, in which `<!--` opens nothing; without scripting it is markup, so the rule depends on the browser.",
    corpora: "A plain search finds no `<!--` inside a `<noscript>` in the corpora's markup.",
    cases: [
      "commentGuard.test.ts > no reader reads what a comment holds > JavaScript, the DOM heuristic: an element id in the markup it searches > reads on past `<!--` and `-->` inside a `<noscript>`'s text around it",
      "commentGuard.test.ts > no reader reads what a comment holds > HTML: a `<script src>` > reads on past `<!--` and `-->` inside a `<noscript>`'s text around it",
      "commentGuard.test.ts > no reader reads what a comment holds > HTML: a stylesheet `<link href>` > reads on past `<!--` and `-->` inside a `<noscript>`'s text around it",
      "commentGuard.test.ts > no reader reads what a comment holds > HTML: an element id > reads on past `<!--` and `-->` inside a `<noscript>`'s text around it",
      "commentGuard.test.ts > no reader reads what a comment holds > ASP.NET Web Forms: a `<script src>` > reads on past `<!--` and `-->` inside a `<noscript>`'s text around it",
      "commentGuard.test.ts > no reader reads what a comment holds > ASP.NET Web Forms: an element id > reads on past `<!--` and `-->` inside a `<noscript>`'s text around it",
      "commentGuard.test.ts > no reader reads what a comment holds > ASP.NET Razor: a `<script src>` > reads on past `<!--` and `-->` inside a `<noscript>`'s text around it",
      "commentGuard.test.ts > no reader reads what a comment holds > ASP.NET Razor: an element id > reads on past `<!--` and `-->` inside a `<noscript>`'s text around it"
    ]
  },
  {
    cause: "Markup, the server's own code in a page: the ASP.NET reader reads a Razor code block (`@{ … }`) and a Web Forms code block (`<% … %>`) as markup, so a C# comment there is read, a `<!--` in a C# string opens a comment, and Razor's escaped `@@*` opens a Razor comment.",
    truth: "The page parser hands those blocks to C#, where `//` and `/* */` are comments and `\"<!--\"` a string (C#'s lexical grammar); Razor's \"To escape an @ symbol in Razor markup, use a second @ symbol\".",
    corpora: "A plain search finds at most 444 Razor code blocks holding `//` or `/*` in 440 files (the search counts a `//` in a URL too), `@@` 33 times in 8 files, and no `<!--` or `-->` in a code block's string.",
    cases: [
      "commentGuard.test.ts > no reader reads what a comment holds > ASP.NET Web Forms: a `<script src>` > reads on past `<!--` and `-->` inside C# strings of code blocks around it",
      "commentGuard.test.ts > no reader reads what a comment holds > ASP.NET Web Forms: an element id > reads on past `<!--` and `-->` inside C# strings of code blocks around it",
      "commentGuard.test.ts > no reader reads what a comment holds > ASP.NET Razor: a `<script src>` > reads nothing inside a C# line comment inside a Razor code block, `@{ // … }`, and the construct beside it",
      "commentGuard.test.ts > no reader reads what a comment holds > ASP.NET Razor: a `<script src>` > reads nothing inside a C# block comment inside a Razor code block, `@{ /* … */ }`, and the construct beside it",
      "commentGuard.test.ts > no reader reads what a comment holds > ASP.NET Razor: a `<script src>` > reads on past `<!--` and `-->` inside C# strings of Razor code blocks around it",
      "commentGuard.test.ts > no reader reads what a comment holds > ASP.NET Razor: a `<script src>` > reads on past `@@*` and `*@@`, escaped `@`s, around it",
      "commentGuard.test.ts > no reader reads what a comment holds > ASP.NET Razor: an element id > reads nothing inside a C# line comment inside a Razor code block, `@{ // … }`, and the construct beside it",
      "commentGuard.test.ts > no reader reads what a comment holds > ASP.NET Razor: an element id > reads nothing inside a C# block comment inside a Razor code block, `@{ /* … */ }`, and the construct beside it",
      "commentGuard.test.ts > no reader reads what a comment holds > ASP.NET Razor: an element id > reads on past `<!--` and `-->` inside C# strings of Razor code blocks around it",
      "commentGuard.test.ts > no reader reads what a comment holds > ASP.NET Razor: an element id > reads on past `@@*` and `*@@`, escaped `@`s, around it"
    ]
  },
  {
    cause: "PowerShell, an expandable here-string holding `<#` or `#>`: the engine's grammar reads them as a block comment's ends, so what lies between two such here-strings is read as a comment.",
    truth: "PowerShell's own parser (pwsh 7.7.0, `[Parser]::ParseInput`) reads the here-strings' text as literal and finds the dot-source between them, with no parse error; a literal here-string (`@' … '@`) the grammar reads right. The grammar's fault, to be patched in `packages/engine/grammars/powershell` with corpus tests.",
    corpora: "A plain search finds `<#` or `#>` inside an expandable here-string 3 times in 2 files.",
    cases: [
      "commentGuard.test.ts > no reader reads what a comment holds > PowerShell: a dot-source > reads on past `<#` and `#>` inside expandable here-strings around it",
      "commentGuard.test.ts > no reader reads what a comment holds > PowerShell: a function defined > reads on past `<#` and `#>` inside expandable here-strings around it"
    ]
  },
  {
    cause: "C#, a contextual keyword written as a name: the grammar of `@vscode/tree-sitter-wasm` 0.3.0 (tree-sitter-c-sharp 0.23.1) reads `async`, `await` and `required` only as keywords, so a parameter named `async` passed on (`Invoke(\"Backup\", new object[] { async, … })`) or a control named `required` is an error; in a generated proxy of many such calls the root of the tree is an error and the file reads as declaring nothing.",
    truth: "C#'s contextual keywords are names wherever the keyword reading does not apply (\"Keywords\", the C# specification); Roslyn parses every such file with no error.",
    corpora: "The census of 2026-12-04 (`Probes/unread-files`): 99 files, 25 of them read as no C# at all, 18,353 lines: WebsitePanel's trunk 8 (`BackupProxy.cs` and `ImportProxy.cs` whole), its whole export 88, BugNET 3 (LumiSoft's `SmartStream.cs` whole).",
    cases: [
      "unreadLines.test.ts > C# the compiler reads whole, read whole > in a parameter named async, passed on in an array",
      "unreadLines.test.ts > C# the compiler reads whole, read whole > in a parameter named async, passed on as an argument",
      "unreadLines.test.ts > C# the compiler reads whole, read whole > in a control named required"
    ]
  },
  {
    cause: "C# of versions after the grammar: the grammar of `@vscode/tree-sitter-wasm` 0.3.0 (tree-sitter-c-sharp 0.23.1) reads no collection expression (`Links = [];`, C# 12) and no null-conditional assignment (`item?.Selected = true;`, C# 14), and its scanner loses its way in an interpolated verbatim string with a doubled quote (`$@\"\"\"version\"\": \"\"{v}\"\"\"`), where the root of the tree is an error.",
    truth: "Roslyn parses every such file with no error; upstream's tree-sitter-c-sharp 0.24.0 reads each of them.",
    corpora: "The census of 2026-12-04: 139 files, 3 of them read as no C# at all, 1,852 lines, in Dnn.Platform (88) and mojoPortal (51): collection expressions 124 files, null-conditional assignments 6, root errors 3, others 6.",
    cases: [
      "unreadLines.test.ts > C# the compiler reads whole, read whole > in an interpolated verbatim string with a doubled quote",
      "unreadLines.test.ts > C# the compiler reads whole, read whole > in a collection expression",
      "unreadLines.test.ts > C# the compiler reads whole, read whole > in a null-conditional assignment"
    ]
  },
  {
    cause: "C#, the end of a declaration or a directive: the grammar takes the semicolon C# allows after a type's closing brace only right after it, not after a space (`} ;`), and ends every directive at a line break, so `#pragma warning restore 1591` on a file's last line with none after it, as Visual Studio writes a web reference or a designer file, is an error.",
    truth: "Roslyn parses every such file with no error.",
    corpora: "The census of 2026-12-04: 56 files, one line each: a directive on the last line 53 (WebsitePanel's trunk 3 and its whole export 45, BugNET 2, Subtext 2, Appleseed 1), `} ;` 3 (Subtext).",
    cases: [
      "unreadLines.test.ts > C# the compiler reads whole, read whole > in a semicolon after a type's closing brace and a space",
      "unreadLines.test.ts > C# the compiler reads whole, read whole > in a directive on the last line, with no line break after it"
    ]
  },
  {
    cause: "C#, a conditional section inside a declaration or an expression: the grammar reads `#if` … `#endif` only between whole declarations, members and statements, so a section between a class's name and its base list, around attributes, inside an argument list or splitting a `try` from its `catch` is an error, and so are the lines its recovery passes over.",
    truth: "C#'s preprocessing directives may stand between any two tokens (\"Preprocessing directives\", the C# specification); Roslyn parses every such file with no error.",
    corpora: "The census of 2026-12-04: 30 files, 1,948 lines: 29 of the log4net Dnn.Platform holds (`LoggingEvent.cs` 1,249 of its 1,520 lines, `OptionConverter.cs` 609 of 639) and mojoPortal's `ModuleWrapper.ascx.cs`. Not mended: every line is said unread.",
    cases: [
      "unreadLines.test.ts > C# the compiler reads whole, read whole > in a conditional section inside a declaration"
    ]
  }
];

const LISTED = new Set(KNOWN_CAUSES.flatMap((cause) => cause.cases));

/** The cases a test file has run through the ledger, so that it can say none it lists went unrun. */
const RUN = new Set<string>();

/**
 * Runs a case's check, held to the ledger: a listed case's check must fail, and one that passes throws, saying that
 * the case is no longer wrong and is to be taken out of the ledger; an unlisted case's failure is thrown as it is.
 */
export async function heldToLedger(name: string, check: () => unknown): Promise<void> {
  RUN.add(name);
  let failure: unknown;
  let failed = false;
  try {
    await check();
  } catch (error) {
    failure = error;
    failed = true;
  }
  if (LISTED.has(name) && !failed) throw new Error(`${name} is no longer wrong: take it out of KNOWN_CAUSES in knownDifferences.ts`);
  if (!LISTED.has(name) && failed) throw failure;
}

/** The cases the ledger lists for a test file that the file has not run through {@link heldToLedger}. */
export function listedButNotRun(file: string): string[] {
  return Array.from(LISTED).filter((name) => name.startsWith(`${file} > `) && !RUN.has(name)).sort();
}
