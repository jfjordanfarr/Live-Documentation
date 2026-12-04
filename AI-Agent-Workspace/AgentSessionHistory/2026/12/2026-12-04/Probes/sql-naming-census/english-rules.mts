// Which narrowing of "a string of SQL" draws no false line and loses the fewest true ones, measured on the readers' own
// assembled strings. Each scan was made with the measurement switch on (LIVE_DOCS_SQL_DUMP, taken out after): every
// string of SQL with a verb the C# and PowerShell readers read, as the reader assembled it (null for a hole), where it
// stands, and the objects it named (declared) or kept with no line (kept, C# only).
// Candidates:
//   A  the string begins as a statement: its own text, after blanks, comments, `(` and `;`, begins with a word that
//      begins a T-SQL statement, and an UPDATE only with a SET after it;
//   B  no SQL is read from a string given to a log, a message, an exception or a test's name (by where it stands);
//   C  a clause is read only inside its statement: FROM, JOIN, APPLY, USING and a function's call only in a string
//      that holds SELECT, DELETE or MERGE, or UPDATE … SET; UPDATE only with SET; the other verbs as today;
//   and A+B, C+B.
// Usage: npx tsx --tsconfig ./tsconfig.base.json english-rules.mts <runs> <out.json> <name>...
import fs from "node:fs";
import path from "node:path";
import { readSql, sqlObjectName } from "../../../../../../../packages/engine/src/live-docs/openings";

const [runs, out, ...names] = process.argv.slice(2);
const HOLE = "__live_documentation_hole__";
interface Record { language: string; file: string; context?: string; pieces: Array<string | null>; declared: Array<[string, string]>; kept: string[] }

const STATEMENT = /^(?:SELECT|INSERT|UPDATE|DELETE|MERGE|EXEC|EXECUTE|WITH|TRUNCATE|CREATE|ALTER|DROP|DECLARE|SET|IF|BEGIN|USE|GRANT|DENY|REVOKE|PRINT|RAISERROR|THROW|WHILE|RETURN|OPEN|FETCH|CLOSE|DEALLOCATE|BULK|BACKUP|RESTORE|DBCC|WAITFOR|COMMIT|ROLLBACK)\b/iu;
const text = (record: Record) => record.pieces.map((piece) => piece ?? HOLE).join("");
function beginsAsStatement(record: Record): boolean {
  const own = text(record).replace(/^(?:\s|--[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/|[(;])+/u, "");
  if (!STATEMENT.test(own)) return false;
  return !/^UPDATE\b/iu.test(own) || /\bSET\b/iu.test(own);
}
const MESSAGE_CALL = /^(?:Log|Trace|Debug|Info|Information|Warn|Warning|Error|Fatal|Critical|Verbose|Assert|Fail|Inconclusive|Show|Notify|Notification|Message|Print|WriteLine|Write|Alert|Report|Publish|Raise|Throw)|(?:Log|Trace|Debug|Info|Information|Warn|Warning|Error|Fatal|Critical|Verbose|Message|Notification|Exception)(?:Async)?$/u;
function isMessage(record: Record): boolean {
  const context = record.context ?? "";
  if (record.language === "csharp") {
    if (context === "throw" || /^new:.*Exception\b/u.test(context) || context.startsWith("attribute:")) return true;
    const call = /^call:(.+)$/u.exec(context)?.[1];
    return call !== undefined && MESSAGE_CALL.test(call.replace(/<.*$/u, ""));
  }
  if (/^flow:throw$/iu.test(context)) return true;
  const command = /^command:([^:]+)(?::(.+))?$/u.exec(context);
  if (!command) return false;
  const [, name, parameter] = command;
  return /^(?:Write-|It$|Context$|Describe$|Should$|Throw$|Stop-PSFFunction$|Write-PSFMessage$)/iu.test(name) || /^-(?:Message|Description|Activity|Status|CurrentOperation|Because|Reason|Target)$/iu.test(parameter ?? "");
}
/** C: the names a string's clauses give, each read only inside its statement. */
function clauseNames(record: Record): Set<string> | undefined {
  const own = text(record);
  const hasSelectOrDelete = /\b(?:SELECT|DELETE|MERGE)\b/iu.test(own) || /\bUPDATE\b[\s\S]*\bSET\b/iu.test(own);
  const names = new Set<string>();
  for (const reference of readSql(own).references) {
    if (reference.raw.toLowerCase().includes(HOLE)) continue;
    const verb = reference.verb.toUpperCase();
    if (["FROM", "JOIN", "APPLY", "USING", "CALL"].includes(verb) && !hasSelectOrDelete) continue;
    if (verb === "UPDATE" && !/\bSET\b/iu.test(own)) continue;
    names.add(sqlObjectName(reference.raw).parts.join(".").toLowerCase());
  }
  return names;
}
const last = (name: string) => name.toLowerCase().replace(/[[\]"]/gu, "").split(".").pop()!;

/**
 * F: a statement where a statement begins. A statement's verb (SELECT, INSERT, UPDATE with a SET, DELETE, MERGE, EXEC,
 * TRUNCATE, WITH) counts only where a statement can begin: the string's start, a line's start, or after `;`, `(`, `)`,
 * BEGIN, THEN, ELSE, AS, UNION, ALL, INTERSECT, EXCEPT or GO. A verb anywhere else is a word of a sentence and names
 * nothing. The string's clauses (FROM, JOIN, …) are read only when a verb counts, or (F2, F3) when the string is a
 * query's fragment, beginning with FROM, a JOIN, WHERE or UNION (F3: written in capitals).
 */
const STATEMENT_VERB = /\b(SELECT|INSERT|UPDATE|DELETE|MERGE|EXEC|EXECUTE|TRUNCATE|WITH)\b/giu;
const STARTS_AFTER = /(?:^|[;()"']|\n[ \t]*|\b(?:BEGIN|THEN|ELSE|AS|UNION|ALL|INTERSECT|EXCEPT|GO))\s*$/iu;
/**
 * F4, after the adversarial review: each verb also wants the shape of its statement after it. WITH a name and AS (,
 * UPDATE a name (and a table hint) then SET, INSERT a VALUES, SELECT or EXEC later, MERGE a USING later; and a verb put
 * out of sight becomes `;`, so that it is never read as the name of the verb before it.
 */
const NAME = String.raw`(?:\[[^\]]+\]|[A-Za-z_#@][\w#@$]*|${HOLE})(?:\s*\.\s*(?:\[[^\]]+\]|[A-Za-z_#@][\w#@$]*|${HOLE}))*`;
const SHAPE: Record<string, RegExp> = {
  WITH: new RegExp(String.raw`^WITH\s+${NAME}\s*(?:\([^)]*\)\s*)?AS\s*\(`, "iu"),
  UPDATE: new RegExp(String.raw`^UPDATE\s+(?:TOP\s*\([^)]*\)\s*)?${NAME}(?:\s+WITH\s*\([^)]*\))?\s+SET\b`, "iu"),
  INSERT: /^INSERT\b[\s\S]*\b(?:VALUES|SELECT|EXEC|EXECUTE)\b/iu,
  MERGE: /^MERGE\b[\s\S]*\bUSING\b/iu
};
function neutralized(own: string, shaped: boolean | "semicolon" = false): { text: string; counted: boolean } {
  if (shaped === "semicolon") {
    // F3 as built, with a verb put out of sight becoming `;` (never a name) and SELECT and WITH left in place.
    let counted = false;
    const text = own.replace(STATEMENT_VERB, (verb: string, _: string, at: number) => {
      const before = own.slice(0, at).replace(/--[^\n]*$/u, "").replace(/\/\*[\s\S]*?\*\/\s*$/u, "");
      if (STARTS_AFTER.test(before) && !(/^UPDATE$/iu.test(verb) && !/\bSET\b/iu.test(own.slice(at)))) { counted = true; return verb; }
      return /^(?:SELECT|WITH)$/iu.test(verb) ? verb : ";".padEnd(verb.length);
    });
    return { text, counted };
  }
  let counted = false;
  const text = own.replace(STATEMENT_VERB, (verb: string, _: string, at: number) => {
    const before = own.slice(0, at).replace(/--[^\n]*$/u, "").replace(/\/\*[\s\S]*?\*\/\s*$/u, "");
    const shape = SHAPE[verb.toUpperCase()];
    const starts = STARTS_AFTER.test(before) && (shaped ? !shape || shape.test(own.slice(at)) : !(/^UPDATE$/iu.test(verb) && !/\bSET\b/iu.test(own.slice(at))));
    if (starts) { counted = true; return verb; }
    if (shaped) return /^(?:SELECT|WITH)$/iu.test(verb) ? verb : ";".padEnd(verb.length);
    return verb.replace(/^./u, "_");
  });
  return { text, counted };
}
const FRAGMENT = /^(?:\s|[(])*(?:FROM|WHERE|UNION|(?:(?:INNER|LEFT|RIGHT|FULL|CROSS)\s+(?:OUTER\s+)?)?JOIN)\b/u;
function statementNames(record: Record, fragments: "none" | "any" | "capitals", shaped: boolean | "semicolon" = false): Set<string> {
  const own = text(record);
  const { text: neutral, counted } = neutralized(own, shaped);
  const fragment = fragments === "any" ? new RegExp(FRAGMENT.source, "iu").test(own) : fragments === "capitals" ? FRAGMENT.test(own) : false;
  if (!counted && !fragment) return new Set();
  const names = new Set<string>();
  for (const reference of readSql(neutral).references) {
    if (reference.raw.toLowerCase().includes(HOLE)) continue;
    names.add(last(reference.raw));
  }
  return names;
}
const byNames = (record: Record, allowed: Set<string>) => ({ lines: record.declared.filter(([, name]) => allowed.has(last(name))), kept: record.kept.filter((name) => allowed.has(last(name))) });

const variants: Record<string, (record: Record) => { lines: Array<[string, string]>; kept: string[] }> = {
  today: (record) => ({ lines: record.declared, kept: record.kept }),
  A: (record) => (beginsAsStatement(record) ? { lines: record.declared, kept: record.kept } : { lines: [], kept: [] }),
  B: (record) => (isMessage(record) ? { lines: [], kept: [] } : { lines: record.declared, kept: record.kept }),
  C: (record) => {
    const allowed = new Set([...(clauseNames(record) ?? [])].map((name) => name.split(".").pop()!));
    return { lines: record.declared.filter(([, name]) => allowed.has(last(name))), kept: record.kept.filter((name) => allowed.has(last(name))) };
  }
};
variants.F1 = (record) => byNames(record, statementNames(record, "none"));
variants.F2 = (record) => byNames(record, statementNames(record, "any"));
variants.F3 = (record) => byNames(record, statementNames(record, "capitals"));
variants.F4 = (record) => byNames(record, statementNames(record, "capitals", true));
variants.F3s = (record) => byNames(record, statementNames(record, "capitals", "semicolon"));
variants["A+B"] = (record) => (isMessage(record) ? { lines: [], kept: [] } : variants.A(record));
variants["C+B"] = (record) => (isMessage(record) ? { lines: [], kept: [] } : variants.C(record));

const result: Record<string, unknown> = {};
const totals: Record<string, { lines: number; lost: number; kept: number; keptLost: number }> = {};
for (const name of names) {
  const file = path.join(runs, name, "sql-dump.jsonl");
  if (!fs.existsSync(file)) { console.log(`${name}: no dump`); continue; }
  // The reader may read a file twice in a run; a string is kept once, with the most it named.
  const records = new Map<string, Record>();
  for (const line of fs.readFileSync(file, "utf8").split("\n").filter(Boolean)) {
    const record = JSON.parse(line) as Record;
    const key = `${record.file}\u0000${record.context}\u0000${JSON.stringify(record.pieces)}`;
    const known = records.get(key);
    if (!known || record.declared.length > known.declared.length) records.set(key, record);
  }
  const byVariant: Record<string, unknown> = {};
  const today = new Map<string, Set<string>>();
  for (const record of records.values()) for (const [target, object] of record.declared) today.set(`${record.file} -> ${target}`, (today.get(`${record.file} -> ${target}`) ?? new Set()).add(object));
  for (const [variant, apply] of Object.entries(variants)) {
    const lines = new Set<string>();
    const kept = new Set<string>();
    // What a variant still reads from a string that does not begin as a statement: each read by hand for English.
    const residual: string[] = [];
    for (const record of records.values()) {
      const { lines: drawn, kept: names } = apply(record);
      for (const [target, object] of drawn) lines.add(`${record.file} -> ${target} [${object}]`);
      for (const kept1 of names) kept.add(`${record.file} keeps ${kept1}`);
      if ((drawn.length > 0 || names.length > 0) && !beginsAsStatement(record)) residual.push(`${record.file} | ${record.context} | ${[...drawn.map(([, object]) => object), ...names].join(", ")} | ${text(record).replaceAll(HOLE, "{…}").slice(0, 160).replace(/\s+/gu, " ")}`);
    }
    byVariant[variant] = { lines: [...lines].sort(), kept: [...kept].sort(), residual };
  }
  const base = byVariant.today as { lines: string[]; kept: string[] };
  const row: Record<string, unknown> = { strings: records.size };
  for (const [variant, value] of Object.entries(byVariant)) {
    const { lines, kept, residual } = value as { lines: string[]; kept: string[]; residual: string[] };
    const lost = base.lines.filter((line) => !lines.includes(line));
    const keptLost = base.kept.filter((line) => !kept.includes(line));
    // Each line lost, with the strings that drew it today.
    const why = lost.map((line) => ({ line, strings: [...records.values()].filter((record) => record.declared.some(([target, object]) => line === `${record.file} -> ${target} [${object}]`)).map((record) => ({ context: record.context, text: text(record).replaceAll(HOLE, "{…}").slice(0, 200) })) }));
    row[variant] = { lines: lines.length, kept: kept.length, lost: why, keptLost, residual, keptNames: kept };
    const total = (totals[variant] ??= { lines: 0, lost: 0, kept: 0, keptLost: 0 });
    total.lines += lines.length; total.lost += lost.length; total.kept += kept.length; total.keptLost += keptLost.length;
  }
  result[name] = row;
  console.log(`${name}: ${records.size} strings; ` + Object.keys(variants).map((variant) => { const r = row[variant] as { lines: number; lost: unknown[]; kept: number; keptLost: unknown[] }; return `${variant} ${r.lines} lines (-${r.lost.length}), ${r.kept} kept (-${r.keptLost.length})`; }).join("; "));
}
console.log(JSON.stringify(totals));
fs.writeFileSync(out, JSON.stringify({ totals, result }, null, 1));
