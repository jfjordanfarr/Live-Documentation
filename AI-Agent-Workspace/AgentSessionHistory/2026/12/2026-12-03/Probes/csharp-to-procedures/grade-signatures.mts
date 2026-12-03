// Grades every signature type link of the standing run's stored forms, before and after the binding of 2026-12-03,
// by the compiler: `npm run oracle:csharp -- <corpus> --signatures <corpus>.json` binds every type a declaration's
// signature writes, and this script sets each against the link the reader drew before and draws now.
// A place the compiler gives no answer for (a section its fixed symbols leave out, a form it does not list) is counted
// apart, never on either side. A type parameter is no type and is left out. Each undrawn place carries hints for
// judging its cause by hand: how many files of the checkout declare a type of that name, and whether its file has
// `using static` or the checkout a `global using`.
// Usage: npx tsx grade-signatures.mts <runs before> <runs after> <folder of oracle JSON> <cache with the checkouts> <seed> <out.json> <corpus>...
import fs from "node:fs";
import path from "node:path";
import { readScan, type StoredType } from "@live-documentation/stored-form";

const [before, after, oracles, cache, seedText, out, ...corpora] = process.argv.slice(2);

/** The types the C# reader leaves out of a signature's lines (`FRAMEWORK_TYPES` in adapters/csharp.ts). */
const FRAMEWORK_TYPES = new Set([
  "object", "Object", "string", "String", "int", "Int32", "Int64", "long", "short", "Int16", "uint", "ulong", "ushort",
  "float", "Single", "double", "Double", "decimal", "Decimal", "bool", "Boolean", "byte", "Byte", "sbyte", "SByte",
  "char", "Char", "void", "Void", "dynamic", "var",
  "ValueType", "Enum", "Array", "Delegate", "MulticastDelegate", "Type", "Exception",
  "IDisposable", "IAsyncDisposable", "IEnumerable", "IEnumerator", "IComparable", "IEquatable", "ICloneable", "IFormattable", "IConvertible",
  "Task", "ValueTask", "Nullable", "List", "IList", "ICollection", "IReadOnlyList", "IReadOnlyCollection",
  "Dictionary", "IDictionary", "IReadOnlyDictionary", "HashSet", "ISet", "Func", "Action", "EventHandler", "EventArgs",
  "DateTime", "DateTimeOffset", "TimeSpan", "Guid", "Uri", "CancellationToken", "Stream"
]);

interface Binding { from: string; line: number; place: string; written: string; at: number; outcome: string; files: string[] }

function resolveLink(from: string, link: string): string {
  if (link.startsWith("#")) return from;
  const folder = from.includes("/") ? from.slice(0, from.lastIndexOf("/")).split("/") : [];
  for (const segment of decodeURI(link.replace(/#.*$/u, "")).replace(/\.md$/u, "").split("/")) {
    if (segment === "" || segment === ".") continue;
    if (segment === "..") folder.pop();
    else folder.push(segment);
  }
  return folder.join("/");
}

/** Each reference the reader lists, by `file|line|place|name`, with the file its link lands on ("" for none). */
async function references(folder: string): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const read = await readScan(new Uint8Array(fs.readFileSync(path.join(folder, "scan.fpk"))));
  if (!read.ok) throw new Error(read.reason);
  for (const file of read.value.files) {
    if (!file.codePath.toLowerCase().endsWith(".cs")) continue;
    for (const symbol of file.symbols) {
      const line = symbol.source?.line;
      if (line === undefined) continue;
      for (const reference of symbol.references) {
        const lists: Array<[string, StoredType[]]> = "types" in reference
          ? [[reference.role === "Returns" ? "returns" : reference.role === "Constraints" ? "constraint" : "base", reference.types]]
          : reference.parameters.map((parameter) => [parameter.name, parameter.types]);
        for (const [place, types] of lists) {
          for (const type of types) {
            const key = `${file.codePath}|${line}|${place}|${type.name}`;
            if (!map.has(key)) map.set(key, type.link ? resolveLink(file.codePath, type.link) : "");
          }
        }
      }
    }
  }
  return map;
}

function walk(dir: string, found: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "bin" || entry.name === "obj") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, found);
    else if (entry.isFile() && entry.name.toLowerCase().endsWith(".cs")) found.push(full);
  }
  return found;
}

function random(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const sampled = <T>(items: T[], size: number, seed: number): T[] => {
  const next = random(seed);
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [copy[i], copy[j]] = [copy[j], copy[i]]; }
  return copy.slice(0, size);
};

const seed = Number(seedText);
const result: Record<string, unknown> = {};
const pooledUndrawn: string[] = [];
for (const corpus of corpora) {
  const oracle = JSON.parse(fs.readFileSync(path.join(oracles, `${corpus}.json`), "utf8")) as { signatures: Binding[]; projects: Array<{ readBy: string }> };
  // The compiler's answer at each place: the files it binds to, or several candidates'; places written twice in one
  // signature with different answers are said as such.
  const compiler = new Map<string, { files: Set<string>; outcome: string; at: number }>();
  const compiledFiles = new Set<string>();
  for (const binding of oracle.signatures) {
    compiledFiles.add(binding.from);
    const key = `${binding.from}|${binding.line}|${binding.place}|${binding.written}`;
    const seen = compiler.get(key);
    if (seen) { for (const file of binding.files) seen.files.add(file); if (seen.outcome !== binding.outcome) seen.outcome = "mixed"; }
    else compiler.set(key, { files: new Set(binding.files), outcome: binding.outcome, at: binding.at });
  }
  // Hints: which files of the checkout declare a type of each name, and where `using static` and `global using` are.
  const checkout = path.join(cache, corpus);
  const declarers = new Map<string, Set<string>>();
  const usingStatic = new Set<string>();
  let globalUsing = 0;
  for (const full of walk(checkout)) {
    const text = fs.readFileSync(full, "utf8");
    const relative = path.relative(checkout, full).split(path.sep).join("/");
    if (/^\s*using\s+static\s/mu.test(text)) usingStatic.add(relative);
    if (/^\s*global\s+using\s/mu.test(text)) globalUsing++;
    for (const match of text.matchAll(/\b(?:class|interface|struct|enum|delegate\s+[\w.<>,\s[\]?]+?|record)\s+(\w+)/gu)) {
      const set = declarers.get(match[1]) ?? new Set<string>();
      set.add(relative);
      declarers.set(match[1], set);
    }
  }
  const was = await references(path.join(before, corpus));
  const is = await references(path.join(after, corpus));
  const counts = {
    references: is.size,
    // `fileNotCompiled`: no signature of the file is in a section the compiler's symbols compile.
    noAnswer: { total: 0, drawnNow: 0, fileNotCompiled: 0, placeNotCompiled: 0, removed: 0, moved: 0, added: 0, other: 0 },
    typeParameters: 0,
    removed: { total: 0, noWorkspaceType: 0, trueLinkLost: 0, shouldHaveMoved: 0, severalCandidates: 0 },
    moved: { total: 0, nowCompilers: 0, wasCompilersNoLonger: 0, neither: 0 },
    added: { total: 0, compilers: 0, notCompilers: 0 },
    unchanged: { drawn: 0, compilers: 0, falseStillDrawn: 0 },
    undrawnWhereCompilerBinds: 0
  };
  const lists = { trueLinkLost: [] as string[], shouldHaveMoved: [] as string[], movedWrong: [] as string[], addedWrong: [] as string[], falseStillDrawn: [] as string[], undrawn: [] as string[], noAnswerDrawn: [] as string[] };
  for (const [key, now] of is) {
    const answer = compiler.get(key);
    const old = was.get(key) ?? "";
    const [from, , , name] = key.split("|");
    if (!answer) {
      counts.noAnswer.total++;
      if (compiledFiles.has(from)) counts.noAnswer.placeNotCompiled++; else counts.noAnswer.fileNotCompiled++;
      if (now) { counts.noAnswer.drawnNow++; lists.noAnswerDrawn.push(`${key} | now ${now}`); }
      counts.noAnswer[old && !now ? "removed" : old && now && old !== now ? "moved" : !old && now ? "added" : "other"]++;
      continue;
    }
    // A type parameter the reader links is a false link (the second review's first type means): listed.
    if (answer.outcome === "type parameter") { counts.typeParameters++; if (now) lists.falseStillDrawn.push(`${corpus}:${key} | now ${now} | compiler: a type parameter`); continue; }
    const binds = (file: string) => answer.files.has(file);
    const several = answer.outcome !== "bound" && answer.outcome !== "unbound" && answer.files.size > 0;
    const line = `${corpus}:${key} | before ${old || "text"} | now ${now || "text"} | compiler ${answer.outcome}: ${[...answer.files].join(", ") || "no workspace type"}`;
    if (old && !now) {
      counts.removed.total++;
      if (answer.files.size === 0) counts.removed.noWorkspaceType++;
      else if (several) counts.removed.severalCandidates++;
      else if (binds(old)) { counts.removed.trueLinkLost++; lists.trueLinkLost.push(line); }
      else { counts.removed.shouldHaveMoved++; lists.shouldHaveMoved.push(line); }
    } else if (old && now && old !== now) {
      counts.moved.total++;
      if (binds(now)) counts.moved.nowCompilers++;
      else if (binds(old)) { counts.moved.wasCompilersNoLonger++; lists.movedWrong.push(line); }
      else { counts.moved.neither++; lists.movedWrong.push(line); }
    } else if (!old && now) {
      counts.added.total++;
      if (binds(now)) counts.added.compilers++;
      else { counts.added.notCompilers++; lists.addedWrong.push(line); }
    } else if (old && now && old === now) {
      counts.unchanged.drawn++;
      if (binds(now)) counts.unchanged.compilers++;
      else { counts.unchanged.falseStillDrawn++; lists.falseStillDrawn.push(line); }
    } else if (!now && answer.outcome === "bound" && answer.files.size > 0 && !FRAMEWORK_TYPES.has(name)) {
      counts.undrawnWhereCompilerBinds++;
      const named = declarers.get(name);
      lists.undrawn.push(`${line} | hints: ${named?.size ?? 0} files declare ${name}${usingStatic.has(from) ? "; using static" : ""}${globalUsing ? `; ${globalUsing} global using` : ""}${answer.files.has(from) ? "; its own file" : ""}`);
    }
  }
  pooledUndrawn.push(...lists.undrawn);
  result[corpus] = {
    projects: oracle.projects.length, readFromXml: oracle.projects.filter((project) => project.readBy === "xml").length,
    counts,
    trueLinkLost: lists.trueLinkLost,
    shouldHaveMoved: lists.shouldHaveMoved,
    movedWrong: lists.movedWrong,
    addedWrong: lists.addedWrong,
    falseStillDrawn: lists.falseStillDrawn.length > 60 ? { count: lists.falseStillDrawn.length, sample: sampled(lists.falseStillDrawn, 60, seed) } : lists.falseStillDrawn,
    noAnswerDrawn: lists.noAnswerDrawn,
    undrawn: lists.undrawn
  };
  console.log(corpus, JSON.stringify(counts));
}
result.undrawnSample = sampled(pooledUndrawn, 60, seed + 1);
fs.writeFileSync(out, JSON.stringify(result, null, 1));
