// Of the quotations the new direction.md no longer holds, which stand word for word in owner.md, ideas.md or narrative.md?
import fs from 'node:fs';
const [qcFile] = process.argv.slice(2);
const flat = t => t.replace(/\\"/g, '"').replace(/[_*`]/g, '').replace(/\s+/g, ' ');
const homes = Object.fromEntries(['owner', 'ideas', 'narrative'].map(n => [n, flat(fs.readFileSync(`AI-Agent-Workspace/Memory/${n}.md`, 'utf8'))]));
const text = fs.readFileSync(qcFile, 'utf8');
for (const section of ['old missing', 'old partial']) {
  const body = text.split(`== ${section}`)[1]?.split('\n== ')[0] ?? '';
  const rows = [...body.matchAll(/^  \[(\d+)\] (.*)$/gm)].map(m => [m[1], m[2]]);
  const lost = rows.filter(([, q]) => !Object.values(homes).some(h => h.includes(flat(q))));
  console.log(`${section}: ${rows.length}; of them in another Memory file: ${rows.length - lost.length}; in none: ${lost.length}`);
  for (const [ln, q] of lost) console.log(`  [${ln}] ${q.slice(0, 150)}`);
}
