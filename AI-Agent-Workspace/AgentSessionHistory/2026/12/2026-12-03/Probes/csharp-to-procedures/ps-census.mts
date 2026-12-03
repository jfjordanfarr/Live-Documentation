// Section 13's census of PowerShell: every string a PowerShell script holds that names a procedure, table or view the
// scan holds, whole (a bare name) or inside a string of SQL with a verb, by the position it stands in, with what the
// PowerShell reader draws from that script to the object's file today. Strings are found by a lexer of PowerShell's
// quoting ('…' with '' doubled, "…" with `" escaped, and both here-strings), comments skipped; not by the reader.
// Usage: npx tsx ps-census.mts <cache with the checkouts> <runs folder> <out.json> <corpus>...
import fs from "node:fs";
import path from "node:path";
import { readScan } from "@live-documentation/stored-form";

const [cache, runs, out, ...corpora] = process.argv.slice(2);
const SQL_VERB = /\b(?:EXEC(?:UTE)?|INSERT\s+INTO|DELETE\s+FROM|UPDATE|FROM|JOIN|MERGE\s+INTO|TRUNCATE\s+TABLE)\s+((?:\[[^\]]+\]|[A-Za-z_#@][\w$#@]*)(?:\s*\.\s*(?:\[[^\]]+\]|[A-Za-z_#@][\w$#@]*)){0,3})/giu;
const NAME = /^(?:(\[[^\]]+\]|[A-Za-z_@#][\w@#$]*)\s*\.\s*)?(\[[^\]]+\]|[A-Za-z_@#][\w@#$]*)$/u;
const bare = (part: string) => part.replace(/^\[|\]$/gu, "").toLowerCase();
const keyOf = (text: string): string | undefined => {
  const parts = text.split(".").map((part) => bare(part.trim()));
  return parts.length >= 2 ? parts.slice(-2).join(".") : `dbo.${parts[0]}`;
};

/** PowerShell's strings in a file, with their line and the text before them on that line; comments are skipped. */
function strings(text: string): Array<{ value: string; line: number; before: string }> {
  const found: Array<{ value: string; line: number; before: string }> = [];
  let i = 0;
  let line = 1;
  let lineStart = 0;
  const push = (value: string, start: number, startLine: number, startOfLine: number) => found.push({ value, line: startLine, before: text.slice(startOfLine, start) });
  while (i < text.length) {
    const c = text[i];
    if (c === "\n") { line++; i++; lineStart = i; continue; }
    if (c === "<" && text[i + 1] === "#") { const end = text.indexOf("#>", i + 2); const stop = end < 0 ? text.length : end + 2; for (let k = i; k < stop; k++) if (text[k] === "\n") { line++; lineStart = k + 1; } i = stop; continue; }
    if (c === "#") { while (i < text.length && text[i] !== "\n") i++; continue; }
    if (c === "@" && (text[i + 1] === "\"" || text[i + 1] === "'") && (text[i + 2] === "\n" || text[i + 2] === "\r")) {
      const quote = text[i + 1];
      const close = text.indexOf(`\n${quote}@`, i + 2);
      const stop = close < 0 ? text.length : close + 3;
      const startLine = line, startOfLine = lineStart, start = i;
      const value = text.slice(text.indexOf("\n", i) + 1, close < 0 ? text.length : close);
      for (let k = i; k < stop; k++) if (text[k] === "\n") { line++; lineStart = k + 1; }
      push(value, start, startLine, startOfLine);
      i = stop;
      continue;
    }
    if (c === "'" || c === "\"") {
      const start = i, startLine = line, startOfLine = lineStart;
      let value = "";
      i++;
      while (i < text.length) {
        const d = text[i];
        if (d === "\n") { line++; lineStart = i + 1; }
        if (c === "\"" && d === "`") { value += text[i + 1] ?? ""; i += 2; continue; }
        if (d === c) { if (text[i + 1] === c) { value += c; i += 2; continue; } i++; break; }
        value += d;
        i++;
      }
      push(value, start, startLine, startOfLine);
      continue;
    }
    i++;
  }
  return found;
}

/** Where a string stands, by the text before it on its line. */
function position(before: string): string {
  const b = before.trimEnd();
  if (/-StoredProcedure(?:Name)?\s*$|-ProcedureName\s*$|-Procedure\s*$/iu.test(b)) return "a procedure parameter (-StoredProcedure, -ProcedureName)";
  if (/\.CommandText\s*=\s*$/iu.test(b)) return "$cmd.CommandText = …";
  if (/-Query\s*$|-InputQuery\s*$/iu.test(b)) return "-Query of a command (Invoke-Sqlcmd, Invoke-DbaQuery, …)";
  if (/New-Object\s+(?:System\.Data\.SqlClient\.)?SqlCommand\s*(?:-ArgumentList\s*)?\(?\s*$|\[System\.Data\.SqlClient\.SqlCommand\]::new\(\s*$/iu.test(b)) return "new SqlCommand(…)";
  if (/^\s*\$[\w:]+\s*=\s*$/u.test(b)) return "assigned to a variable ($x = …)";
  if (/-\w+\s*$/u.test(b)) return "another parameter (-Name …)";
  if (/,\s*$|\(\s*$/u.test(b)) return "an argument in a list or call";
  return "elsewhere";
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
const walk = (dir: string, found: string[] = []): string[] => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === ".live-documentation") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, found);
    else if (/\.ps[dm]?1$/iu.test(entry.name)) found.push(full);
  }
  return found;
};

const result: Record<string, unknown> = {};
for (const corpus of corpora) {
  const read = await readScan(new Uint8Array(fs.readFileSync(path.join(runs, corpus, "scan.fpk"))));
  if (!read.ok) throw new Error(read.reason);
  const objects = new Map<string, Array<{ file: string; kind: string }>>();
  for (const file of read.value.files) {
    for (const symbol of file.symbols) {
      if (!["procedure", "table", "view", "sql-function"].includes(symbol.kind)) continue;
      const key = keyOf(symbol.name.replace(/ \(procedure overload \d+\)$/u, ""));
      if (key) objects.set(key, [...(objects.get(key) ?? []), { file: file.codePath, kind: symbol.kind }]);
    }
  }
  const drawn = new Map<string, Set<string>>();
  for (const file of read.value.files) drawn.set(file.codePath, new Set(file.dependencies.filter((d) => d.link).map((d) => resolveLink(file.codePath, d.link!))));
  const places: Array<{ file: string; line: number; form: string; position: string; name: string; kinds: string[]; drawnToday: boolean; text: string }> = [];
  const checkout = path.join(cache, corpus);
  for (const full of walk(checkout)) {
    const relative = path.relative(checkout, full).split(path.sep).join("/");
    let text = fs.readFileSync(full, "utf8");
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
    for (const s of strings(text)) {
      const names: Array<{ name: string; form: string }> = [];
      const trimmed = s.value.trim();
      if (NAME.test(trimmed)) names.push({ name: trimmed, form: "a bare name" });
      else for (const m of s.value.matchAll(SQL_VERB)) names.push({ name: m[1], form: "inside SQL with a verb" });
      for (const { name, form } of names) {
        const key = keyOf(name);
        const hits = key ? objects.get(key) : undefined;
        if (!hits) continue;
        places.push({ file: relative, line: s.line, form, position: position(s.before), name, kinds: [...new Set(hits.map((h) => h.kind))], drawnToday: hits.some((h) => drawn.get(relative)?.has(h.file)), text: `${s.before.trim()} ${JSON.stringify(s.value.slice(0, 80))}` });
      }
    }
  }
  const table: Record<string, { count: number; drawnToday: number; examples: string[] }> = {};
  for (const p of places) {
    const key = `${p.form} | ${p.position} | ${p.kinds.join("/")}`;
    const row = (table[key] ??= { count: 0, drawnToday: 0, examples: [] });
    row.count++;
    if (p.drawnToday) row.drawnToday++;
    if (row.examples.length < 3) row.examples.push(`${p.file}:${p.line} ${p.text}`);
  }
  result[corpus] = { places: places.length, table, all: places };
  console.log(corpus, places.length, JSON.stringify(Object.fromEntries(Object.entries(table).map(([k, v]) => [k, `${v.count} (${v.drawnToday} drawn)`]))));
}
fs.writeFileSync(out, JSON.stringify(result, null, 1));
