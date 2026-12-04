// The census of files a tree-sitter grammar reads, for the question "which files could the reader not read?" (README.md
// beside this). For every file of a tree-sitter language in each corpus of the standing run and in this repository's
// samples: whether its tree holds an error, whether the root itself is one, how much of its text lies under an error;
// what a plain-text count of its declarations finds (`declaredInText`, which shares nothing with the parser); what the
// reader drew for it in the corpus's scan (its stored form, the standing run's own output); and, for C#, what the
// compiler's own parser says (`roslyn-declarations.cs`, its JSON lines given with --roslyn).
//
// Usage (from the repository root):
//   npx tsx --tsconfig ./tsconfig.base.json <this folder>/census.mts --cache <cache> [--roslyn <roslyn.jsonl>] [--grammar c-sharp=<wasm>] > census.json
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = process.cwd();
const imp = (relative: string) => import(pathToFileURL(path.join(REPO, relative)).href);
const { registerNodeGrammars, NODE_GRAMMAR_HOST } = await imp("packages/engine/src/tooling/nodeGrammars.ts");
const { setGrammarHost, readTree, unreadLines } = await imp("packages/engine/src/live-docs/adapters/treeSitter.ts");
const { decodeSourceText } = await imp("packages/engine/src/tooling/sourceText.ts");
const { readScan } = await imp("packages/stored-form/src/storedForm.ts");
const { declaredInText, languageOf } = await imp("scripts/oracle/declarations.ts");

const args = process.argv.slice(2);
const option = (name: string): string | undefined => { const at = args.indexOf(name); return at >= 0 ? args[at + 1] : undefined; };
const cache = option("--cache")!;
const roslynFile = option("--roslyn");
// --languages csharp,java reads only those; --corpora a,b only those (the samples are named `samples`).
const languages = option("--languages")?.split(",");
const corpora = option("--corpora")?.split(",");
// --files <census.json> reads again only the files an earlier census found an error in.
const onlyFiles = option("--files") ? new Set((JSON.parse(fs.readFileSync(option("--files")!, "utf8")) as any[]).filter((row) => row.hasError).map((row) => `${row.corpus}\u0000${row.path}`)) : undefined;
// A grammar of another build, to measure a candidate: --grammar c-sharp=/path/to/tree-sitter-c-sharp.wasm.
const overrides = new Map(args.flatMap((value, at) => (args[at - 1] === "--grammar" ? [value.split("=") as [string, string]] : [])));
if (overrides.size > 0) {
  setGrammarHost({ runtime: NODE_GRAMMAR_HOST.runtime, grammar: (name: string) => (overrides.has(name) ? fs.promises.readFile(overrides.get(name)!) : NODE_GRAMMAR_HOST.grammar(name)) });
} else {
  registerNodeGrammars();
}

const GRAMMAR: Record<string, string> = { csharp: "c-sharp", java: "java", go: "go", rust: "rust", cpp: "cpp", powershell: "powershell", python: "python", ruby: "ruby" };
const SKIPPED_FOLDERS = new Set([".git", "node_modules", "bin", "obj"]);

const roslyn = new Map<string, { errors: number; first: string | null; types: number }>();
if (roslynFile) {
  for (const line of fs.readFileSync(roslynFile, "utf8").split("\n")) {
    if (line.trim() === "") continue;
    const row = JSON.parse(line);
    roslyn.set(path.join(row.folder, row.path), row);
  }
}

function* walk(folder: string): Generator<string> {
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIPPED_FOLDERS.has(entry.name)) yield* walk(path.join(folder, entry.name));
    } else if (entry.isFile()) {
      yield path.join(folder, entry.name);
    }
  }
}

/** The tree's account of the text: whether the root is an error, how many UTF-16 units lie under an outermost error, the first error's line. */
function treeAccount(root: any): { rootError: boolean; hasError: boolean; errors: number; errorUnits: number; missing: number; firstErrorLine?: number; firstErrorText?: string } {
  let errorUnits = 0;
  let missing = 0;
  let firstErrorLine: number | undefined;
  let firstErrorText: string | undefined;
  let errors = 0;
  const cursor = root.walk();
  try {
    for (;;) {
      const node = cursor.currentNode;
      if (node.type === "ERROR") {
        errorUnits += node.endIndex - node.startIndex;
        errors += 1;
        if (firstErrorLine === undefined) {
          firstErrorLine = node.startPosition.row + 1;
          // The error's first child that is itself an error or a leaf, where the parser lost its way.
          firstErrorText = node.text.slice(0, 100).replace(/\s+/gu, " ");
        }
      } else {
        if (node.isMissing) {
          missing += 1;
          if (firstErrorLine === undefined) { firstErrorLine = node.startPosition.row + 1; firstErrorText = `MISSING ${node.type}`; }
        }
        if (cursor.gotoFirstChild()) continue;
      }
      while (!cursor.gotoNextSibling()) {
        if (!cursor.gotoParent()) return { rootError: root.type === "ERROR", hasError: root.hasError, errors, errorUnits, missing, ...(firstErrorLine !== undefined ? { firstErrorLine, firstErrorText } : {}) };
      }
    }
  } finally {
    cursor.delete();
  }
}

const list = JSON.parse(fs.readFileSync(path.join(REPO, "scripts/real-repositories/corpora.json"), "utf8"));
const roots: Array<{ name: string; folder: string; scan?: string }> = list.corpora.map((corpus: any) => ({
  name: corpus.name,
  folder: corpus.path ? path.join(cache, corpus.name, ...corpus.path.split("/")) : path.join(cache, corpus.name),
  scan: path.join(cache, "runs", corpus.name, "scan.fpk")
}));
roots.push({ name: "samples", folder: path.join(REPO, "tests/integration") });

const rows: any[] = [];
for (const { name, folder, scan } of roots) {
  if (corpora !== undefined && !corpora.includes(name)) continue;
  if (!fs.existsSync(folder)) { console.error(`${name}: no folder at ${folder}`); continue; }
  const drawn = new Map<string, Array<{ kind: string }>>();
  if (scan && fs.existsSync(scan)) {
    const read = await readScan(new Uint8Array(fs.readFileSync(scan)));
    if (read.ok) for (const file of read.value.files) drawn.set(file.codePath, file.symbols);
  }
  let count = 0;
  for (const absolute of walk(folder)) {
    const language = languageOf(absolute);
    if (!language || (languages !== undefined && !languages.includes(language))) continue;
    const relative = path.relative(folder, absolute).split(path.sep).join("/");
    if (onlyFiles !== undefined && !onlyFiles.has(`${name}\u0000${relative}`)) continue;
    let text: string;
    const reading = decodeSourceText(new Uint8Array(fs.readFileSync(absolute)));
    if (reading.encoding === "unread") continue;
    text = reading.text;
    const started = performance.now();
    const account = await readTree(GRAMMAR[language], text, (root: any) => ({ ...treeAccount(root), runs: unreadLines(root) }));
    const lines = text.split(/\r\n?|\n/u);
    const unread = account.runs.reduce((sum: number, run: { from: number; to: number }) => sum + run.to - run.from + 1, 0);
    const firstUnread = account.runs.length > 0 ? lines[account.runs[0].from - 1]?.trim().slice(0, 100) : undefined;
    const parseMs = performance.now() - started;
    const symbols = drawn.get(relative);
    const compiler = roslyn.get(fs.realpathSync(absolute));
    rows.push({
      corpus: name, path: relative, language, units: text.length, parseMs: Math.round(parseMs * 10) / 10,
      ...account, lines: lines.length, unread, ...(firstUnread !== undefined ? { firstUnread } : {}),
      declaredInText: declaredInText(language, text).length,
      ...(symbols !== undefined ? { drawn: symbols.length } : {}),
      ...(compiler !== undefined ? { roslynErrors: compiler.errors, roslynTypes: compiler.types, roslynFirst: compiler.first } : {})
    });
    count += 1;
  }
  console.error(`${name}: ${count} files`);
}
process.stdout.write(`${JSON.stringify(rows)}\n`);
