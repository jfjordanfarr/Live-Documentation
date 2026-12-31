/**
 * Which file of a C or C++ project uses what another one defines, by the word of the compiler: every source is compiled alone
 * (gcc -c, nothing is linked or run), and its object file names what it lacks and what it defines (nm). A name that one object
 * defines and another lacks is a use. A name that several define, as programs of one repository may, says nothing. Shares nothing with our reader, which it is held against by against-the-linker.mts.
 *
 *   node linker-says.mjs <project folder> <out.json> [folders of sources, comma separated] -- <flags for the compiler>
 */
import { execFile } from "node:child_process"; import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs"; import { tmpdir } from "node:os"; import path from "node:path"; import { promisify } from "node:util";
const run = promisify(execFile), [root, out, folders = "."] = process.argv.slice(2), flags = process.argv.slice(process.argv.indexOf("--") + 1), objects = mkdtempSync(path.join(tmpdir(), "linker-says-")), sources = [];
const walk = at => { for (const entry of readdirSync(path.join(root, at), { withFileTypes: true })) { const inner = path.posix.join(at, entry.name); if (entry.isDirectory() && entry.name !== ".git") walk(inner); else if (/\.(?:c|cc|cpp|cxx)$/iu.test(entry.name)) sources.push(inner); } };
for (const folder of folders.split(",")) walk(folder);
const defines = new Map(), lacks = new Map(), failed = []; let next = 0;
await Promise.all(Array.from({ length: 16 }, async () => { while (next < sources.length) { const i = next++, source = sources[i], object = path.join(objects, `${i}.o`);
  try { await run(/\.c$/iu.test(source) ? "gcc" : "g++", ["-c", "-w", "-O0", ...flags, source, "-o", object], { cwd: root, maxBuffer: 1e8 }); const { stdout } = await run("nm", ["-P", object], { maxBuffer: 1e8 });
    for (const line of stdout.split("\n")) { const [name, kind] = line.split(" "); if (kind === "U") lacks.set(source, [...(lacks.get(source) ?? []), name]); else if (/^[TDBRC]$/u.test(kind)) defines.set(name, [...(defines.get(name) ?? []), source]); }
    if (!lacks.has(source)) lacks.set(source, []); } catch (error) { failed.push([source, String(error.stderr ?? error).split("\n").find(line => /error/u.test(line))]); } } }));
rmSync(objects, { recursive: true, force: true });
const uses = {}; for (const [source, names] of [...lacks].sort()) { uses[source] = {}; for (const name of names) if (defines.get(name)?.length === 1) (uses[source][defines.get(name)[0]] ??= []).push(name); }
writeFileSync(out, JSON.stringify({ compiled: [...lacks.keys()].sort(), failed, uses }, null, 1)); console.log(`${lacks.size} of ${sources.length} compiled; ${Object.values(uses).reduce((sum, to) => sum + Object.keys(to).length, 0)} uses between files`); for (const line of failed.slice(0, 12)) console.log("  not compiled:", ...line);
