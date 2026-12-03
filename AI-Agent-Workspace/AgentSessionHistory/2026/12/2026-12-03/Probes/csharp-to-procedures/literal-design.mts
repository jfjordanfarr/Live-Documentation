// Section 11's design measured on paper, before any reader changed: a line from a C# file to a procedure only for
// what the text literally holds. A string literal, whole and uncomposed, equal to the name of one procedure the scan
// holds, standing where a command's text is set (the first argument of `new …Command(…)` or `new …DataAdapter(…)`,
// the value given to `CommandText`, the argument written right after `CommandType.StoredProcedure`), in a member whose
// body writes `CommandType.StoredProcedure`. Nothing is folded, followed or resolved.
// It prints, per corpus, every place found with the procedures its name binds to, and the lines (C# file, SQL file,
// procedure) the design draws, beside the lines to procedures of the stored form given.
// Usage: npx tsx literal-design.mts <cache with the checkouts> <runs folder of the rules as built> <out.json> <corpus>...
import fs from "node:fs";
import path from "node:path";
import { readScan } from "@live-documentation/stored-form";

import { readTree, type SyntaxNode } from "../../../../../../../packages/engine/src/live-docs/adapters/treeSitter";
import { registerNodeGrammars } from "../../../../../../../packages/engine/src/tooling/nodeGrammars";

registerNodeGrammars();
const [cache, runs, out, ...corpora] = process.argv.slice(2);

const STORED_PROCEDURE = /^(?:global::)?(?:System\.Data\.)?CommandType\.StoredProcedure$/u;
const MEMBERS = new Set(["method_declaration", "constructor_declaration", "destructor_declaration", "operator_declaration", "conversion_operator_declaration", "property_declaration", "indexer_declaration", "event_declaration", "field_declaration"]);

/** A string literal's value, regular, verbatim or raw; undefined for anything else, an interpolation among them. */
function literal(node: SyntaxNode | null | undefined): string | undefined {
  if (!node) return undefined;
  if (node.type === "string_literal" || node.type === "verbatim_string_literal") {
    const match = /^(@?)"([\s\S]*)"$/u.exec(node.text);
    if (!match) return undefined;
    if (match[1] === "@") return match[2].replace(/""/gu, "\"");
    return match[2].replace(/\\(.)/gu, (_, c: string) => ({ n: "\n", t: "\t", r: "\r", "0": "\0" } as Record<string, string>)[c] ?? c);
  }
  if (node.type === "raw_string_literal") {
    const match = /^("{3,})([\s\S]*?)\1$/u.exec(node.text);
    if (!match) return undefined;
    const body = match[2];
    if (!body.includes("\n")) return body;
    const lines = body.split(/\r?\n/u);
    const indent = /^[ \t]*$/u.test(lines[lines.length - 1]) ? lines[lines.length - 1] : "";
    return lines.slice(1, -1).map((line) => (line.startsWith(indent) ? line.slice(indent.length) : line)).join("\n");
  }
  return undefined;
}

const lastName = (node: SyntaxNode | null): string | undefined => {
  if (!node) return undefined;
  if (node.type === "identifier") return node.text;
  if (node.type === "generic_name") return node.namedChildren.find((child) => child.type === "identifier")?.text;
  if (node.type === "qualified_name" || node.type === "alias_qualified_name") return lastName(node.namedChildren[node.namedChildren.length - 1] ?? null);
  return undefined;
};
const argumentValue = (argument: SyntaxNode): SyntaxNode | null => {
  const named = argument.childForFieldName("name");
  return argument.namedChildren.filter((child) => !(named && child.equals(named)) && child.type !== "modifier").pop() ?? null;
};

interface Place { line: number; form: string; name: string }

function places(root: SyntaxNode): Place[] {
  const found: Place[] = [];
  const members: SyntaxNode[] = [];
  const collect = (node: SyntaxNode): void => {
    if (MEMBERS.has(node.type)) { members.push(node); return; }
    for (const child of node.namedChildren) collect(child);
  };
  collect(root);
  for (const member of members) {
    let writes = false;
    const marks = (node: SyntaxNode): void => {
      if (node.type === "member_access_expression" && STORED_PROCEDURE.test(node.text.replace(/\s+/gu, ""))) writes = true;
      for (const child of node.namedChildren) marks(child);
    };
    marks(member);
    if (!writes) continue;
    const take = (node: SyntaxNode | null, form: string) => {
      const value = literal(node);
      if (value !== undefined && node) found.push({ line: node.startPosition.row + 1, form, name: value });
    };
    const visit = (node: SyntaxNode): void => {
      if (node.type === "object_creation_expression") {
        const type = lastName(node.childForFieldName("type"));
        if (type && /(?:Command|DataAdapter)$/u.test(type)) {
          const first = node.childForFieldName("arguments")?.namedChildren.find((child) => child.type === "argument");
          if (first) take(argumentValue(first), `new ${type}`);
        }
      }
      if (node.type === "assignment_expression" && node.children.some((child) => child.type === "=")) {
        const left = node.childForFieldName("left");
        const named = left?.type === "identifier" ? left.text : left?.type === "member_access_expression" ? left.childForFieldName("name")?.text : undefined;
        if (named === "CommandText") take(node.childForFieldName("right"), "CommandText");
      }
      if (node.type === "argument_list") {
        const args = node.namedChildren.filter((child) => child.type === "argument");
        args.forEach((argument, index) => {
          const value = argumentValue(argument);
          if (value && STORED_PROCEDURE.test(value.text.replace(/\s+/gu, "")) && args[index + 1]) take(argumentValue(args[index + 1]), "after StoredProcedure");
        });
      }
      for (const child of node.namedChildren) visit(child);
    };
    visit(member);
  }
  // The second position (milestone 7): a string constant whose whole value is a literal, wherever it is declared: a
  // `const string` field or local, or a `static readonly string` field. Its form names it, as `constant NAME`.
  const constants = (node: SyntaxNode): void => {
    if (node.type === "field_declaration" || node.type === "local_declaration_statement") {
      const modifiers = node.children.filter((child) => child.type === "modifier" || child.type === "const").map((child) => child.text);
      const isConst = modifiers.includes("const");
      const isStaticReadonly = node.type === "field_declaration" && modifiers.includes("static") && modifiers.includes("readonly");
      const declaration = node.namedChildren.find((child) => child.type === "variable_declaration");
      const type = declaration?.childForFieldName("type")?.text.replace(/\s+/gu, "");
      if ((isConst || isStaticReadonly) && (type === "string" || type === "String" || type === "System.String")) {
        for (const declarator of declaration?.namedChildren.filter((child) => child.type === "variable_declarator") ?? []) {
          const name = declarator.childForFieldName("name")?.text ?? declarator.namedChildren.find((child) => child.type === "identifier")?.text;
          const valueNode = declarator.namedChildren.find((child) => child.type !== "identifier");
          const value = literal(valueNode?.type === "equals_value_clause" ? valueNode.namedChildren[0] : valueNode);
          if (value !== undefined && name) found.push({ line: declarator.startPosition.row + 1, form: `constant ${name}${node.type === "local_declaration_statement" ? " (local)" : isConst ? "" : " (static readonly)"}`, name: value });
        }
      }
    }
    for (const child of node.namedChildren) constants(child);
  };
  constants(root);
  return found;
}

/** The parts of a procedure's name as T-SQL reads it, lowercased: one or two parts, bracketed or bare; undefined otherwise. */
function nameParts(text: string): string[] | undefined {
  const match = /^(?:(\[[^\]]+\]|[A-Za-z_@#][\w@#$]*)\s*\.\s*)?(\[[^\]]+\]|[A-Za-z_@#][\w@#$]*)$/u.exec(text);
  if (!match) return undefined;
  const bare = (part: string) => part.replace(/^\[|\]$/gu, "").toLowerCase();
  return match[1] ? [bare(match[1]), bare(match[2])] : [bare(match[2])];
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
    else if (entry.isFile() && entry.name.toLowerCase().endsWith(".cs")) found.push(full);
  }
  return found;
};

const result: Record<string, unknown> = {};
for (const corpus of corpora) {
  const checkout = path.join(cache, corpus);
  // With no runs folder (`-`), a fixture: its procedures are read from each `.sql` file's `CREATE PROCEDURE`.
  if (runs === "-") {
    const procedures = new Map<string, Set<string>>();
    const sqlFiles = (dir: string, found: string[] = []): string[] => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) sqlFiles(full, found);
        else if (entry.name.toLowerCase().endsWith(".sql")) found.push(full);
      }
      return found;
    };
    for (const full of sqlFiles(checkout)) {
      for (const match of fs.readFileSync(full, "utf8").matchAll(/CREATE\s+(?:OR\s+ALTER\s+)?PROC(?:EDURE)?\s+([\w.[\]]+)/giu)) {
        const parts = nameParts(match[1]);
        if (!parts) continue;
        const key = parts.length === 2 ? parts.join(".") : `dbo.${parts[0]}`;
        procedures.set(key, (procedures.get(key) ?? new Set()).add(`${path.relative(checkout, full).split(path.sep).join("/")}\t${match[1]}`));
      }
    }
    const found: Array<Place & { file: string; binds: string[] }> = [];
    for (const full of walk(checkout)) {
      const relative = path.relative(checkout, full).split(path.sep).join("/");
      let text = fs.readFileSync(full, "utf8");
      if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
      for (const place of await readTree("c-sharp", text, places)) {
        const parts = nameParts(place.name);
        const keys = !parts ? [] : parts.length === 2 ? [parts.join(".")] : [`dbo.${parts[0]}`];
        found.push({ ...place, file: relative, binds: keys.flatMap((key) => [...(procedures.get(key) ?? [])]) });
      }
    }
    result[corpus] = { found: found.filter((place) => place.binds.length > 0), unbound: found.filter((place) => place.binds.length === 0) };
    console.log(corpus, found.filter((place) => place.binds.length > 0).map((place) => `${place.file}:${place.line} ${place.name}`).join("\n"));
    continue;
  }
  const read = await readScan(new Uint8Array(fs.readFileSync(path.join(runs, corpus, "scan.fpk"))));
  if (!read.ok) throw new Error(read.reason);
  // The procedures the scan holds: schema (dbo when none is written) and name, with the files that create each.
  const procedures = new Map<string, Set<string>>();
  const procedureFiles = new Set<string>();
  for (const file of read.value.files) {
    for (const symbol of file.symbols) {
      if (symbol.kind !== "procedure") continue;
      // A procedure created twice in one file is stored as `name (procedure overload 2)`; its name is the bare one.
      const parts = symbol.name.replace(/ \(procedure overload \d+\)$/u, "").split(".").map((part) => part.replace(/^\[|\]$/gu, "").toLowerCase());
      const key = parts.length >= 2 ? `${parts[parts.length - 2]}.${parts[parts.length - 1]}` : `dbo.${parts[0]}`;
      procedures.set(key, (procedures.get(key) ?? new Set()).add(`${file.codePath}\t${symbol.name}`));
      procedureFiles.add(file.codePath);
    }
  }
  // The rules' lines as built: from a C# file to a procedure of a file that creates procedures.
  const built = new Set<string>();
  for (const file of read.value.files) {
    if (!file.codePath.toLowerCase().endsWith(".cs")) continue;
    for (const dependency of file.dependencies) {
      if (!dependency.link) continue;
      const to = resolveLink(file.codePath, dependency.link);
      if (!procedureFiles.has(to)) continue;
      // The procedure is the target's symbol whose anchor the link names.
      const anchor = /#(.+)$/u.exec(dependency.link)?.[1];
      const declared = read.value.files.find((candidate) => candidate.codePath === to);
      const symbol = declared?.symbols.find((candidate) => candidate.kind === "procedure" && candidate.slug === anchor);
      if (symbol) built.add(`${file.codePath}\t${to}\t${symbol.name}`);
    }
  }
  const found: Array<Place & { file: string; binds: string[] }> = [];
  const drawn = new Set<string>();
  for (const full of walk(checkout)) {
    const relative = path.relative(checkout, full).split(path.sep).join("/");
    let text = fs.readFileSync(full, "utf8");
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
    for (const place of await readTree("c-sharp", text, places)) {
      const parts = nameParts(place.name);
      const keys = !parts ? [] : parts.length === 2 ? [`${parts[0]}.${parts[1]}`] : [`dbo.${parts[0]}`];
      const binds = keys.flatMap((key) => [...(procedures.get(key) ?? [])]);
      found.push({ ...place, file: relative, binds });
      if (keys.length === 1 && procedures.has(keys[0])) for (const target of binds) drawn.add(`${relative}\t${target}`);
    }
  }
  const kept = [...built].filter((line) => drawn.has(line));
  result[corpus] = {
    places: found.length,
    placesBinding: found.filter((place) => place.binds.length > 0).length,
    placesBindingSeveralFiles: found.filter((place) => place.binds.length > 1).length,
    lines: drawn.size,
    builtLines: built.size,
    builtLinesKept: kept.length,
    builtLinesLost: [...built].filter((line) => !drawn.has(line)),
    linesNew: [...drawn].filter((line) => !built.has(line)),
    found
  };
  console.log(corpus, JSON.stringify({ places: found.length, binding: found.filter((place) => place.binds.length > 0).length, lines: drawn.size, built: built.size, kept: kept.length }));
}
fs.writeFileSync(out, JSON.stringify(result, null, 1));
