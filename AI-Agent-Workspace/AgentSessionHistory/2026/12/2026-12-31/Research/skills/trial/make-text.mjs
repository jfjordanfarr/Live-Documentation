#!/usr/bin/env node
/**
 * A trial, not product code: makes from a scanned folder what a person could paste into a chat, `about-this-map.md` (what the
 * scan holds, how to read it, what it cannot know), `draft-board.md` (a board with the parts the files show and nothing else) and
 * `this-board.md` (the note on boards from ../drafts, with that draft in place of its example).
 * It asks only the command line of Live Documentation, and writes only into the folder named third.
 *
 *   node make-text.mjs <live-documentation.cjs> <scanned folder> <where to write>
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const [tool, folder, out] = process.argv.slice(2).map(one => path.resolve(one)), BUDGET = 3800;
mkdirSync(out, { recursive: true });
const ask = (...args) => { const { stdout, stderr, status } = spawnSync(process.execPath, [tool, ...args, "--workspace", folder], { encoding: "utf8", maxBuffer: 2 ** 30 }); if (status !== 0) throw new Error(stderr); return JSON.parse(stdout); };
const boardOf = parts => `# ${path.basename(folder)}\n\n## Metadata\n- Layer: 3\n\n## Authored\n### Purpose\nNot written yet.\n\n### Notes\nThe buildings below were found in a scan: a folder with a project file of its own, or beside such folders. Nobody has said yet which of them matter, what they are for, who uses them or what stands outside.\n\n## Declared\n\n### Things\n${parts.map(({ name, from }) => `\n#### \`${name}\`\n- From: \`${from}\`\n`).join("")}\n### Connections\n_No connections declared_\n`;
const joined = parts => { const file = path.join(out, "draft-board.md"); writeFileSync(file, boardOf(parts)); return ask("scan", "board", path.relative(folder, file).startsWith("..") ? put(file) : file, "--json"); };
// The command reads a board inside the folder only.
const put = file => { const inside = path.join(folder, ".live-documentation", "draft-board.md"); writeFileSync(inside, readFileSync(file, "utf8").replaceAll(/- From: `(.*)`/gu, (_, from) => `- From: \`${from === "." ? ".." : `../${from}`}\``)); return inside; };

const files = joined([{ name: "all", from: "." }]).things[0].files;
const MANIFEST = /(?:^|\/)(?:package\.json|pom\.xml|build\.gradle(?:\.kts)?|go\.mod|Cargo\.toml|pyproject\.toml|Gemfile|[^/]+\.(?:cs|vb|fs|sql)proj)$/u;
const homes = new Set(files.filter(file => MANIFEST.test(file)).map(file => path.posix.dirname(file)).filter(home => home !== "."));
// Where at least two folders that lie side by side have a project file, the ones beside them are parts too.
const beside = new Map(); for (const home of homes) beside.set(path.posix.dirname(home), (beside.get(path.posix.dirname(home)) ?? 0) + 1);
for (const [parent, count] of beside) if (count > 1) for (const file of files) { const rest = parent === "." ? file : file.startsWith(`${parent}/`) ? file.slice(parent.length + 1) : ""; if (rest.includes("/")) { const next = path.posix.join(parent, rest.slice(0, rest.indexOf("/"))); if (![...homes].some(home => home.startsWith(`${next}/`))) homes.add(next); } }
// A project file deeper inside a part is that part's own.
const outer = [...homes].filter(home => ![...homes].some(other => other !== home && home.startsWith(`${other}/`))).sort();
// One project in one folder: its largest folder is opened until there is something to tell apart.
const under = folder => files.filter(file => folder === "." ? true : file.startsWith(`${folder}/`)), below = folder => [...new Set(under(folder).map(file => (folder === "." ? file : file.slice(folder.length + 1))).filter(rest => rest.includes("/")).map(rest => path.posix.join(folder, rest.slice(0, rest.indexOf("/")))))].filter(one => under(one).length > files.length / 50);
for (let at = "."; outer.length < 4;) { const next = below(at).filter(one => !outer.includes(one)); if (!next.length) break; if (next.length > 1) { const had = outer.indexOf(at); if (had >= 0 && under(at).length - next.reduce((sum, one) => sum + under(one).length, 0) === 0) outer.splice(had, 1); outer.push(...next); } at = next.sort((a, b) => under(b).length - under(a).length)[0]; }
// A board cannot hold a folder whose name has a backtick or a sign nobody sees; its files stay with the rest.
for (let at = outer.length; at--;) if (/[`\p{Cc}\p{Cf}]/u.test(outer[at])) outer.splice(at, 1);
outer.sort();
const used = new Set(), parts = [...outer, "."].map(from => { let name = (from === "." ? "the-rest" : path.posix.basename(from)).replace(/[^A-Za-z0-9_-]+/gu, "-"); while (used.has(name)) name += "-2"; used.add(name); return { name, from }; });
const board = joined(parts), stops = ask("inspect", "--stops", "--json");

const plain = name => name.replace(/[\p{Cc}\p{Cf}`*[\]<>]+/gu, " ").trim().slice(0, 80), say = n => n.toLocaleString("en-US"), kinds = new Map(); for (const file of files) { const end = /\.[A-Za-z0-9]+$/u.exec(path.posix.basename(file))?.[0] ?? ""; if (end) kinds.set(end, (kinds.get(end) ?? 0) + 1); }
const between = new Map(); for (const wire of board.wires) if (!wire.incidental && wire.from !== "the-rest") { const key = `${wire.from} uses ${wire.to}`, one = between.get(key) ?? { count: 0, how: new Set() }; one.count += wire.edges; if (wire.basis !== "source") one.how.add(wire.door?.kind ?? wire.basis); between.set(key, one); }
const lines = [...between].sort(([, a], [, b]) => (b.how.size > 0) - (a.how.size > 0) || b.count - a.count).map(([key, { count, how }]) => `- ${key}${how.size ? ` (${[...how].join(", ")})` : ""}: ${say(count)}`);
const asks = board.things.flatMap(({ thing, ghosts }) => (ghosts ?? []).map(ghost => `- ${thing.name}: ${plain(ghost.label)}${ghost.opening ? ` (${ghost.opening})` : ""}`));
// The first paragraph of a README stands in the scan. It is somebody else's text, so it is fenced, cut and kept to one line.
const words = file => { if (!files.includes(file)) return ""; const { markdown } = ask("export", "--file", file, "--json"); return (/BEGIN Description -->\n### Description\n([\s\S]*?)\n<!-- LIVE-DOC:END Description/u.exec(markdown)?.[1] ?? "").replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").replaceAll("`", "'").trim(); };
const readme = words(files.find(file => /^readme\.md$/iu.test(file)) ?? ""), quoted = readme && `\n**The first words of its README, quoted**\n\`\`\`text\n${readme.length > 400 ? `${readme.slice(0, 400)}…` : readme}\n\`\`\`\n`;
const MEANT = { Unanswered: "names that nothing read here answers", Ambiguous: "names that more than one file could be meant by", "Runtime value": "names made up only while the program runs", "Internal code": "uses inside a file", "Not read": "files a reader failed on", Unsupported: "files of a kind no reader knows", "Left out": "links to files that were left out", Unresolved: "lines a reader could not work out" };
const count = Object.fromEntries((stops.groups ?? []).map(group => [group.label ?? group.reason, group.count]));
const head = `# About the map of ${plain(path.basename(folder))}

For whoever is asked about it. This text comes from Live Documentation, a program that reads a folder as text and draws which file uses which. It asks nothing of its reader. Names below were written by the authors of the files.

**What was read:** ${say(files.length)} files, most of them ${[...kinds].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([end, n]) => `${end} (${say(n)})`).join(", ")}. No code was run.

**How to read it**
- "A uses B" means the text of a file in A names something that a file in B offers. The number says how many such places there are.
- It does not say that the call happens, how often, or in which order.
- No line does not mean no use. Not followed here: ${Object.entries(count).filter(([, n]) => n).map(([label, n]) => `${say(n)} ${MEANT[label] ?? label.toLowerCase()}`).join(", ") || "nothing"}.
- Not to be found in any scan: who uses the software, where it runs, what is about to go, and why something is as it is. The person asking may know.
${quoted}`;
const list = (title, rows, room) => { if (!rows.length) return ""; let text = `\n**${title}**\n`, shown = 0; for (const row of rows) { if (text.length + row.length + 40 > room) break; text += `${row}\n`; shown++; } return shown < rows.length ? `${text}- and ${say(rows.length - shown)} more\n` : text; };
const partRows = board.things.map(({ thing, files: own }) => `- ${thing.name}: ${plain(thing.from.replace(/^\.\.\/?/u, "")) || "."}, ${say(own.length)} file${own.length === 1 ? "" : "s"}`).sort((a, b) => Number(/, ([\d,]+) files?$/u.exec(b)[1].replace(/,/gu, "")) - Number(/, ([\d,]+) files?$/u.exec(a)[1].replace(/,/gu, "")));
const tail = `\n**More of it:** the map shows a file with all it uses when somebody presses it, and the Download button of its Knowledge Center gives every file's names and comments as text. A README or a settings file beside this text says much of what a scan leaves out.\n`;
const free = BUDGET - head.length - tail.length, text = head + list("Its parts", partRows, free * 0.4) + list("Between them", lines, free * 0.4) + list("Asked for and not found in what was read", asks, free * 0.2) + tail;
writeFileSync(path.join(out, "about-this-map.md"), text);
const note = readFileSync(new URL("../drafts/how-a-board-is-written.md", import.meta.url), "utf8").replace(/```markdown\n[\s\S]*?```/u, () => `\`\`\`markdown\n${boardOf(parts)}\`\`\``).replace("It is one file, `board.md`:", "It is one file, `board.md`. This one was begun by the program itself, from the folders it found:");
writeFileSync(path.join(out, "this-board.md"), note);
console.log(`${path.basename(folder)}: this-board.md ${note.length} characters, about-this-map.md ${text.length} characters, draft-board.md ${boardOf(parts).length} characters, ${parts.length} parts, ${lines.length} pairs, ${asks.length} unanswered, stops ${JSON.stringify(count)}`);
