/**
 * The product's own reading of every `HintPath` of a scanned folder (`projectReach(...).assemblyReferencesOf`): how many
 * are joined to one project, said as left unlinked, or left as a vendor's, for comparison with hintpaths.mjs, the
 * plain-text census that does not use the product.
 *
 *   npx tsx --tsconfig ./tsconfig.base.json reach-census.mts <folder>
 *
 * 2026-12-04, builder bin. Run from the repository root.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = path.resolve(import.meta.dirname, "../../../../../../..");
const { projectReach } = await import(pathToFileURL(path.join(REPO, "packages/engine/src/live-docs/adapters/dotnetProjects.ts")).href);
// A reader called with no run reads the disk through the Node host, as the generator registers it.
const { registerNodeDiskFallback } = await import(pathToFileURL(path.join(REPO, "packages/engine/src/tooling/nodeHost.ts")).href);
registerNodeDiskFallback();

const root = path.resolve(process.argv[2]);
const files = new Set<string>();
(function walk(dir: string): void {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile()) files.add(path.relative(root, full).split(path.sep).join("/"));
  }
})(root);

const reach = await projectReach(root, files);
const tally = { references: 0, joined: 0, said: 0, vendor: 0 };
for (const projectFile of [...files].filter((file) => /\.(?:cs|vb|fs)proj$/iu.test(file))) {
  for (const reference of reach.assemblyReferencesOf(projectFile)) {
    tally.references += 1;
    if (reference.project !== undefined) tally.joined += 1;
    else if (reference.namesakes !== undefined) tally.said += 1;
    else tally.vendor += 1;
  }
}
console.log(JSON.stringify({ folder: path.basename(root), ...tally }));
