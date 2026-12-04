/**
 * The declarations a source file's plain text says it makes, found without any parser: comments and strings written
 * over by a small lexer of each language's own, then a pattern for the words that begin a declaration. It shares
 * nothing with the tree-sitter grammars the readers parse with, so that a file whose text declares things and whose
 * reader drew nothing is found without trusting the parser at all: the oracle of the census of files the readers could
 * not read (2026-12-04, `AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/unread-files/README.md`).
 *
 * It counts what a person scanning the text would count, by a rule said in a sentence for each language, and no more:
 * C# and Java's types, a C or C++ `class`, `struct`, `union` or `enum` with a body, Go's top-level `func` and `type`,
 * Rust's items, PowerShell's `function`, `filter`, `class` and `enum`, Python's `def` and `class`, Ruby's `def`,
 * `class` and `module`. Every branch of a conditional section is read, as the readers read them. A reader may draw
 * fewer (a language whose reader draws only what is public) or more (members); the census compares files that declare
 * something with files the reader drew nothing for, which neither difference can make.
 *
 * @module
 */

/** A language the oracle reads, by the tree-sitter reader that reads it. */
export type OracleLanguage = "csharp" | "java" | "go" | "rust" | "cpp" | "powershell" | "python" | "ruby";

/** One declaration the text makes: its keyword, its name and its line, counted from 1. */
export interface TextDeclaration {
  keyword: string;
  name: string;
  line: number;
}

const EXTENSIONS: ReadonlyArray<[OracleLanguage, readonly string[]]> = [
  ["csharp", [".cs"]],
  ["java", [".java"]],
  ["go", [".go"]],
  ["rust", [".rs"]],
  ["cpp", [".c", ".h", ".cpp", ".cc", ".cxx", ".hpp", ".hh", ".hxx", ".inl"]],
  ["powershell", [".ps1", ".psm1"]],
  ["python", [".py"]],
  ["ruby", [".rb"]]
];

/** The language a file's extension names, of those the oracle reads; undefined for any other file. */
export function languageOf(filePath: string): OracleLanguage | undefined {
  const name = filePath.slice(Math.max(filePath.lastIndexOf("/"), filePath.lastIndexOf("\\")) + 1);
  const dot = name.lastIndexOf(".");
  if (dot <= 0) return undefined;
  const extension = name.slice(dot).toLowerCase();
  return EXTENSIONS.find(([, extensions]) => extensions.includes(extension))?.[0];
}

/** The declarations `text` makes, read as `language`, in order. */
export function declaredInText(language: OracleLanguage, text: string): TextDeclaration[] {
  const code = withoutCommentsAndStrings(language, text);
  const found: TextDeclaration[] = [];
  for (const match of code.matchAll(PATTERNS[language])) {
    const groups = match.groups!;
    found.push({ keyword: groups.keyword, name: groups.name, line: lineAt(code, match.index! + match[0].indexOf(groups.keyword)) });
  }
  return found;
}

/**
 * The pattern of each language's declarations, run over the text with its comments and strings written over. A name is
 * an identifier; C#'s may begin with `@`. Where a keyword is also written elsewhere (C#'s `class` constraint, Java's
 * `.class`, a C++ `enum class`), the name that must follow it tells the declaration apart.
 */
const PATTERNS: Record<OracleLanguage, RegExp> = {
  // `where T : class` has no name after it; `@class` and `x.class` are names, not keywords.
  csharp: /(?<![\w@.])(?<keyword>class|struct|interface|enum|record)\s+(?:(?:class|struct)\s+)?(?<name>@?[\p{L}_][\p{L}\p{N}_]*)/gu,
  java: /(?<![\w@.])(?<keyword>class|interface|enum|record|@interface)\s+(?<name>[\p{L}_$][\p{L}\p{N}_$]*)/gu,
  go: /^(?<keyword>func|type)\s+(?:\([^)]*\)\s*)?(?<name>[\p{L}_][\p{L}\p{N}_]*)/gmu,
  rust: /(?<![\w.])(?<keyword>fn|struct|enum|trait|union|mod|type|const|static|macro_rules!)\s+(?:mut\s+)?(?<name>[\p{L}_][\p{L}\p{N}_]*)/gu,
  // A `class`, `struct`, `union` or `enum` with a body: a forward declaration or an elaborated type names one.
  cpp: /(?<![\w.])(?<keyword>class|struct|union|enum)\s+(?:class\s+|struct\s+)?(?:\w+\s+)*?(?<name>[\p{L}_][\p{L}\p{N}_]*)\s*(?:final\s*)?(?::[^;{}()]*)?\{/gu,
  powershell: /(?<![\w$-])(?<keyword>function|filter|workflow|class|enum)\s+(?<name>[\p{L}_][\p{L}\p{N}_:.-]*)/giu,
  python: /^[ \t]*(?:async[ \t]+)?(?<keyword>def|class)[ \t]+(?<name>[\p{L}_][\p{L}\p{N}_]*)/gmu,
  ruby: /^[ \t]*(?<keyword>def|class|module)[ \t]+(?:self\.)?(?<name>[\p{L}_][\p{L}\p{N}_:]*[?!=]?)/gmu
};

function lineAt(text: string, index: number): number {
  let line = 1;
  for (let at = text.indexOf("\n"); at !== -1 && at < index; at = text.indexOf("\n", at + 1)) line += 1;
  return line;
}

/** The text with every comment, string and character literal written over in spaces, its line breaks kept. */
export function withoutCommentsAndStrings(language: OracleLanguage, text: string): string {
  const out = text.split("");
  const blank = (from: number, to: number): void => {
    for (let at = from; at < to && at < out.length; at += 1) if (out[at] !== "\n" && out[at] !== "\r") out[at] = " ";
  };
  const lexer = LEXERS[language];
  let at = 0;
  let lineStart = true;
  while (at < text.length) {
    const end = lexer(text, at, lineStart);
    if (end > at) {
      blank(at, end);
      lineStart = text[end - 1] === "\n";
      at = end;
      continue;
    }
    const character = text[at];
    // A byte-order mark, before the first line, is no character of it.
    lineStart = character === "\n" ? true : lineStart && (character === " " || character === "\t" || character === "﻿");
    at += 1;
  }
  return out.join("");
}

/** Where a comment, string or literal that begins at `at` ends, or `at` when none begins there. */
type Lexer = (text: string, at: number, lineStart: boolean) => number;

const endOfLine = (text: string, at: number): number => {
  const end = text.indexOf("\n", at);
  return end === -1 ? text.length : end;
};

const through = (text: string, at: number, closing: string): number => {
  const end = text.indexOf(closing, at);
  return end === -1 ? text.length : end + closing.length;
};

/** A string closed by `quote`, a backslash escaping the next character; it ends at its line's end where unclosed. */
const quoted = (text: string, at: number, quote: string, escape = "\\", multiline = false): number => {
  for (let index = at + 1; index < text.length; index += 1) {
    const character = text[index];
    if (character === escape) index += 1;
    else if (character === quote) return index + 1;
    else if (character === "\n" && !multiline) return index;
  }
  return text.length;
};

/** C-like comments, `//` and `/* … *\/`, and `"…"` strings; with C#'s, Java's, Go's, Rust's and C++'s own forms beside. */
const cLike = (text: string, at: number, extra?: (text: string, at: number) => number): number => {
  const two = text.slice(at, at + 2);
  if (two === "//") return endOfLine(text, at);
  if (two === "/*") return through(text, at + 2, "*/");
  if (extra) {
    const end = extra(text, at);
    if (end > at) return end;
  }
  if (text[at] === '"') return quoted(text, at, '"');
  return at;
};

/** A character literal: `'x'`, `'\n'`, `'A'`; a lone apostrophe (a Rust lifetime) is no literal. */
const characterLiteral = (text: string, at: number): number => {
  if (text[at] !== "'") return at;
  const match = /^'(?:\\(?:u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{1,4}|U[0-9a-fA-F]{8}|.)|[^'\\\n])'/u.exec(text.slice(at, at + 16));
  return match ? at + match[0].length : at;
};

/**
 * A directive line of C#'s preprocessor (`#region`, `#if`, `#pragma`): its text is no code. The section of `#if false`
 * is no code either, up to its `#else`, `#elif` or `#endif` ("skipped source code is not subject to lexical
 * analysis"); any other condition names a symbol some build may define, and both its branches are read.
 */
const directive = (text: string, at: number, lineStart: boolean): number => {
  if (!lineStart || text[at] !== "#") return at;
  if (!/^#[ \t]*if[ \t]+false[ \t]*(?:\/\/[^\n]*)?\r?$/u.test(text.slice(at, endOfLine(text, at)))) return endOfLine(text, at);
  let depth = 0;
  for (let line = endOfLine(text, at) + 1; line < text.length; line = endOfLine(text, line) + 1) {
    const directiveName = /^[ \t]*#[ \t]*(if|elif|else|endif)\b/u.exec(text.slice(line, endOfLine(text, line)))?.[1];
    if (directiveName === "if") depth += 1;
    else if (directiveName === "endif" && depth > 0) depth -= 1;
    else if (directiveName !== undefined && depth === 0) return line;
  }
  return text.length;
};

const LEXERS: Record<OracleLanguage, Lexer> = {
  csharp: (text, at, lineStart) => {
    const end = directive(text, at, lineStart);
    if (end > at) return end;
    return cLike(text, at, (text, at) => {
      // A raw string: three quotes or more, closed by as many.
      const raw = /^\$*("{3,})/u.exec(text.slice(at, at + 12));
      if (raw) return through(text, at + raw[0].length, raw[1]);
      // A verbatim string, `@"…"`, `$@"…"` or `@$"…"`: a doubled quote is a quote, and it spans lines.
      const verbatim = /^(?:@\$?|\$@)"/u.exec(text.slice(at, at + 3));
      if (verbatim) {
        for (let index = at + verbatim[0].length; index < text.length; index += 1) {
          if (text[index] === '"') {
            if (text[index + 1] === '"') index += 1;
            else return index + 1;
          }
        }
        return text.length;
      }
      if (text[at] === "$" && text[at + 1] === '"') return quoted(text, at + 1, '"');
      return characterLiteral(text, at);
    });
  },
  java: (text, at) => cLike(text, at, (text, at) => (text.startsWith('"""', at) ? through(text, at + 3, '"""') : characterLiteral(text, at))),
  go: (text, at) => cLike(text, at, (text, at) => (text[at] === "`" ? through(text, at + 1, "`") : characterLiteral(text, at))),
  rust: (text, at) => cLike(text, at, (text, at) => {
    const raw = /^b?r(#*)"/u.exec(text.slice(at, at + 260));
    if (raw && !/[\w]/u.test(text[at - 1] ?? "")) return through(text, at + raw[0].length, `"${raw[1]}`);
    return characterLiteral(text, at);
  }),
  cpp: (text, at, lineStart) => {
    // A preprocessor line is code to the oracle (a macro may declare), but `#include <…>` and `#error` text are not.
    if (lineStart && text[at] === "#" && /^#\s*(?:include|error|warning|pragma)\b/u.test(text.slice(at, at + 20))) return endOfLine(text, at);
    return cLike(text, at, (text, at) => {
      const raw = /^R"([^()\\\s]{0,16})\(/u.exec(text.slice(at, at + 20));
      if (raw && !/[\w]/u.test(text[at - 1] ?? "")) return through(text, at + raw[0].length, `)${raw[1]}"`);
      return characterLiteral(text, at);
    });
  },
  powershell: (text, at) => {
    if (text.startsWith("<#", at)) return through(text, at + 2, "#>");
    if (text[at] === "#" && !/[\w$]/u.test(text[at - 1] ?? "")) return endOfLine(text, at);
    // A here-string: `@'` or `@"` at a line's end, closed by `'@` or `"@` at the start of a line.
    const here = /^@(['"])[ \t]*\r?\n/u.exec(text.slice(at, at + 8));
    if (here) {
      const close = new RegExp(`\\n[ \\t]*${here[1]}@`, "u").exec(text.slice(at));
      return close ? at + close.index + close[0].length : text.length;
    }
    if (text[at] === "'") {
      for (let index = at + 1; index < text.length; index += 1) {
        if (text[index] === "'") {
          if (text[index + 1] === "'") index += 1;
          else return index + 1;
        }
      }
      return text.length;
    }
    if (text[at] === '"') return quoted(text, at, '"', "`", true);
    return at;
  },
  python: (text, at) => {
    if (text[at] === "#") return endOfLine(text, at);
    const prefix = /^(?:[rRbBuUfF]{0,2})("""|'''|"|')/u.exec(text.slice(at, at + 5));
    if (!prefix || /[\w]/u.test(text[at - 1] ?? "")) return at;
    const start = at + prefix[0].length;
    const quote = prefix[1];
    const raw = /r/iu.test(prefix[0].slice(0, -quote.length));
    if (quote.length === 3) {
      for (let index = start; index < text.length; index += 1) {
        if (text[index] === "\\" && !raw) index += 1;
        else if (text.startsWith(quote, index)) return index + 3;
      }
      return text.length;
    }
    return quoted(text, start - 1, quote, raw ? "\u0000" : "\\");
  },
  ruby: (text, at, lineStart) => {
    if (lineStart && text.startsWith("=begin", at)) {
      const end = /\n=end\b[^\n]*/u.exec(text.slice(at));
      return end ? at + end.index + end[0].length : text.length;
    }
    if (text[at] === "#" && text[at + 1] !== "{") return endOfLine(text, at);
    if (text[at] === '"' || text[at] === "'") return quoted(text, at, text[at], "\\", true);
    return at;
  }
};
