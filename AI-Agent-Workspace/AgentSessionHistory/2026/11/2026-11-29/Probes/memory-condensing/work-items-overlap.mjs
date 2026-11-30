// For each work item, which entries of direction.md share its quotations and its link targets: a map of where the
// two tell the same thing. Usage, from the repository's root: node <this file>
import fs from "node:fs";
const dir = fs.readFileSync("AI-Agent-Workspace/Memory/direction.md", "utf8").split("\n");
const quotes = l => { const out = []; const re = /"((?:[^"\\]|\\.)*)"/g; for (let m; (m = re.exec(l));) if (m[1].length >= 25) out.push(m[1]); return out; };
const targets = l => { const out = []; const re = /\]\(([^)#\s]+)(#[^)\s]*)?\)/g; for (let m; (m = re.exec(l));) { const t = m[1].replace(/^(\.\.\/)+/, ""); if (/Probes|Research|Screenshots|record\.md/.test(t)) out.push(t.replace(/^AI-Agent-Workspace\//, "").replace(/^AgentSessionHistory\//, "") + (m[2] ?? "")); } return out; };
let section = "";
const entries = dir.map((l, i) => { if (l.startsWith("#")) section = l.replace(/^#+\s*/, ""); return { n: i + 1, bytes: Buffer.byteLength(l), section, q: quotes(l), t: targets(l), head: l.slice(0, 70) }; }).filter(e => e.bytes > 600);
for (const f of fs.readdirSync("AI-Agent-Workspace/Work").filter(f => f.endsWith(".md"))) {
  const text = fs.readFileSync("AI-Agent-Workspace/Work/" + f, "utf8");
  const wt = new Set(text.split("\n").flatMap(targets));
  const rows = [];
  for (const e of entries) {
    const sq = e.q.filter(q => text.includes(q)); const st = e.t.filter(t => wt.has(t));
    if (sq.length + st.length >= 2) rows.push([e.n, e.bytes, sq.length, sq.reduce((a, q) => a + q.length, 0), st.length, e.section.slice(0, 28), e.head]);
  }
  rows.sort((a, b) => b[1] - a[1]);
  console.log(`\n== ${f} (${text.length} bytes): ${rows.length} entries of direction.md share 2 or more quotations or evidence links; ${rows.reduce((a, r) => a + r[1], 0)} bytes of entries`);
  for (const r of rows.slice(0, 9)) console.log("  L" + r[0] + "\t" + r[1] + " B\t" + r[2] + " quotes (" + r[3] + " B)\t" + r[4] + " links\t" + r[5] + "\t" + r[6]);
}
