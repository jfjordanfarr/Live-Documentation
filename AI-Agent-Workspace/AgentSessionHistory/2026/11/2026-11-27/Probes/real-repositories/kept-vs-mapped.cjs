// Whether the difference between the leave-out preview's kept count and the scan's mapped count is exactly the
// documents and lock files discovery never maps, by the rules as written in packages/engine/src/live-docs/discoveryCore.ts
// (copied here, so that this is a reading of the corpus apart from the tool's), with each corpus's leave-out list applied
// by the `ignore` package. Run from the checkout's root after a run of proof:real-repositories:
//   node AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/real-repositories/kept-vs-mapped.cjs <cache> <real-repositories.json>
const fs = require("node:fs");
const path = require("node:path");
const ignore = require("ignore");

const [cache, tablePath] = process.argv.slice(2);
const table = JSON.parse(fs.readFileSync(tablePath, "utf8"));
const LOCK = new Set(["package-lock.json", "npm-shrinkwrap.json", "devcontainer-lock.json", ".devcontainer-lock.json", "yarn.lock", "pnpm-lock.yaml", "bun.lock", "bun.lockb", "Cargo.lock", "composer.lock", "poetry.lock", "uv.lock", "Pipfile.lock", "Gemfile.lock", "Package.resolved", "packages.lock.json", ".terraform.lock.hcl", "Chart.lock", "pubspec.lock", "go.sum"]);
const DOCUMENT_SUFFIXES = new Set([".md", ".markdown", ".rst", ".adoc", ".asciidoc"]);
const DOCUMENT_NAME = /^(?:readme|licen[cs]e|unlicense|copying|notice|changelog|authors|contributing)(?:[-_][a-z0-9-]+(?:\.[0-9]+)*)?(?:\.txt)?$/iu;
for (const corpus of table.corpora) {
  const root = path.join(cache, corpus.name);
  const list = ignore().add(fs.readFileSync(path.join(cache, "runs", corpus.name, "leave-out.txt"), "utf8"));
  let kept = 0;
  let documents = 0;
  let locks = 0;
  const walk = (folder) => {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      const relative = path.relative(root, path.join(folder, entry.name)).split(path.sep).join("/");
      if (entry.isDirectory()) {
        if (entry.name !== ".git" && !list.ignores(`${relative}/`)) walk(path.join(folder, entry.name));
      } else if (!list.ignores(relative)) {
        kept += 1;
        const dot = entry.name.lastIndexOf(".");
        if (LOCK.has(entry.name)) locks += 1;
        else if ((dot > 0 && DOCUMENT_SUFFIXES.has(entry.name.slice(dot).toLowerCase())) || DOCUMENT_NAME.test(entry.name)) documents += 1;
      }
    }
  };
  walk(root);
  console.log(`${corpus.name}: the preview kept ${corpus.leaveOut.kept}, this walk ${kept}; documents ${documents}, lock files ${locks}; kept less those ${kept - documents - locks}, mapped ${corpus.mapped}`);
}
