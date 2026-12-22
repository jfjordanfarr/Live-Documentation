/**
 * What a database object is made of, as the script that creates it says: a table's columns, what a procedure takes and
 * gives, the names a view shows, the words an enumerated type allows. A column that points at another table names it, so
 * that a reader can go on from an invoice to its customer.
 *
 * Read from the statement that creates the object. A column another statement adds later (`ALTER TABLE … ADD`) is not
 * counted, and a default is a value, never read.
 */
import type { SymbolPart } from "./coreTypes";
import { groupEnd, isNameToken, isSymbol, isWord, itemEnd, readName, SQL_TABLE_ITEMS_NOT_COLUMNS, type SqlToken } from "./sqlTokens";
import { paragraph } from "./symbolParts";

/** Another object a part names, by its written name: the type it is declared with, or the table it points at. */
export interface SqlPartName {
  parts: string[];
  /** A type's name, which the database keeps apart from its other objects' names. */
  type:  boolean;
}

/** A {@link SymbolPart} whose names are still to be bound to the scripts that create them. */
export interface SqlPart extends Omit<SymbolPart, "parts" | "references" | "symbol"> {
  names?: SqlPartName[];
  parts?: SqlPart[];
}

/** What a written type says: its words, whether it holds many, the words it allows, and where it ends. */
interface ReadType extends Pick<SqlPart, "type" | "many" | "parts" | "names"> {
  end: number;
}

/** The words that go on a type's name, by the word before them: `DOUBLE PRECISION`, `character varying`, `NATIONAL CHAR`. */
const TYPE_GOES_ON: Readonly<Record<string, readonly string[]>> = {
  DOUBLE: ["PRECISION"], NATIONAL: ["CHAR", "CHARACTER", "VARCHAR", "TEXT"], CHARACTER: ["VARYING", "LARGE"], CHAR: ["VARYING", "LARGE"],
  NCHAR: ["VARYING", "LARGE"], VARCHAR: ["VARYING"], BIT: ["VARYING"], BINARY: ["VARYING", "LARGE"], LONG: ["RAW", "VARCHAR"], LARGE: ["OBJECT"]
};
const WORDS_AFTER_A_TYPE: readonly string[] = ["UNSIGNED", "SIGNED", "ZEROFILL"];
/** Where the header of a procedure or a function ends and its body or its options begin. */
const HEADER_ENDS: readonly string[] = ["AS", "IS", "BEGIN", "LANGUAGE", "WITH", "FOR", "RETURN", "SELECT"];

/** What the object created with this kind of statement and named just before `at` is made of. */
export function sqlParts(kind: string, tokens: SqlToken[], at: number): SqlPart[] {
  switch (kind) {
    case "TABLE":
      return isSymbol(tokens[at], "(") ? columns(tokens, at) : isWord(tokens[at], "AS") ? selected(tokens, at + 1) : [];
    case "VIEW":
      return shown(tokens, at);
    case "TYPE":
      return typeParts(tokens, at);
    case "PROCEDURE":
    case "PROC":
    case "FUNCTION":
      return moduleParts(tokens, at);
    default:
      return [];
  }
}

// ============================================================================
// Tables
// ============================================================================

/** A table's columns, in the parentheses opening at `open`: each with its type, whether it may be left empty, and the table it points at. */
function columns(tokens: SqlToken[], open: number): SqlPart[] {
  const parts: SqlPart[] = [];
  const close = groupEnd(tokens, open) - 1;
  const named = (name: string): SqlPart | undefined => parts.find((part) => part.name.toLowerCase() === name.toLowerCase());
  for (const { at, end } of items(tokens, open + 1, close)) {
    if (isWord(tokens[at], ...SQL_TABLE_ITEMS_NOT_COLUMNS)) {
      // `PRIMARY KEY (a)` and `FOREIGN KEY (a) REFERENCES t (b)`, with or without a constraint's name before them.
      const key = find(tokens, at, end, (token) => isWord(token, "KEY"));
      if (key < 0 || !isWord(tokens[key - 1], "PRIMARY", "FOREIGN")) continue;
      const list = find(tokens, key, end, (token) => isSymbol(token, "("));
      const points = isWord(tokens[key - 1], "FOREIGN") ? pointsAt(tokens, key, end) : undefined;
      for (let name = list + 1; list >= 0 && name < groupEnd(tokens, list) - 1; name += 1) {
        const column = tokens[name].kind === "name" || tokens[name].kind === "word" ? named(tokens[name].value) : undefined;
        if (!column) continue;
        if (points) column.names = [...(column.names ?? []), points];
        else delete column.optional;
      }
      continue;
    }
    if (tokens[at]?.kind !== "word" && tokens[at]?.kind !== "name") continue;
    // A computed column, `Total AS (Price * Quantity)`, says no type.
    const type = isWord(tokens[at + 1], "AS") ? undefined : readType(tokens, at + 1, end);
    const after = type?.end ?? at + 1;
    const points = pointsAt(tokens, after, end);
    const comment = find(tokens, after, end, (token) => isWord(token, "COMMENT"));
    parts.push({
      name: tokens[at].value,
      ...said(type),
      ...(mayBeEmpty(tokens, after, end) ? { optional: true } : {}),
      ...(points ? { names: [...(type?.names ?? []), points] } : {}),
      ...(comment >= 0 && tokens[comment + 1]?.kind === "string" ? paragraph(tokens[comment + 1].value) : {})
    });
  }
  return parts;
}

/** A column holds `NULL` unless it says it does not: by `NOT NULL`, as a key, or as a number the database counts up. */
function mayBeEmpty(tokens: SqlToken[], start: number, end: number): boolean {
  return find(tokens, start, end, (token, at) => (isWord(token, "NOT") && isWord(tokens[at + 1], "NULL")) || (isWord(token, "PRIMARY") && isWord(tokens[at + 1], "KEY"))
    || isWord(token, "IDENTITY", "AUTO_INCREMENT", "ROWGUIDCOL")) < 0;
}

function pointsAt(tokens: SqlToken[], start: number, end: number): SqlPartName | undefined {
  const at = find(tokens, start, end, (token) => isWord(token, "REFERENCES"));
  const table = at < 0 ? undefined : readName(tokens, at + 1);
  return table && { parts: table.parts, type: false };
}

// ============================================================================
// Procedures, functions and types
// ============================================================================

/** What a procedure or a function takes, in order, and what it gives: the parameters it hands back and what it returns. */
function moduleParts(tokens: SqlToken[], start: number): SqlPart[] {
  const parts: SqlPart[] = [];
  const grouped = isSymbol(tokens[start], "(");
  const close = grouped ? groupEnd(tokens, start) - 1 : headerEnd(tokens, start);
  for (const { at, end } of items(tokens, grouped ? start + 1 : start, close)) {
    const parameter = readParameter(tokens, at, end);
    if (parameter) parts.push(parameter);
  }
  const after = grouped ? close + 1 : close;
  const gives = isWord(tokens[after], "RETURNS", "RETURN") ? readGiven(tokens, after + 1) : undefined;
  return gives ? [...parts, gives] : parts;
}

/** Where a module's parameters end when no parentheses hold them: at `RETURNS`, or where its options or its body begin. */
function headerEnd(tokens: SqlToken[], start: number): number {
  let depth = 0;
  for (let at = start; at < tokens.length; at += 1) {
    if (isSymbol(tokens[at], "(")) depth += 1;
    else if (isSymbol(tokens[at], ")")) depth -= 1;
    // `@x AS INT` names a type; any other `AS` begins the body.
    else if (depth === 0 && (tokens[at].kind === "batch" || isSymbol(tokens[at], ";") || (isWord(tokens[at], "RETURNS", ...HEADER_ENDS) && !(isWord(tokens[at], "AS") && tokens[at - 1].kind === "variable")))) return at;
  }
  return tokens.length;
}

/** One parameter: `@Amount MONEY OUTPUT`, `OUT total numeric`, `p_id IN NUMBER`. */
function readParameter(tokens: SqlToken[], start: number, end: number): SqlPart | undefined {
  let at = start;
  let hands = false;
  const direction = (): void => {
    while (at < end && isWord(tokens[at], "IN", "OUT", "INOUT", "VARIADIC", "NOCOPY")) {
      hands ||= isWord(tokens[at], "OUT", "INOUT");
      at += 1;
    }
  };
  direction();
  const name = tokens[at];
  if (name?.kind !== "variable" && !isNameToken(name)) return undefined;
  at += 1;
  direction();
  if (isWord(tokens[at], "AS")) at += 1;
  const type = readType(tokens, at, end);
  // PostgreSQL lets a parameter be its type alone, unnamed.
  if (!type && name.kind !== "variable") {
    const only = readType(tokens, at - 1, end);
    return only && { name: "", role: "takes", ...said(only) };
  }
  hands ||= find(tokens, type?.end ?? at, end, (token) => isWord(token, "OUTPUT", "OUT")) >= 0;
  const left = find(tokens, type?.end ?? at, end, (token) => isSymbol(token, "=") || isWord(token, "DEFAULT")) >= 0;
  return { name: name.value, role: hands ? "gives" : "takes", ...said(type), ...(left ? { optional: true } : {}) };
}

/** What a function returns: one value, rows of one kind, or a table whose columns it names. */
function readGiven(tokens: SqlToken[], start: number): SqlPart | undefined {
  // `RETURNS @Lines TABLE (…)` names the table it fills.
  const at = tokens[start]?.kind === "variable" ? start + 1 : start;
  if (isWord(tokens[at], "TABLE")) {
    const held = isSymbol(tokens[at + 1], "(") ? columns(tokens, at + 1) : [];
    return { name: "", role: "gives", many: true, ...(held.length > 0 ? { parts: held } : {}) };
  }
  const many = isWord(tokens[at], "SETOF");
  const type = readType(tokens, many ? at + 1 : at, tokens.length);
  if (!type || type.type?.toLowerCase() === "void") return undefined;
  return { name: "", role: "gives", ...said(type), ...(many ? { many } : {}) };
}

/** What a type is: another type under a new name, the words it allows, or the columns of its rows. */
function typeParts(tokens: SqlToken[], at: number): SqlPart[] {
  if (isWord(tokens[at], "FROM")) {
    const type = readType(tokens, at + 1, tokens.length);
    return type ? [{ name: "", ...said(type), ...(isWord(tokens[type.end], "NOT") ? {} : { optional: true }) }] : [];
  }
  if (!isWord(tokens[at], "AS", "IS")) return [];
  if (isWord(tokens[at + 1], "ENUM") && isSymbol(tokens[at + 2], "(")) return choices(tokens, at + 2);
  // `AS TABLE (…)`, Oracle's `AS OBJECT (…)`, PostgreSQL's `AS (…)`.
  const open = isWord(tokens[at + 1], "TABLE", "OBJECT") ? at + 2 : at + 1;
  if (isSymbol(tokens[open], "(")) return columns(tokens, open);
  if (isWord(tokens[open], "OF")) {
    const each = readType(tokens, open + 1, tokens.length);
    return each ? [{ name: "", ...said(each), many: true }] : [];
  }
  return [];
}

// ============================================================================
// Views
// ============================================================================

/** The names a view shows: those it lists after its own name, or those its first `SELECT` gives. */
function shown(tokens: SqlToken[], at: number): SqlPart[] {
  if (isSymbol(tokens[at], "(")) {
    const close = groupEnd(tokens, at) - 1;
    return tokens.slice(at + 1, close).filter((token, index) => (token.kind === "word" || token.kind === "name") && (index === 0 || isSymbol(tokens[at + index], ","))).map((token) => ({ name: token.value }));
  }
  const body = find(tokens, at, tokens.length, (token) => isWord(token, "AS"));
  return body < 0 ? [] : selected(tokens, body + 1);
}

/** The names a query's rows have, read where the query begins with its `SELECT`; `*` where it takes everything another object has. */
function selected(tokens: SqlToken[], start: number): SqlPart[] {
  let at = start;
  while (isSymbol(tokens[at], "(")) at += 1;
  if (!isWord(tokens[at], "SELECT")) return [];
  at += 1;
  if (isWord(tokens[at], "DISTINCT", "ALL")) at += 1;
  if (isWord(tokens[at], "TOP")) at = isSymbol(tokens[at + 1], "(") ? groupEnd(tokens, at + 1) : at + 2;
  if (isWord(tokens[at], "PERCENT")) at += 1;
  let depth = 0;
  let close = at;
  for (; close < tokens.length; close += 1) {
    const token = tokens[close];
    if (isSymbol(token, "(")) depth += 1;
    else if (isSymbol(token, ")") && (depth -= 1) < 0) break;
    else if (depth === 0 && (token.kind === "batch" || isSymbol(token, ";") || isWord(token, "FROM", "UNION", "WHERE", "INTO", "EXCEPT", "INTERSECT"))) break;
  }
  return items(tokens, at, close).map((item) => ({ name: givenName(tokens, item.at, item.end) }));
}

/** The name one item of a `SELECT` is given: `Total = …`, `… AS Total`, a column's own, or none. */
function givenName(tokens: SqlToken[], start: number, end: number): string {
  const last = tokens[end - 1];
  if (isNameToken(tokens[start]) && isSymbol(tokens[start + 1], "=")) return tokens[start].value;
  if (isSymbol(last, "*")) {
    return isSymbol(tokens[end - 2], ".") && isNameToken(tokens[end - 3]) ? `${tokens[end - 3].value}.*` : end - start === 1 ? "*" : "";
  }
  if (last?.kind !== "word" && last?.kind !== "name") return "";
  if (last.kind === "word" && isWord(last, "END", "NULL")) return "";
  return last.value;
}

// ============================================================================
// Types
// ============================================================================

/** The type written at `at` and before `end`. */
function readType(tokens: SqlToken[], start: number, end: number): ReadType | undefined {
  const first = tokens[start];
  if (start >= end || !(isNameToken(first) || isWord(first, "DOUBLE", "NATIONAL"))) return undefined;
  const written = readName(tokens, start) ?? { parts: [first.value], end: start + 1 };
  let at = written.end;
  // Oracle's `Orders.Total%TYPE` is some column's type, which is not said here.
  if (isSymbol(tokens[at], "%")) return { end: at + 2 };
  let type = written.parts[written.parts.length - 1];
  let word = type.toUpperCase();
  while (at < end && isWord(tokens[at], ...(TYPE_GOES_ON[word] ?? []))) {
    word = tokens[at].value.toUpperCase();
    type += ` ${tokens[at].value}`;
    at += 1;
  }
  let parts: SqlPart[] | undefined;
  if (at < end && isSymbol(tokens[at], "(")) {
    const close = groupEnd(tokens, at);
    const inside = tokens.slice(at + 1, close - 1);
    if (inside.some((token) => token.kind === "string")) parts = choices(tokens, at);
    else if (inside.every((token) => token.kind === "number" || isSymbol(token, ",") || isWord(token, "MAX", "CHAR", "BYTE"))) {
      type += `(${inside.map((token) => (token.kind === "word" ? ` ${token.value}` : token.value)).join("").trim()})`;
    }
    at = close;
  }
  if (isWord(tokens[at], ...WORDS_AFTER_A_TYPE)) type += ` ${tokens[at++].value}`;
  if (isWord(tokens[at], "WITH", "WITHOUT")) {
    const zone = isWord(tokens[at + 1], "LOCAL") ? at + 2 : at + 1;
    if (isWord(tokens[zone], "TIME") && isWord(tokens[zone + 1], "ZONE")) {
      type += ` ${tokens.slice(at, zone + 2).map((token) => token.value).join(" ")}`;
      at = zone + 2;
    }
  }
  // PostgreSQL's `integer[]`, whose brackets are read as a quoted name of nothing, and `integer ARRAY`.
  let many = false;
  while (at < end && ((tokens[at].kind === "name" && /^\d*$/u.test(tokens[at].value)) || isWord(tokens[at], "ARRAY"))) {
    many = true;
    type += "[]";
    at += 1;
  }
  return { type, ...(many ? { many } : {}), ...(parts ? { parts } : { names: [{ parts: written.parts, type: true }] }), end: at };
}

/** The words an enumerated type allows, which are names of choices as an enumeration's members are. */
function choices(tokens: SqlToken[], open: number): SqlPart[] {
  return tokens.slice(open + 1, groupEnd(tokens, open) - 1).filter((token) => token.kind === "string").map((token) => ({ name: token.value, role: "choice" as const }));
}

function said(type: ReadType | undefined): Omit<ReadType, "end"> {
  if (!type) return {};
  const { end: _end, ...rest } = type;
  return rest;
}

/** The items a comma parts, from `start` to a list's `close`. */
function items(tokens: SqlToken[], start: number, close: number): { at: number; end: number }[] {
  const found: { at: number; end: number }[] = [];
  for (let at = start; at < close; at = found[found.length - 1].end + 1) found.push({ at, end: itemEnd(tokens, at, close) });
  return found;
}

/** The first place from `start` on, at the depth it begins at and before `end`, where a token answers; -1 where none does. */
function find(tokens: SqlToken[], start: number, end: number, answers: (token: SqlToken, at: number) => boolean): number {
  let depth = 0;
  for (let at = start; at < end && at < tokens.length; at += 1) {
    if (depth === 0 && answers(tokens[at], at)) return at;
    if (isSymbol(tokens[at], "(")) depth += 1;
    else if (isSymbol(tokens[at], ")")) depth -= 1;
  }
  return -1;
}
