/**
 * What reading a page's own `<script>` blocks adds to a folder's map, by the product's own functions: the symbol index
 * built over every file as the generator builds it, then, for every markup file with a block of script, the routes its
 * blocks call (`pageScriptRoutes`), each a line to the file that serves it or a route kept by its name.
 *
 *   npx tsx --tsconfig ./tsconfig.base.json gained.mts <folder>
 *
 * 2026-12-04, builder `scripts`, second milestone. Run from the repository root.
 */
import fs from "node:fs";
import path from "node:path";

import type { WorkspaceFileIndex } from "../../../../../../../packages/engine/src/live-docs/adapters";
import { pageScriptBlocks, pageScriptRoutes } from "../../../../../../../packages/engine/src/live-docs/adapters/scriptBlocks";
import { buildWorkspaceIndexes } from "../../../../../../../packages/engine/src/live-docs/discovery";
import { registerNodeGrammars } from "../../../../../../../packages/engine/src/tooling/nodeGrammars";
import { registerNodeDiskFallback } from "../../../../../../../packages/engine/src/tooling/nodeHost";

registerNodeGrammars();
registerNodeDiskFallback();
const root = path.resolve(process.argv[2]);
const files: string[] = [];
const walk = (dir: string): void => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) { if (![".git", "node_modules", "bin", "obj", "packages"].includes(entry.name)) walk(path.join(dir, entry.name)); continue; }
    files.push(path.relative(root, path.join(dir, entry.name)).split(path.sep).join("/"));
  }
};
walk(root);
const fileIndex: WorkspaceFileIndex = new Set(files);
const { symbols } = await buildWorkspaceIndexes({ targetFiles: files.map((file) => path.join(root, file)), workspaceRoot: root, liveDocsRoot: ".live-documentation/source", docExtension: ".md", fileIndex });
let joined = 0, kept = 0;
for (const file of files.filter((name) => /\.(html?|cshtml|aspx|ascx|master)$/iu.test(name)).sort()) {
  const extension = path.extname(file).toLowerCase();
  const dialect = extension === ".cshtml" ? "razor" : /\.html?$/u.test(extension) ? "html" : "webforms";
  let text = fs.readFileSync(path.join(root, file), "utf8");
  text = text.replace(dialect === "razor" ? /@\*[\s\S]*?\*@/gu : /<%--[\s\S]*?--%>/gu, (comment) => comment.replace(/[^\n]/gu, " "));
  for (const dependency of pageScriptRoutes(pageScriptBlocks(text, dialect, path.join(root, file)), file, fileIndex, symbols)) {
    if (dependency.resolvedPath) joined += 1; else kept += 1;
    console.log(`${dependency.resolvedPath ? "LINE" : "NAME"} ${file} -> ${dependency.resolvedPath ?? dependency.specifier}${dependency.symbols.length ? ` : ${dependency.symbols.join(", ")}` : ""}`);
  }
}
console.log(`lines ${joined}; routes kept by name ${kept}`);
