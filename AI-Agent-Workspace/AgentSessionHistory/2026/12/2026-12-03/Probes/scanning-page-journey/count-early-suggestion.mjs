// How much of a folder's listing an early "What these folders hold" would spare (2026-12-03): the folders and files
// that lie inside the folders the suggestion names (a `packages` folder holding a `repositories.config` or NuGet's
// <Id>.<Version> folders; `bin` and `obj` beside a project file), which a walk that had the suggestion taken would never
// enter. The rules are the evidence rules of `proposeLines` (packages/engine/src/tooling/leaveOut.ts), read here from
// disk.
//   node count-early-suggestion.mjs <folder>
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(process.argv[2]);
const PROJECT = /\.(cs|vb|fs)proj$/iu;
const NUGET = /^.+\.\d+(\.\d+){1,3}(-[\w.]+)?$/u;
let folders = 0, files = 0, sparedFolders = 0, sparedFiles = 0;
const count = (dir) => {
  let f = 0, d = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      d++;
      const [cf, cd] = count(path.join(dir, entry.name));
      f += cf;
      d += cd;
    } else f++;
  }
  return [f, d];
};
const walk = (dir) => {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const names = entries.map((e) => e.name);
  for (const entry of entries) {
    if (!entry.isDirectory()) { files++; continue; }
    folders++;
    const full = path.join(dir, entry.name);
    const lower = entry.name.toLowerCase();
    const inside = fs.readdirSync(full);
    const evidence = (lower === "packages" && inside.some((n) => n.toLowerCase() === "repositories.config" || NUGET.test(n)))
      || ((lower === "bin" || lower === "obj") && names.some((n) => PROJECT.test(n)));
    if (evidence) {
      // The folder itself is listed (its name is what the suggestion reads); nothing inside it would be.
      const [f, d] = count(full);
      sparedFiles += f;
      sparedFolders += d;
      folders += d;
      files += f;
      continue;
    }
    walk(full);
  }
};
walk(root);
console.log(JSON.stringify({ folders: folders + 1, files, sparedFolders, sparedFiles, share: Math.round((sparedFolders / (folders + 1)) * 1000) / 10 }));
