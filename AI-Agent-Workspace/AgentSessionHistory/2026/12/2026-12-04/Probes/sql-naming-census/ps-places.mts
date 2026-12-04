// The census of 2026-12-04, PowerShell side: every place a PowerShell script may name SQL, by a net wider than any rule,
// with what today's reader draws from that script. A place is one of:
//   - a name inside a string of SQL with a verb (read by the engine's own `readSql`, so the census sees what the
//     shared function would see), classed as an object the scan creates, the engine's catalog or a server's own
//     procedure, a temporary object, or a name the scan does not create;
//   - a string that is, whole, the name of a procedure, table or view the scan creates (a bare name);
//   - a path to a `.sql` file, written out, or a `.sql` file named by a run-time path, with the command it is given to;
//   - a `CommandText` given a value, with whether the script writes `StoredProcedure`.
// Strings are found by a lexer of PowerShell's quoting (single quotes with '' doubled, double quotes with ` escapes,
// both here-strings), comments skipped; a double-quoted string's `$var` and `$(…)` are holes, as the reader takes them.
// The text before a string, back to the start of its statement (lines joined by a backtick or a pipe), is its context.
// Usage: npx tsx --tsconfig ./tsconfig.base.json ps-places.mts <runs folder> <out.json> <name>=<checkout>...
import fs from "node:fs";
import path from "node:path";
import { readScan } from "@live-documentation/stored-form";
import { readSql, sqlObjectName } from "../../../../../../../packages/engine/src/live-docs/openings";

const [runs, out, ...pairs] = process.argv.slice(2);
const HOLE = "__hole__";
const BARE_NAME = /^(?:(\[[^\]]+\]|[A-Za-z_@#][\w@#$]*)\s*\.\s*)?(\[[^\]]+\]|[A-Za-z_@#][\w@#$]*)$/u;
const SQL_VERB = /\b(?:EXEC(?:UTE)?|INSERT\s+INTO|DELETE\s+FROM|UPDATE|FROM|JOIN|MERGE\s+INTO|TRUNCATE\s+TABLE)\s/iu;

interface Lexed { value: string; holes: boolean; line: number; start: number; end: number }

/** PowerShell's strings in a file, comments skipped; a hole in a double-quoted string is written as HOLE. */
function strings(text: string): Lexed[] {
  const found: Lexed[] = [];
  let i = 0;
  let line = 1;
  const lineAt = (from: number, to: number) => { for (let k = from; k < to; k++) if (text[k] === "\n") line++; };
  const expand = (raw: string): { value: string; holes: boolean } => {
    let holes = false;
    let value = "";
    for (let k = 0; k < raw.length; k++) {
      const c = raw[k];
      if (c === "`") { value += raw[k + 1] ?? ""; k++; continue; }
      if (c === "$" && raw[k + 1] === "(") {
        let depth = 0;
        for (; k < raw.length; k++) { if (raw[k] === "(") depth++; else if (raw[k] === ")" && --depth === 0) break; }
        value += HOLE; holes = true; continue;
      }
      if (c === "$" && /[\w{:]/u.test(raw[k + 1] ?? "")) {
        if (raw[k + 1] === "{") { k = raw.indexOf("}", k); if (k < 0) k = raw.length; }
        else { k++; while (k < raw.length && /[\w:]/u.test(raw[k])) k++; if (raw[k] === "." && /[A-Za-z]/u.test(raw[k + 1] ?? "")) { /* member access is not expanded in a string */ } k--; }
        value += HOLE; holes = true; continue;
      }
      value += c;
    }
    return { value, holes };
  };
  while (i < text.length) {
    const c = text[i];
    if (c === "\n") { line++; i++; continue; }
    if (c === "<" && text[i + 1] === "#") { const end = text.indexOf("#>", i + 2); const stop = end < 0 ? text.length : end + 2; lineAt(i, stop); i = stop; continue; }
    if (c === "#") { while (i < text.length && text[i] !== "\n") i++; continue; }
    if (c === "@" && (text[i + 1] === "\"" || text[i + 1] === "'") && /^[ \t]*\r?\n/u.test(text.slice(i + 2, i + 40))) {
      const quote = text[i + 1];
      const bodyStart = text.indexOf("\n", i) + 1;
      const close = text.slice(bodyStart).search(new RegExp(`\\n[ \\t]*${quote}@`, "u"));
      const bodyEnd = close < 0 ? text.length : bodyStart + close;
      const stop = close < 0 ? text.length : text.indexOf("@", bodyEnd + 1) + 1;
      const raw = text.slice(bodyStart, bodyEnd);
      const startLine = line;
      lineAt(i, stop);
      const read = quote === "\"" ? expand(raw) : { value: raw, holes: false };
      found.push({ ...read, line: startLine, start: i, end: stop });
      i = stop;
      continue;
    }
    if (c === "'" || c === "\"") {
      const start = i, startLine = line;
      let raw = "";
      i++;
      while (i < text.length) {
        const d = text[i];
        if (c === "\"" && d === "`") { raw += d + (text[i + 1] ?? ""); i += 2; continue; }
        if (c === "\"" && d === "$" && text[i + 1] === "(") {
          let depth = 0;
          for (; i < text.length; i++) { raw += text[i]; if (text[i] === "(") depth++; else if (text[i] === ")" && --depth === 0) { i++; break; } }
          continue;
        }
        if (d === c) { if (text[i + 1] === c) { raw += c === "'" ? "'" : "\"\""; i += 2; continue; } i++; break; }
        raw += d;
        i++;
      }
      lineAt(start, i);
      const read = c === "\"" ? expand(raw.replace(/""/gu, "`\"")) : { value: raw, holes: false };
      found.push({ ...read, line: startLine, start, end: i });
      continue;
    }
    i++;
  }
  return found;
}

/** The statement's text before a position: back to a line break not continued by a backtick, a pipe or an open bracket. */
function contextBefore(text: string, at: number): string {
  let from = at;
  for (let lines = 0; lines < 12; lines++) {
    const lineStart = text.lastIndexOf("\n", from - 1) + 1;
    const previous = text.slice(text.lastIndexOf("\n", lineStart - 2) + 1, Math.max(lineStart - 1, 0)).replace(/#.*$/u, "").trimEnd();
    from = lineStart;
    if (lineStart === 0 || !/[`|({,=]$/u.test(previous)) break;
    from = lineStart - 1;
  }
  return text.slice(from, at).replace(/`\r?\n/gu, " ").replace(/\s+/gu, " ").trim();
}
/** The statement's text after a position, to its line's end. */
const contextAfter = (text: string, at: number): string => text.slice(at, (text.indexOf("\n", at) + 1 || text.length + 1) - 1).trim();

function walk(dir: string, found: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, found);
    else if (/\.psm?1$/iu.test(entry.name)) found.push(full);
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
const CATALOG = /^(?:sys|information_schema)\./u;
function classOf(raw: string, parts: string[], created: Map<string, Array<{ file: string; kind: string }>>): string {
  if (/^[#@]/u.test(parts.at(-1) ?? "")) return "temporary";
  if (created.has(keyOf(parts))) return "created in the scan";
  // A one-part name binds to `dbo` only; say so when another schema of the scan creates it.
  if (parts.length === 1 && [...created.keys()].some((key) => key.endsWith(`.${parts[0].toLowerCase()}`))) return "created in the scan in another schema";
  const written = raw.toLowerCase().replace(/[[\]"]/gu, "");
  if (CATALOG.test(keyOf(parts)) || /^(?:msdb|master|tempdb|model)\./u.test(written) || /^(?:sp|xp|fn)_/u.test(parts.at(-1) ?? "") || /^sys/u.test(parts.at(-1) ?? "")) return "the engine's catalog or a server's own";
  return "not created in the scan";
}

const result: Record<string, unknown> = {};
for (const pair of pairs) {
  const [name, checkout] = pair.split("=");
  const read = await readScan(new Uint8Array(fs.readFileSync(path.join(runs, name, "scan.fpk"))));
  if (!read.ok) throw new Error(`${name}: ${read.reason}`);
  const created = new Map<string, Array<{ file: string; kind: string }>>();
  const files = new Set<string>();
  for (const file of read.value.files) {
    files.add(file.codePath.toLowerCase());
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
    const writesStoredProcedure = /StoredProcedure\b/u.test(text);
    const scanned = drawn.has(relative);
    const lines = drawn.get(relative) ?? new Set<string>();
    for (const s of strings(text)) {
      const before = contextBefore(text, s.start);
      const after = contextAfter(text, s.end);
      const base = { file: relative, line: s.line, before: before.slice(-160), value: s.value.replace(new RegExp(HOLE, "gu"), "$…").slice(0, 160), after: after.slice(0, 80), holes: s.holes, scanned };
      const trimmed = s.value.trim();
      // A path to a `.sql` file.
      if (/\.sql$/iu.test(trimmed) && !/\s/u.test(trimmed.replace(/ /gu, "_").replace(new RegExp(HOLE, "gu"), "x")) || /\.sql$/iu.test(trimmed) && /[\\/]/u.test(trimmed)) {
        const leaf = trimmed.split(/[\\/]/u).pop()!.toLowerCase();
        const candidates = [...files].filter((file) => file.endsWith(`/${leaf}`) || file === leaf);
        // Where a `.sql` file is run: handed to `-InputFile` or `sqlcmd -i`, directly or through a `Join-Path` written there.
        const position = /(?:-InputFile|\bsqlcmd(?:\.exe)?\b.*\s-i)\s*:?\s*(?:\(\s*Join-Path\s+\S+\s*(?:-ChildPath\s*)?)?$/iu.test(before) ? "run: -InputFile or sqlcmd -i" : "elsewhere";
        // A path the text alone fixes: no hole, or only `$PSScriptRoot` (the script's own folder) at its start.
        const rootOnly = /^\$PSScriptRoot\b|^\$\{PSScriptRoot\}|^\$\(\s*\$PSScriptRoot\s*\)/iu.test(text.slice(s.start + 1, s.start + 30)) && s.value.split(HOLE).length === 2 && s.value.startsWith(HOLE);
        places.push({ ...base, form: "a .sql path", position, names: [trimmed], class: s.holes && !rootOnly ? "path with a hole" : candidates.length > 0 ? "fixed; a file of the scan has its leaf" : "fixed; no file of the scan has its leaf", drawnToday: candidates.some((file) => [...lines].some((line) => line.toLowerCase() === file)) });
        continue;
      }
      // A string of SQL with a verb.
      if (SQL_VERB.test(s.value)) {
        for (const reference of readSql(s.value).references) {
          if (reference.raw.includes(HOLE)) { places.push({ ...base, form: "SQL with a verb", names: [reference.raw.replace(new RegExp(HOLE, "gu"), "$…")], class: "a name a hole touches", drawnToday: false }); continue; }
          const parts = reference.name.parts;
          const cls = classOf(reference.raw, parts, created);
          const targets = created.get(keyOf(parts)) ?? [];
          places.push({ ...base, form: "SQL with a verb", names: [reference.raw], verb: reference.verb, class: cls, drawnToday: targets.some((t) => lines.has(`${t.file}#${keyOf(parts)}`)) });
        }
        continue;
      }
      // A bare name.
      if (!s.holes && BARE_NAME.test(trimmed)) {
        const parts = sqlObjectName(trimmed).parts;
        const targets = created.get(keyOf(parts));
        const position = /\.CommandText\s*=\s*$/iu.test(before) ? "CommandText =" : /-(?:Query|InputQuery)\s*$/iu.test(before) ? "-Query" : /New-Object\s+(?:-TypeName\s+)?(?:System\.Data\.SqlClient\.|Microsoft\.Data\.SqlClient\.)?SqlCommand\s*(?:-ArgumentList\s*)?\(?\s*$|SqlCommand\]::new\(\s*$/iu.test(before) ? "new SqlCommand" : /-(?:StoredProcedure|Procedure|ProcedureName|Table|View|Name|Object)\s*$/iu.test(before) ? "a dbatools or SMO parameter" : /\.(?:StoredProcedures|Tables|Views)\s*\[\s*$/iu.test(before) ? "an SMO collection's index" : "elsewhere";
        if (targets || position === "CommandText =" || position === "-Query" || position === "new SqlCommand") {
          places.push({ ...base, form: "a bare name", position, names: [trimmed], class: targets ? "created in the scan" : "not created in the scan", writesStoredProcedure, drawnToday: (targets ?? []).some((t) => lines.has(`${t.file}#${keyOf(parts)}`)) });
        }
      }
    }
    // A `.sql` file or a command's text named by a run-time value.
    for (const match of text.matchAll(/(-InputFile|\bsqlcmd(?:\.exe)?\b[^\n]*?\s-i)\s+(\$[\w:.()]+|\(\s*Join-Path[^)]*\))/giu)) {
      const line = text.slice(0, match.index).split("\n").length;
      places.push({ file: relative, line, form: "a .sql file by a run-time path", names: [match[2].slice(0, 80)], class: "unknowable from the text", before: match[1], value: "", after: "", holes: true, scanned, drawnToday: false });
    }
    for (const match of text.matchAll(/\.CommandText\s*=\s*(\$[\w:.]+)/giu)) {
      const line = text.slice(0, match.index).split("\n").length;
      places.push({ file: relative, line, form: "CommandText by a run-time value", names: [match[1]], class: "unknowable from the text", writesStoredProcedure, before: "", value: "", after: "", holes: true, scanned, drawnToday: false });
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
