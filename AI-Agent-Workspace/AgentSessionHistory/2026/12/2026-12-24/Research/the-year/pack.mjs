import fs from "node:fs";
const dir = process.argv[2], CAP = 80_000;
const raw = fs.readFileSync(`${dir}/all.txt`, "utf8");
const chunks = raw.split(/^(?=## .*— AI-Agent-Workspace\/AgentSessionHistory\/)/mu).slice(1);
const msgs = chunks.map((c, i) => {
  const nl = c.indexOf("\n"), h = c.slice(0, nl);
  const loc = /AgentSessionHistory\/(.+)#(\S+) \(L(\d+)/.exec(h);
  const file = loc[1], line = loc[3];
  const date = /(20\d\d-\d\d-\d\d)/.exec(file)?.[1];
  const n = Number(/20\d\d-\d\d-\d\d\.(\d+)/.exec(file.split("/").at(-1))?.[1] ?? 1);
  let body = c.slice(nl + 1).trim();
  body = body.replace(/\[([^\]\n]*)\]\((?:file:|https?:\/\/_vscodecontentref_|http:\/\/_vscodecontentref_)[^)\n]*\)/gu, "[$1]").replace(/\n{3,}/gu, "\n\n").replace(/[ \t]+$/gmu, "");
  return { date, n, file, line: Number(line), body, i, quoted: /QUOTED/.test(h) };
});
const missing = msgs.filter((m) => !m.date); if (missing.length) throw new Error("no date: " + missing.map((m) => m.file).slice(0, 5));
msgs.sort((a, b) => a.date.localeCompare(b.date) || a.n - b.n || a.file.localeCompare(b.file) || a.line - b.line);
const seen = new Map(); let dups = 0;
const parts = []; let cur = "", lastFile = "", first = "", last = "", count = 0;
const flush = () => { if (cur) parts.push({ text: cur, first, last, count }); cur = ""; lastFile = ""; count = 0; };
for (const m of msgs) {
  let body = m.body;
  const key = m.date + body;
  if (body.length > 80 && seen.has(key)) { dups++; continue; }
  seen.set(key, 1);
  let block = (m.file !== lastFile ? `\n# ${m.file}\n` : "") + `\n[L${m.line}] ${body}\n`;
  if (Buffer.byteLength(cur + block) > CAP) { flush(); block = `\n# ${m.file}\n\n[L${m.line}] ${body}\n`; }
  if (!cur) first = m.date;
  cur += block; lastFile = m.file; last = m.date; count++;
}
flush();
fs.mkdirSync(`${dir}/parts`, { recursive: true });
for (const [i, p] of parts.entries()) { const f = `${dir}/parts/${String(i + 1).padStart(2, "0")}.txt`; fs.writeFileSync(f, p.text.trimStart()); console.log(f.split("/").at(-1), p.first, "to", p.last, p.count, "messages", Buffer.byteLength(p.text), "bytes", p.text.split("\n").length, "lines", "longest", Math.max(...p.text.split("\n").map((l) => l.length))); }
console.log("messages", msgs.length, "dups dropped", dups, "parts", parts.length);
