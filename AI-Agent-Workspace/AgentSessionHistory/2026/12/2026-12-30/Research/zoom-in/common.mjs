// For every file: the members of its 2D map (itself, what it uses, what uses it) and the innermost folder that holds them all.
import fs from "node:fs";
const d = JSON.parse(fs.readFileSync(process.argv[2], "utf8")), F = d.files, by = F.map(() => new Set());
F.forEach((f, i) => f[4].forEach(j => { by[i].add(j); by[j].add(i); }));
const common = paths => { const p = paths.map(x => x.split("/").slice(0, -1)); let n = 0; while (p.every(q => q.length > n && q[n] === p[0][n])) n++; return p[0].slice(0, n); };
const run = (name, keep) => { const depth = {}, up = {}; let n = 0, alone = 0, sizes = [];
  F.forEach((f, i) => { const m = [...by[i]].filter(j => keep(F[j])); if (!m.length) { alone++; return; } n++; sizes.push(m.length + 1); const c = common([f[0], ...m.map(j => F[j][0])]).length, own = f[0].split("/").length - 1; depth[c] = (depth[c] ?? 0) + 1; up[own - c] = (up[own - c] ?? 0) + 1; });
  sizes.sort((a, b) => a - b); console.log(name, "| files with neighbours", n, "alone", alone, "| depth of the common folder", JSON.stringify(depth), "| folders above the file's own", JSON.stringify(up), "| members median", sizes[n >> 1], "p90", sizes[Math.floor(n * .9)], "max", sizes.at(-1)); };
run("all", () => true); run("without documents", f => f[1] !== "document"); run("without documents and tests", f => f[1] !== "document" && f[1] !== "test");
