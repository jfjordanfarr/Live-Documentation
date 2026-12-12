// Check how much script alias resolution changes on past repository trees. Run after npm run build.
const { execFileSync } = require("node:child_process");
const ts = require("typescript");
const { collectRawDependencies, resolveTsDependencies } = require("@live-documentation/engine/live-docs/dependencies");
const { workspaceListing } = require("@live-documentation/engine/tooling/workspaceListing");

async function snapshot(ref) {
  const paths = execFileSync("git", ["ls-tree", "-r", "--name-only", ref, "--", "packages", "scripts", "tests", "tsconfig.json", "tsconfig.base.json", "package.json"], {encoding: "utf8"}).trim().split("\n").filter(path => /\.(?:[mc]?[jt]sx?|json)$/.test(path));
  const packed = execFileSync("git", ["cat-file", "--batch"], {input: paths.map(path => ref + ":" + path + "\n").join(""), maxBuffer: 64 * 1024 * 1024});
  const tree = new Map();
  let offset = 0;
  for (const path of paths) {
    const start = packed.indexOf(10, offset) + 1;
    const end = start + Number(packed.toString("utf8", offset, start).split(" ")[2]);
    if (!Number.isFinite(end)) throw Error(path);
    tree.set("/repo/" + path, packed.toString("utf8", start, end));
    offset = end + 1;
  }
  const files = Object.assign(new Set(paths), workspaceListing("/repo", paths), {
    readingOf: async file => ({encoding: "utf-8", text: tree.get(file)})
  });
  const imports = new Map();
  for (const [file, text] of tree) {
    if (file.endsWith(".json") || !/["'](?:@|~\/|src\/)/.test(text)) continue;
    const syntax = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
    const raw = collectRawDependencies(syntax).filter(row => /^(?:@|~\/|src\/)/.test(row.specifier));
    for (const row of await resolveTsDependencies(raw, file, "/repo", files)) {
      if (row.resolvedPath) imports.set(file.slice(6) + " " + row.specifier, row.resolvedPath);
    }
  }
  return Object.fromEntries(imports);
}
(async () => {
  const results = {};
  for (const ref of process.argv.slice(2)) results[ref] = await snapshot(ref);
  console.log(JSON.stringify(results, null, 2));
})();
