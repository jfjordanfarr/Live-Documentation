/**
 * SQL text as tokens, and the few steps every reader of them takes: a dotted name, a parenthesised group, the items of
 * a list. Shared by what a script creates and names (`openings.ts`) and what its tables and procedures are made of
 * (`sqlParts.ts`).
 */
import type { SqlEngine } from "./coreTypes";

/**
 * The words T-SQL reserves (Microsoft's "Reserved Keywords (Transact-SQL)"):
 * none of them is a name unless it is quoted, so one written bare where a
 * name could stand is the statement going on, as `EXECUTE AS`, `UPDATE
 * STATISTICS` or `FROM OPENQUERY(…)`. Data types are not among them. The list
 * is T-SQL's; Oracle reserves most of the same words.
 */
export const SQL_RESERVED: ReadonlySet<string> = new Set(`
  ADD ALL ALTER AND ANY AS ASC AUTHORIZATION BACKUP BEGIN BETWEEN BREAK BROWSE BULK BY CASCADE CASE CHECK CHECKPOINT
  CLOSE CLUSTERED COALESCE COLLATE COLUMN COMMIT COMPUTE CONSTRAINT CONTAINS CONTAINSTABLE CONTINUE CONVERT CREATE CROSS
  CURRENT CURRENT_DATE CURRENT_TIME CURRENT_TIMESTAMP CURRENT_USER CURSOR DATABASE DBCC DEALLOCATE DECLARE DEFAULT DELETE
  DENY DESC DISK DISTINCT DISTRIBUTED DOUBLE DROP DUMP ELSE END ERRLVL ESCAPE EXCEPT EXEC EXECUTE EXISTS EXIT EXTERNAL
  FETCH FILE FILLFACTOR FOR FOREIGN FREETEXT FREETEXTTABLE FROM FULL FUNCTION GOTO GRANT GROUP HAVING HOLDLOCK IDENTITY
  IDENTITY_INSERT IDENTITYCOL IF IN INDEX INNER INSERT INTERSECT INTO IS JOIN KEY KILL LEFT LIKE LINENO LOAD MERGE
  NATIONAL NOCHECK NONCLUSTERED NOT NULL NULLIF OF OFF OFFSETS ON OPEN OPENDATASOURCE OPENQUERY OPENROWSET OPENXML OPTION
  OR ORDER OUTER OVER PERCENT PIVOT PLAN PRECISION PRIMARY PRINT PROC PROCEDURE PUBLIC RAISERROR READ READTEXT
  RECONFIGURE REFERENCES REPLICATION RESTORE RESTRICT RETURN REVERT REVOKE RIGHT ROLLBACK ROWCOUNT ROWGUIDCOL RULE SAVE
  SCHEMA SECURITYAUDIT SELECT SEMANTICKEYPHRASETABLE SEMANTICSIMILARITYDETAILSTABLE SEMANTICSIMILARITYTABLE SESSION_USER
  SET SETUSER SHUTDOWN SOME STATISTICS SYSTEM_USER TABLE TABLESAMPLE TEXTSIZE THEN TO TOP TRAN TRANSACTION TRIGGER
  TRUNCATE TRY_CONVERT TSEQUAL UNION UNIQUE UNPIVOT UPDATE UPDATETEXT USE USER VALUES VARYING VIEW WAITFOR WHEN WHERE
  WHILE WITH WRITETEXT
`.trim().split(/\s+/u));

/** One token of SQL text. */
export interface SqlToken {
  /** A bare word, a quoted name, an `@` variable, a string, a number, one character of punctuation, or the end of a batch. */
  kind: "word" | "name" | "variable" | "string" | "number" | "symbol" | "batch";
  /** A word or a quoted name as the database reads it, unquoted; a symbol's characters. */
  value: string;
  /** The line it begins on and the line it ends on. */
  line: number;
  end: number;
}

/** The index just past a quoted run that opens at `open` and closes with `close`, a doubled `close` standing for one; the text's end when it never closes. */
function quotedEnd(text: string, open: number, close: string): number {
  for (let index = open + 1; index < text.length; index += 1) {
    if (text[index] !== close) continue;
    if (text[index + 1] === close) { index += 1; continue; }
    return index + 1;
  }
  return text.length;
}

/** What a quoted run opening at `open` holds: the text between its quotes, each doubled `close` one. */
function unquoted(text: string, open: number, close: string): string {
  const end = quotedEnd(text, open, close);
  return text.slice(open + 1, end === text.length && text[end - 1] !== close ? end : end - 1).split(close + close).join(close);
}

const ORACLE_QUOTE_CLOSE: Readonly<Record<string, string>> = { "[": "]", "{": "}", "<": ">", "(": ")" };

/**
 * PostgreSQL's dollar-quoted string (`$$...$$` or `$tag$...$tag$`). Never opens after an identifier character so
 * Oracle names such as `ora$ptt_rows` or `v$session` stay words.
 */
function postgresDollarQuote(text: string, index: number): { end: number; value: string } | undefined {
  if (text[index] !== "$") return undefined;
  if (index > 0 && continuesWord(text.charCodeAt(index - 1))) return undefined;
  const open = /^\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/u.exec(text.slice(index));
  if (!open) return undefined;
  const tag = open[0];
  const bodyStart = index + tag.length;
  const close = text.indexOf(tag, bodyStart);
  const end = close === -1 ? text.length : close + tag.length;
  return { end, value: text.slice(bodyStart, close === -1 ? text.length : close) };
}

/**
 * Oracle's alternative quoting, `q'[it's]'` (also `Q`, and `nq`/`NQ` for a
 * national string): the text runs from the character after `q'` to the same
 * character, or its closing bracket, followed by `'`, so an apostrophe inside
 * is text. Oracle's only; a T-SQL word `q` written against a string is no
 * name a script would hold.
 */
function oracleQuote(text: string, index: number): { end: number; value: string } | undefined {
  let at = index;
  if ((text[at] === "n" || text[at] === "N") && (text[at + 1] === "q" || text[at + 1] === "Q")) at += 1;
  if ((text[at] !== "q" && text[at] !== "Q") || text[at + 1] !== "'") return undefined;
  if (at > 0 && continuesWord(text.charCodeAt(index - 1))) return undefined;
  const open = text[at + 2];
  if (open === undefined || /\s/u.test(open)) return undefined;
  const close = (ORACLE_QUOTE_CLOSE[open] ?? open) + "'";
  const found = text.indexOf(close, at + 3);
  const end = found === -1 ? text.length : found + 2;
  return { end, value: text.slice(at + 3, found === -1 ? text.length : found) };
}

/**
 * A SQL*Plus `PROMPT` or `REM` line (`PRO`, `REMARK`): free text to the end of
 * its line, which SQL*Plus prints or skips and never sends to the database,
 * so an apostrophe in it opens nothing. It is one only where a statement
 * could begin: first on its line, after the end of a statement or of a batch,
 * or at the start, so that a column named `Remark` on a line of its own
 * inside a query stays a name.
 */
function sqlPlusRemark(text: string, index: number, previous: SqlToken | undefined): boolean {
  const word = /^(?:PROMPT|PRO|REMARK|REM)(?=[ \t\r\n]|$)/iu.exec(text.slice(index, index + 7));
  if (!word) return false;
  let start = index;
  while (start > 0 && (text[start - 1] === " " || text[start - 1] === "\t")) start -= 1;
  if (start > 0 && text[start - 1] !== "\n" && text[start - 1] !== "\r") return false;
  return previous === undefined || (previous.kind === "symbol" && (previous.value === ";" || previous.value === "/")) || (previous.kind === "word" && previous.value.toUpperCase() === "GO");
}

/** Whether nothing but spaces and tabs stands before `index` on its line. */
function firstOnLine(text: string, index: number): boolean {
  for (let at = index - 1; at >= 0 && text[at] !== "\n" && text[at] !== "\r"; at -= 1) if (text[at] !== " " && text[at] !== "\t") return false;
  return true;
}

/** The index just past a block comment opening at `open`. T-SQL's block comments nest, so a comment that holds another ends where the outer one closes; Oracle's do not nest. */
function blockCommentEnd(text: string, open: number): number {
  let depth = 0;
  for (let index = open; index < text.length - 1; index += 1) {
    if (text[index] === "/" && text[index + 1] === "*") { depth += 1; index += 1; }
    else if (text[index] === "*" && text[index + 1] === "/") { depth -= 1; index += 1; if (depth === 0) return index + 1; }
  }
  return text.length;
}

const SQL_WORD_START = /[\p{L}_#]/u;
const SQL_WORD_PART = /[\p{L}\p{N}_@$#]/u;

/** Whether the character code is a letter, `_` or `#`, which can begin a word: ASCII by its code, the rest by Unicode's letters. */
function startsWord(code: number): boolean {
  return (code >= 97 && code <= 122) || (code >= 65 && code <= 90) || code === 95 || code === 35 || (code > 127 && SQL_WORD_START.test(String.fromCharCode(code)));
}

/** Whether the character code can continue a word: a letter, a digit, `_`, `@`, `$` or `#`. */
function continuesWord(code: number): boolean {
  return (code >= 97 && code <= 122) || (code >= 65 && code <= 90) || (code >= 48 && code <= 57) || code === 95 || code === 64 || code === 36 || code === 35
    || (code > 127 && SQL_WORD_PART.test(String.fromCharCode(code)));
}

/** Whether the character code is white space. */
function isSpace(code: number): boolean {
  return code === 32 || (code >= 9 && code <= 13) || (code > 127 && /\s/u.test(String.fromCharCode(code)));
}

/**
 * SQL text as tokens. Comments are dropped, a string is one token whatever it
 * holds, and a name quoted in T-SQL's brackets (`]]` standing for `]`), in
 * double quotes (`""` standing for `"`), as `QUOTED_IDENTIFIER`, on by default
 * in SQL Server's tools, reads them, or in MySQL's and SQLite's backticks
 * (```` `` ```` standing for `` ` ``), which T-SQL and Oracle never write, is
 * one token whose value is the name itself: it can hold any character, an
 * apostrophe, a dot or a line break. A
 * string or comment left open runs to the end of the text. Each token carries
 * the lines it spans, counted in the text as it stands, where a line ends at
 * a line feed, a carriage return and line feed, or a carriage return alone, as
 * editors and SQL Server's own parser count them. A `GO` alone on its
 * line, T-SQL's batch separator, and a `/` alone on its line, Oracle's, end a
 * batch.
 */
export function sqlTokens(text: string): SqlToken[] {
  return sqlTokensWithMarks(text).tokens;
}

/** Tokenizes SQL text while recording lexical-only marks that uniquely belong to one engine (Oracle q-quotes/SQL*Plus remarks, PostgreSQL dollar-quoted strings). */
export function sqlTokensWithMarks(text: string): { tokens: SqlToken[]; marks: Set<SqlEngine> } {
  const tokens: SqlToken[] = [];
  const marks = new Set<SqlEngine>();
  let activeDelimiter: string | undefined;
  let index = 0;
  let line  = 1;
  const advance = (to: number) => {
    for (; index < to; index += 1) {
      const code = text.charCodeAt(index);
      if (code === 10 || (code === 13 && text.charCodeAt(index + 1) !== 10)) line += 1;
    }
  };
  const take = (kind: SqlToken["kind"], to: number, value: string) => {
    const start = line;
    advance(to);
    tokens.push({ kind, value, line: start, end: line });
  };
  while (index < text.length) {
    const code = text.charCodeAt(index);
    if (isSpace(code)) { advance(index + 1); continue; }
    const char = text[index];
    const next = text[index + 1];
    // MySQL's `#` comment runs to the line's end. A `#` that a space, a tab or the line's end follows begins no T-SQL
    // name (`#work`), and one first on its line is no PostgreSQL operator (`a # b`): only such a one is read as a comment.
    if ((char === "-" && next === "-") || (char === "#" && (next === undefined || next === " " || next === "\t" || next === "\r" || next === "\n") && firstOnLine(text, index))) {
      let end = index;
      while (end < text.length && text[end] !== "\n" && text[end] !== "\r") end += 1;
      advance(end);
      continue;
    }
    if (char === "/" && next === "*") { advance(blockCommentEnd(text, index)); continue; }
    const prevToken = tokens[tokens.length - 1];
    const prevAtLineStart = tokens.length === 1 || (prevToken !== undefined && tokens[tokens.length - 2].end < prevToken.line);
    const isDelimiterArg = prevToken?.kind === "word"
      && prevToken.value.toUpperCase() === "DELIMITER"
      && prevToken.line === line
      && prevAtLineStart;
    if (isDelimiterArg) {
      let end = index;
      while (end < text.length && !isSpace(text.charCodeAt(end))) end += 1;
      const delim = text.slice(index, end);
      if (delim.length > 0 && !startsWord(delim.charCodeAt(0)) && delim !== "," && delim !== "=" && delim !== "(" && delim !== ")" && delim !== "'" && delim !== "\"" && delim !== "`") {
        activeDelimiter = delim === ";" ? undefined : delim;
        take("symbol", end, delim);
        continue;
      }
    }
    if (activeDelimiter !== undefined && text.startsWith(activeDelimiter, index)) {
      take("batch", index + activeDelimiter.length, activeDelimiter);
      continue;
    }
    const quoting = oracleQuote(text, index);
    if (quoting) { marks.add("oracle"); take("string", quoting.end, quoting.value); continue; }
    const dollar = postgresDollarQuote(text, index);
    if (dollar) { marks.add("postgresql"); take("string", dollar.end, dollar.value); continue; }
    if (sqlPlusRemark(text, index, tokens[tokens.length - 1])) {
      marks.add("oracle");
      let end = index;
      while (end < text.length && text[end] !== "\n" && text[end] !== "\r") end += 1;
      advance(end);
      continue;
    }
    if (char === "'" || ((char === "N" || char === "n") && next === "'")) {
      const open = char === "'" ? index : index + 1;
      take("string", quotedEnd(text, open, "'"), unquoted(text, open, "'"));
      continue;
    }
    if (char === "[" || char === "\"" || char === "`") {
      const close = char === "[" ? "]" : char;
      take("name", quotedEnd(text, index, close), unquoted(text, index, close));
      continue;
    }
    // SQL*Plus puts a value in the place of `&&owner.`, and `&&owner..thing` is a thing of a schema that no file names: the thing alone is.
    if (char === "&") {
      const put = /^&&?[\w$#]+\.\./u.exec(text.slice(index, index + 80));
      if (put) { advance(index + put[0].length); continue; }
    }
    if (char === "@" || startsWord(code)) {
      let end = index + 1;
      while (end < text.length && continuesWord(text.charCodeAt(end)) && !(activeDelimiter !== undefined && text.startsWith(activeDelimiter, end))) end += 1;
      take(char === "@" ? "variable" : "word", end, text.slice(index, end));
      continue;
    }
    if (code >= 48 && code <= 57) {
      let end = index + 1;
      while (end < text.length && (continuesWord(text.charCodeAt(end)) || text[end] === ".")) end += 1;
      take("number", end, text.slice(index, end));
      continue;
    }
    take("symbol", index + (char === ":" && next === ":" ? 2 : 1), char === ":" && next === ":" ? "::" : char);
  }
  const marked = tokens.map((token, position) => {
    const alone = (position === 0 || tokens[position - 1].end < token.line);
    const after = tokens[position + 1];
    const endsLine = !after || after.line > token.end || (after.kind === "number" && (!tokens[position + 2] || tokens[position + 2].line > after.end));
    const separator = (token.kind === "word" && token.value.toUpperCase() === "GO") || (token.kind === "symbol" && token.value === "/");
    return separator && alone && endsLine ? { ...token, kind: "batch" as const } : token;
  });
  return { tokens: marked, marks };
}

/** True for a token that is a name, quoted or bare; a bare word T-SQL reserves is none. */
export function isNameToken(token: SqlToken | undefined): token is SqlToken {
  return token !== undefined && (token.kind === "name" || (token.kind === "word" && !SQL_RESERVED.has(token.value.toUpperCase())));
}

/** Whether a token is one of the words, given in upper case, written bare in any case. */
export function isWord(token: SqlToken | undefined, ...words: string[]): boolean {
  return token !== undefined && token.kind === "word" && words.includes(token.value.toUpperCase());
}

/** Whether a token is that mark of punctuation. */
export function isSymbol(token: SqlToken | undefined, symbol: string): boolean {
  return token !== undefined && token.kind === "symbol" && token.value === symbol;
}

/** A dotted name starting at `start`: up to four parts, a part left empty between two dots (`server..schema.name`). */
export function readName(tokens: SqlToken[], start: number): { parts: string[]; end: number } | undefined {
  // PostgreSQL's default schema `public` is a schema's name before a dot, though T-SQL reserves the word.
  if (!isNameToken(tokens[start]) && !(isWord(tokens[start], "PUBLIC") && isSymbol(tokens[start + 1], "."))) return undefined;
  const parts = [tokens[start].value];
  let end = start + 1;
  while (parts.length < 4 && isSymbol(tokens[end], ".")) {
    const part = tokens[end + 1];
    if (part && (part.kind === "word" || part.kind === "name")) {
      parts.push(part.value);
      end += 2;
    } else {
      parts.push("");
      end += 1;
    }
  }
  return { parts, end };
}

/** The words that open an item of a table's definition that is no column: a constraint, a key, an index or a period. */
export const SQL_TABLE_ITEMS_NOT_COLUMNS: readonly string[] = ["CONSTRAINT", "PRIMARY", "UNIQUE", "FOREIGN", "CHECK", "INDEX", "KEY", "PERIOD"];

/** The index of the comma that ends the item of a parenthesised list starting at `start`, or of the list's `close`. */
export function itemEnd(tokens: SqlToken[], start: number, close: number): number {
  let depth = 0;
  for (let at = start; at < close; at += 1) {
    if (isSymbol(tokens[at], "(")) depth += 1;
    else if (isSymbol(tokens[at], ")")) depth -= 1;
    else if (depth === 0 && isSymbol(tokens[at], ",")) return at;
  }
  return close;
}

/** The index just past the parenthesised group opening at `open`. */
export function groupEnd(tokens: SqlToken[], open: number): number {
  let depth = 0;
  for (let index = open; index < tokens.length; index += 1) {
    if (isSymbol(tokens[index], "(")) depth += 1;
    else if (isSymbol(tokens[index], ")") && (depth -= 1) === 0) return index + 1;
  }
  return tokens.length;
}
