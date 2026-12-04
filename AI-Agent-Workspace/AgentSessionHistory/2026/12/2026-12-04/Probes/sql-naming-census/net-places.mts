// The census of 2026-12-04, .NET side: every place C#, VB.NET or a .NET designer file may name a procedure, table or
// view, by a net wider than any rule, with what today's readers draw from that file. A place is one of:
//   - in C# or VB.NET, a string literal that is, whole, the name of an object the scan creates, or that stands in a
//     command's position (a command's constructor, `CommandText =`, the argument after `CommandType.StoredProcedure`,
//     Enterprise Library's `GetStoredProcCommand`, Entity Framework's `ExecuteFunction`/`SqlQuery`, Dapper's first
//     argument in a call that writes `commandType:`), whether or not the scan creates it;
//   - in C# or VB.NET, a name inside a string of SQL with a verb (read by the engine's `readSql`);
//   - in a typed DataSet `.xsd`, a `<CommandText>`; in a LINQ to SQL `.dbml`, a `<Function Name>`; in an `.edmx`, a
//     storage model's `<Function Name … Schema>`; in an NHibernate `.hbm.xml`, a name in its SQL; in a `.config`, a
//     `value` or a `CommandText` that is, whole, a procedure's name the scan creates.
// Usage: npx tsx --tsconfig ./tsconfig.base.json net-places.mts <runs folder> <out.json> <name>=<checkout>...
import fs from "node:fs";
import path from "node:path";
import { readScan } from "@live-documentation/stored-form";
import { readSql, sqlObjectName } from "../../../../../../../packages/engine/src/live-docs/openings";

const [runs, out, ...pairs] = process.argv.slice(2);
const HOLE = "__hole__";
const BARE_NAME = /^(?:(\[[^\]]+\]|[A-Za-z_@#][\w@#$]*)\s*\.\s*)?(\[[^\]]+\]|[A-Za-z_@#][\w@#$]*)$/u;
const SQL_VERB = /\b(?:EXEC(?:UTE)?|INSERT\s+INTO|DELETE\s+FROM|UPDATE|FROM|JOIN|MERGE\s+INTO|TRUNCATE\s+TABLE)\s/iu;

interface Lexed { value: string; holes: boolean; line: number; start: number; end: number }

/** C#'s string literals (regular, verbatim, raw, interpolated, their holes as HOLE), comments skipped. */
function csharpStrings(text: string): Lexed[] {
  const found: Lexed[] = [];
  let i = 0;
  let line = 1;
  const count = (from: number, to: number) => { for (let k = from; k < to; k++) if (text[k] === "\n") line++; };
  while (i < text.length) {
    const c = text[i];
    if (c === "\n") { line++; i++; continue; }
    if (c === "/" && text[i + 1] === "/") { while (i < text.length && text[i] !== "\n") i++; continue; }
    if (c === "/" && text[i + 1] === "*") { const end = text.indexOf("*/", i + 2); const stop = end < 0 ? text.length : end + 2; count(i, stop); i = stop; continue; }
    if (c === "'" ) { i += text[i + 1] === "\\" ? 4 : 3; continue; }
    const prefix = /^(\$*@?\$*)("+)/u.exec(text.slice(i, i + 8));
    if (prefix && (c === "\"" || c === "$" || c === "@") && !/[\w]/u.test(text[i - 1] ?? "")) {
      const start = i, startLine = line;
      const interpolated = prefix[1].includes("$");
      const verbatim = prefix[1].includes("@");
      const quotes = prefix[2].length;
      i += prefix[0].length;
      let value = "";
      let holes = false;
      if (quotes >= 3) {
        const close = text.indexOf("\"".repeat(quotes), i);
        const end = close < 0 ? text.length : close;
        value = text.slice(i, end);
        if (interpolated) { const before = value; value = value.replace(/\{[^{}]*\}/gu, HOLE); holes = before !== value; }
        i = end + quotes;
      } else {
        while (i < text.length) {
          const d = text[i];
          if (!verbatim && d === "\\") { const e = text[i + 1]; value += e === "n" ? "\n" : e === "t" ? "\t" : e; i += 2; continue; }
          if (d === "\"") { if (verbatim && text[i + 1] === "\"") { value += "\""; i += 2; continue; } i++; break; }
          if (interpolated && d === "{") {
            if (text[i + 1] === "{") { value += "{"; i += 2; continue; }
            let depth = 0;
            for (; i < text.length; i++) { if (text[i] === "{") depth++; else if (text[i] === "}" && --depth === 0) { i++; break; } }
            value += HOLE; holes = true; continue;
          }
          if (interpolated && d === "}" && text[i + 1] === "}") { value += "}"; i += 2; continue; }
          if (!verbatim && d === "\n") break;
          value += d; i++;
        }
      }
      count(start, i);
      found.push({ value, holes, line: startLine, start, end: i });
      continue;
    }
    i++;
  }
  return found;
}

/** VB.NET's string literals ("…" with "" doubled; `$"…"` interpolated), comments (') skipped. */
function vbStrings(text: string): Lexed[] {
  const found: Lexed[] = [];
  let i = 0;
  let line = 1;
  while (i < text.length) {
    const c = text[i];
    if (c === "\n") { line++; i++; continue; }
    if (c === "'" || (/^REM\s/iu.test(text.slice(i, i + 4)) && !/\w/u.test(text[i - 1] ?? ""))) { while (i < text.length && text[i] !== "\n") i++; continue; }
    if (c === "\"" || (c === "$" && text[i + 1] === "\"")) {
      const interpolated = c === "$";
      const start = i;
      i += interpolated ? 2 : 1;
      let value = "";
      let holes = false;
      while (i < text.length && text[i] !== "\n") {
        if (text[i] === "\"") { if (text[i + 1] === "\"") { value += "\""; i += 2; continue; } i++; break; }
        if (interpolated && text[i] === "{") { const end = text.indexOf("}", i); i = end < 0 ? text.length : end + 1; value += HOLE; holes = true; continue; }
        value += text[i]; i++;
      }
      found.push({ value, holes, line, start, end: i });
      continue;
    }
    i++;
  }
  return found;
}

function walk(dir: string, found: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules" || entry.name === "bin" || entry.name === "obj") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, found);
    else if (/\.(?:cs|vb|xsd|dbml|edmx|hbm\.xml|config)$/iu.test(entry.name)) found.push(full);
  }
  return found;
}
function resolveLink(from: string, link: string): string {
  const folder = from.includes("/") ? from.slice(0, from.lastIndexOf("/")).split("/") : [];
  for (const segment of decodeURI(link.replace(/#.*$/u, "")).replace(/\.md$/u, "").split("/")) {
    if (segment === "" || segment === ".") continue;
    if (segment === "..") folder.pop();
    else folder.push(segment);
  }
  return folder.join("/");
}
const keyOf = (parts: string[]): string => (parts.length >= 2 ? parts.slice(-2) : ["dbo", ...parts]).join(".").toLowerCase();
function classOf(raw: string, parts: string[], created: Map<string, Array<{ file: string; kind: string }>>): string {
  if (/^[#@]/u.test(parts.at(-1) ?? "")) return "temporary";
  if (created.has(keyOf(parts))) return "created in the scan";
  if (parts.length === 1 && [...created.keys()].some((key) => key.endsWith(`.${parts[0].toLowerCase()}`))) return "created in the scan in another schema";
  const written = raw.toLowerCase().replace(/[[\]"]/gu, "");
  if (/^(?:sys|information_schema)\./u.test(keyOf(parts)) || /^(?:msdb|master|tempdb|model)\./u.test(written) || /^(?:sp|xp|fn)_/u.test(parts.at(-1) ?? "") || /^sys/u.test(parts.at(-1) ?? "")) return "the engine's catalog or a server's own";
  return "not created in the scan";
}
/**
 * The top-level text of the argument list a string stands in directly, its nested brackets' text dropped; undefined
 * when the string is not a direct argument of a call (an initializer's value, an anonymous object's member).
 */
function directCall(text: string, start: number, end: number): string | undefined {
  let depth = 0;
  let open = -1;
  for (let k = start - 1; k >= Math.max(0, start - 2000); k--) {
    const c = text[k];
    if (c === ")" || c === "]" || c === "}") depth++;
    else if (c === "(" || c === "[" || c === "{") { if (depth === 0) { open = k; break; } depth--; }
    else if (c === ";" && depth === 0) return undefined;
  }
  if (open < 0 || text[open] !== "(") return undefined;
  let close = -1;
  depth = 0;
  for (let k = end; k < Math.min(text.length, end + 2000); k++) {
    const c = text[k];
    if (c === "(" || c === "[" || c === "{") depth++;
    else if (c === ")" || c === "]" || c === "}") { if (depth === 0) { close = k; break; } depth--; }
  }
  if (close < 0) return undefined;
  let flat = "";
  depth = 0;
  for (let k = open + 1; k < close; k++) {
    const c = text[k];
    if (c === "(" || c === "[" || c === "{") depth++;
    else if (c === ")" || c === "]" || c === "}") depth--;
    else if (depth === 0) flat += c;
  }
  return flat;
}

/** Where a code string stands, by the text before it in its statement. */
function codePosition(before: string, after: string, member: string, call?: string): string {
  const b = before.replace(/\s+/gu, " ");
  if (/CommandType\.StoredProcedure\s*,\s*$/u.test(b)) return "after CommandType.StoredProcedure";
  if (call && /\bCommandType\s*\.\s*StoredProcedure\b/u.test(call)) return /commandType\s*:/u.test(call) ? "a call that passes commandType: CommandType.StoredProcedure" : "a call that passes CommandType.StoredProcedure elsewhere";
  if (/\.?CommandText\s*=\s*$/u.test(b)) return "CommandText =";
  if (/New\s+\w*(?:Command|DataAdapter)\s*\(\s*$|new\s+[\w.]*(?:Command|DataAdapter)\s*\(\s*$/u.test(b)) return "a command's constructor";
  if (/GetStoredProcCommand(?:Wrapper)?\s*\(\s*$/u.test(b)) return "GetStoredProcCommand(";
  if (/ExecuteFunction(?:<[^>]*>)?\s*\(\s*$|\bSqlQuery(?:<[^>]*>)?\s*\(\s*$|FromSql\w*\s*\(\s*$|ExecuteSql\w*\s*\(\s*$/u.test(b)) return "Entity Framework's call";
  if (/\.(?:Query|QueryAsync|QueryFirst\w*|QuerySingle\w*|QueryMultiple\w*|Execute|ExecuteAsync|ExecuteScalar\w*|ExecuteReader\w*)(?:<[^>]*>)?\s*\(\s*$/u.test(b) && /commandType\s*:/u.test(after)) return "Dapper's call with commandType:";
  if (/\bconst\s+string\s+\w+\s*=\s*$|\bstatic\s+readonly\s+string\s+\w+\s*=\s*$|\bConst\s+\w+\s+As\s+String\s*=\s*$/iu.test(b)) return "a string constant";
  if (/\[Function\s*\(\s*Name\s*=\s*$/u.test(b)) return "LINQ to SQL's [Function(Name=)]";
  if (/^\s*(?:Me\.)?\w*$/u.test(member)) return "elsewhere";
  return "elsewhere";
}

const result: Record<string, unknown> = {};
for (const pair of pairs) {
  const [name, checkout] = pair.split("=");
  const read = await readScan(new Uint8Array(fs.readFileSync(path.join(runs, name, "scan.fpk"))));
  if (!read.ok) throw new Error(`${name}: ${read.reason}`);
  const created = new Map<string, Array<{ file: string; kind: string }>>();
  for (const file of read.value.files) {
    for (const symbol of file.symbols) {
      if (!["procedure", "table", "view", "sql-function"].includes(symbol.kind)) continue;
      const key = keyOf(sqlObjectName(symbol.name.replace(/ \((?:procedure|table|view|sql-function) overload \d+\)$/u, "")).parts);
      created.set(key, [...(created.get(key) ?? []), { file: file.codePath, kind: symbol.kind }]);
    }
  }
  const drawn = new Map<string, Set<string>>();
  // Each line drawn, as its file and as its file with each object it names, so that a script of many objects is told apart.
  // A line to one object of a file is stored as `<file's stem>.<object>`, linked to the file with the object's anchor.
  // (When the object's name is the stem, the label is the name alone.)
  const objectOf = (target: string, label: string): string => {
    const stem = `${path.posix.basename(target).replace(/\.[^.]+$/u, "")}.`;
    return keyOf(sqlObjectName(label.toLowerCase().startsWith(stem.toLowerCase()) ? label.slice(stem.length) : label).parts);
  };
  for (const file of read.value.files) drawn.set(file.codePath, new Set(file.dependencies.filter((d) => d.link).flatMap((d) => [resolveLink(file.codePath, d.link!), `${resolveLink(file.codePath, d.link!)}#${objectOf(resolveLink(file.codePath, d.link!), d.label)}`])));
  const places: Array<Record<string, unknown>> = [];
  for (const full of walk(checkout)) {
    const relative = path.relative(checkout, full).split(path.sep).join("/");
    let text = fs.readFileSync(full, "utf8");
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
    if (text.includes("\u0000")) text = fs.readFileSync(full, "utf16le").replace(/^﻿/u, "");
    const lines = drawn.get(relative) ?? new Set<string>();
    const scanned = drawn.has(relative);
    const lineOf = (at: number) => text.slice(0, at).split("\n").length;
    const push = (place: Record<string, unknown>, raw: string, holes: boolean) => {
      if (holes && raw.includes(HOLE)) { places.push({ ...place, names: [raw.replace(new RegExp(HOLE, "gu"), "{…}")], class: "a name a hole touches", drawnToday: false, scanned }); return; }
      const parts = sqlObjectName(raw).parts;
      const targets = created.get(keyOf(parts)) ?? [];
      places.push({ ...place, names: [raw], class: classOf(raw, parts, created), drawnToday: targets.some((t) => lines.has(`${t.file}#${keyOf(parts)}`)), scanned });
    };
    if (/\.(?:cs|vb)$/iu.test(full)) {
      const vb = /\.vb$/iu.test(full);
      const writesStoredProcedure = /StoredProcedure\b/u.test(text);
      for (const s of vb ? vbStrings(text) : csharpStrings(text)) {
        const statementStart = Math.max(text.lastIndexOf(";", s.start - 1), text.lastIndexOf("{", s.start - 1), text.lastIndexOf("}", s.start - 1), vb ? text.lastIndexOf("\n", s.start - 1) : -1) + 1;
        const before = text.slice(Math.max(statementStart, s.start - 240), s.start);
        const after = text.slice(s.end, s.end + 240).split(/;|\n\s*\n/u)[0];
        const base = { file: relative, line: s.line, before: before.replace(/\s+/gu, " ").trim().slice(-120), value: s.value.replace(new RegExp(HOLE, "gu"), "{…}").slice(0, 160), after: after.replace(/\s+/gu, " ").trim().slice(0, 100) };
        const trimmed = s.value.trim();
        if (SQL_VERB.test(s.value)) {
          for (const reference of readSql(s.value).references) push({ ...base, form: "SQL with a verb", verb: reference.verb }, reference.raw, s.holes);
          continue;
        }
        if (s.holes || !BARE_NAME.test(trimmed) || trimmed.length < 3) continue;
        const position = codePosition(before, after, trimmed, vb ? undefined : directCall(text, s.start, s.end));
        const targets = created.get(keyOf(sqlObjectName(trimmed).parts));
        const commandPosition = position !== "elsewhere" && position !== "a string constant";
        if (targets || commandPosition) push({ ...base, form: "a bare name", position, writesStoredProcedure }, trimmed, false);
      }
    } else if (/\.xsd$/iu.test(full)) {
      for (const m of text.matchAll(/<DbCommand\b[^>]*CommandType="(\w+)"[^>]*>\s*<CommandText>([^<]*)<\/CommandText>/gu)) {
        const value = m[2].replace(/&gt;/gu, ">").replace(/&lt;/gu, "<").replace(/&amp;/gu, "&").trim();
        const base = { file: relative, line: lineOf(m.index! + m[0].indexOf("<CommandText>")), before: `<DbCommand CommandType="${m[1]}">`, value: value.slice(0, 160), after: "" };
        if (m[1] === "StoredProcedure" && BARE_NAME.test(value)) push({ ...base, form: "typed DataSet: a procedure's <CommandText>", position: "xsd" }, value, false);
        else for (const reference of readSql(value).references) push({ ...base, form: "typed DataSet: SQL <CommandText>" }, reference.raw, false);
      }
    } else if (/\.dbml$/iu.test(full)) {
      for (const m of text.matchAll(/<Function\b[^>]*\bName="([^"]+)"/gu)) push({ file: relative, line: lineOf(m.index!), before: "<Function Name=", value: m[1], after: "", form: "LINQ to SQL .dbml: <Function Name>" }, m[1], false);
      for (const m of text.matchAll(/<Table\b[^>]*\bName="([^"]+)"/gu)) push({ file: relative, line: lineOf(m.index!), before: "<Table Name=", value: m[1], after: "", form: "LINQ to SQL .dbml: <Table Name>" }, m[1], false);
    } else if (/\.edmx$/iu.test(full)) {
      const storage = /<edmx:StorageModels>([\s\S]*?)<\/edmx:StorageModels>/u.exec(text);
      const offset = storage ? storage.index! + storage[0].indexOf(storage[1]) : 0;
      for (const m of (storage?.[1] ?? "").matchAll(/<Function\b[^>]*\bName="([^"]+)"[^>]*\bSchema="([^"]+)"/gu)) push({ file: relative, line: lineOf(offset + m.index!), before: "<Function Name= Schema=", value: `${m[2]}.${m[1]}`, after: "", form: "EDMX storage model: <Function>" }, `${m[2]}.${m[1]}`, false);
      for (const m of (storage?.[1] ?? "").matchAll(/<EntitySet\b[^>]*\bName="([^"]+)"[^>]*\bSchema="([^"]+)"/gu)) push({ file: relative, line: lineOf(offset + m.index!), before: "<EntitySet Name= Schema=", value: `${m[2]}.${m[1]}`, after: "", form: "EDMX storage model: <EntitySet>" }, `${m[2]}.${m[1]}`, false);
    } else if (/\.hbm\.xml$/iu.test(full)) {
      for (const m of text.matchAll(/<(sql-query|sql-insert|sql-update|sql-delete|loader|database-object)\b[^>]*>([\s\S]*?)<\/\1>/gu)) {
        if (m[1] === "database-object") continue;
        for (const reference of readSql(m[2].replace(/<!\[CDATA\[|\]\]>/gu, "")).references) push({ file: relative, line: lineOf(m.index!), before: `<${m[1]}>`, value: m[2].trim().slice(0, 160), after: "", form: `NHibernate <${m[1]}>` }, reference.raw, false);
      }
    } else if (/\.config$/iu.test(full)) {
      for (const m of text.matchAll(/\bvalue="([^"]+)"/gu)) {
        const value = m[1].trim();
        if (BARE_NAME.test(value) && created.has(keyOf(sqlObjectName(value).parts))) push({ file: relative, line: lineOf(m.index!), before: text.slice(Math.max(0, m.index! - 80), m.index!).replace(/\s+/gu, " "), value, after: "", form: ".config: a value that is a name the scan creates" }, value, false);
      }
    }
  }
  const table: Record<string, { count: number; drawnToday: number }> = {};
  for (const p of places) {
    const key = `${p.form}${p.position ? ` (${p.position})` : ""} | ${p.class}`;
    const row = (table[key] ??= { count: 0, drawnToday: 0 });
    row.count++;
    if (p.drawnToday) row.drawnToday++;
  }
  result[name] = { objectsCreated: created.size, places: places.length, table, all: places };
  console.log(`\n## ${name}: ${created.size} objects created, ${places.length} places`);
  for (const [key, row] of Object.entries(table).sort(([a], [b]) => a.localeCompare(b))) console.log(`  ${String(row.count).padStart(5)} ${String(row.drawnToday).padStart(4)} drawn  ${key}`);
}
fs.writeFileSync(out, JSON.stringify(result, null, 1));
