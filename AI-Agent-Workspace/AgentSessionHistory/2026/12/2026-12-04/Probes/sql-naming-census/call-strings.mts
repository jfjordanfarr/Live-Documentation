// For the C# position "a call that also passes CommandType.StoredProcedure": every such call in the C# of each
// checkout, with the plain string literals it is given directly (not inside a nested call, array or object), so that
// a call giving two or more names, where "any plain string of the call" and "its first plain string" would differ,
// can be read by hand. Comments are dropped first; strings are found by a plain lexer of C#'s literals.
// Usage: npx tsx call-strings.mts <out.json> <name>=<checkout>...
import fs from "node:fs";
import path from "node:path";

const [out, ...pairs] = process.argv.slice(2);
const NAME = /^(?:\[[^\]]+\]|[A-Za-z_@#][\w@#$]*)(?:\s*\.\s*(?:\[[^\]]+\]|[A-Za-z_@#][\w@#$]*))?$/u;

function walk(dir: string, found: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules" || entry.name === "bin" || entry.name === "obj") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, found);
    else if (/\.cs$/iu.test(entry.name)) found.push(full);
  }
  return found;
}

/** The text with comments blanked and each string literal replaced by a marker holding its index; the literals. */
function mask(text: string): { masked: string; literals: string[] } {
  const literals: string[] = [];
  let masked = "";
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (c === "/" && text[i + 1] === "/") { while (i < text.length && text[i] !== "\n") i++; continue; }
    if (c === "/" && text[i + 1] === "*") { const end = text.indexOf("*/", i + 2); i = end < 0 ? text.length : end + 2; masked += " "; continue; }
    if (c === "'") { const end = text.indexOf("'", i + (text[i + 1] === "\\" ? 3 : 2)); masked += "'c'"; i = end < 0 ? text.length : end + 1; continue; }
    const prefix = /^(\$*@?\$*)"/u.exec(text.slice(i, i + 5));
    if (prefix && (c === "\"" || c === "@" || c === "$") && !/\w/u.test(text[i - 1] ?? "")) {
      const verbatim = prefix[1].includes("@");
      const interpolated = prefix[1].includes("$");
      i += prefix[0].length;
      let value = "";
      while (i < text.length) {
        const d = text[i];
        if (!verbatim && d === "\\") { value += text[i + 1] ?? ""; i += 2; continue; }
        if (d === "\"") { if (verbatim && text[i + 1] === "\"") { value += "\""; i += 2; continue; } i++; break; }
        value += d; i++;
      }
      literals.push(interpolated ? "\u0000" : value);
      masked += `\u0001${literals.length - 1}\u0001`;
      continue;
    }
    masked += c;
    i++;
  }
  return { masked, literals };
}

const result: Record<string, unknown> = {};
for (const pair of pairs) {
  const [name, checkout] = pair.split("=");
  const calls: Array<{ file: string; line: number; strings: string[] }> = [];
  for (const full of walk(checkout)) {
    const { masked, literals } = mask(fs.readFileSync(full, "utf8"));
    for (const match of masked.matchAll(/CommandType\s*\.\s*StoredProcedure\b/gu)) {
      let depth = 0;
      let open = -1;
      for (let k = match.index! - 1; k >= 0; k--) {
        const c = masked[k];
        if (c === ")" || c === "]" || c === "}") depth++;
        else if (c === "(" || c === "[" || c === "{") { if (depth === 0) { open = k; break; } depth--; }
        else if (c === ";" && depth === 0) break;
      }
      if (open < 0 || masked[open] !== "(") continue;
      // An object creation's arguments count as a call's; an initializer `{ … }` or an indexer is no call.
      let flat = "";
      depth = 0;
      for (let k = open + 1; k < masked.length; k++) {
        const c = masked[k];
        if (c === "(" || c === "[" || c === "{") depth++;
        else if (c === ")" || c === "]" || c === "}") { if (depth === 0) break; depth--; }
        else if (depth === 0) flat += c;
      }
      const strings = [...flat.matchAll(/\u0001(\d+)\u0001/gu)].map((m) => literals[Number(m[1])]).filter((value) => value !== "\u0000");
      calls.push({ file: path.relative(checkout, full).split(path.sep).join("/"), line: masked.slice(0, open).split("\n").length, strings });
    }
  }
  const named = calls.filter((call) => call.strings.filter((value) => NAME.test(value.trim())).length >= 2);
  result[name] = { calls: calls.length, withAPlainName: calls.filter((call) => call.strings.some((value) => NAME.test(value.trim()))).length, withTwoOrMoreNames: named };
  console.log(`${name}: ${calls.length} calls passing CommandType.StoredProcedure; ${named.length} give two or more plain names`);
  for (const call of named.slice(0, 30)) console.log(`  ${call.file}:${call.line} ${JSON.stringify(call.strings)}`);
}
fs.writeFileSync(out, JSON.stringify(result, null, 1));
