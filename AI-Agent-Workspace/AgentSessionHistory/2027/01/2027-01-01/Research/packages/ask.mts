// Where a manifest says that one package uses another, does any file of the one use a file of the other?
import * as fs from "node:fs";
import { graphOf, readScan } from "/workspaces/Live-Documentation/packages/stored-form/src/storedForm.ts";
const MAN = /(^|\/)(package\.json|Cargo\.toml|[^/]+\.(?:csproj|vbproj|fsproj)|go\.mod|pom\.xml|pyproject\.toml|build\.gradle(?:\.kts)?|composer\.json|[^/]+\.gemspec|[^/]+\.psd1)$/u;
for (const file of process.argv.slice(2)) {
  const read = await readScan(new Uint8Array(fs.readFileSync(file))); if (!read.ok) { console.log(file, read.reason); continue; }
  const g = graphOf(read.value), ids = Object.keys(g.files), mans = ids.filter(id => MAN.test(id));
  const dir = (id: string) => id.includes("/") ? id.slice(0, id.lastIndexOf("/")) : "";
  const dirs = new Map(mans.map(m => [dir(m), m]));
  const owner = (id: string): string | undefined => { for (let d = dir(id); ; d = dir(d)) { if (dirs.has(d)) return dirs.get(d); if (d === "") return undefined; } };
  const own = new Map(ids.map(id => [id, owner(id)]));
  const uses = new Map<string, number>(); const code = new Map<string, number>();
  for (const id of ids) { const a = own.get(id); if (!a || MAN.test(id)) continue; code.set(a, (code.get(a) ?? 0) + 1); for (const t of g.files[id].outbound) { const b = own.get(t); if (b && b !== a && !MAN.test(t)) uses.set(`${a}|${b}`, (uses.get(`${a}|${b}`) ?? 0) + 1); } }
  const none: string[] = []; let all = 0;
  for (const m of mans) for (const t of g.files[m].outbound) if (MAN.test(t) && dir(t) !== dir(m) && code.get(m) && code.get(t)) { all++; if (!uses.has(`${m}|${t}`)) none.push(`${m} -> ${t}`); }
  console.log(`\n${file.split("/").slice(-3)[0]}: ${mans.length} manifests, ${all} uses between packages, ${none.length} with no file behind them`); for (const n of none.slice(0, 40)) console.log("  " + n);
}
