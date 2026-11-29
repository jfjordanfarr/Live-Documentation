// Measures, for the four Memory files, how much quoted text (straight or curly double quotes, >= 40 characters,
// paired within a line, code spans ignored) stands in more than one file, and how much stands twice in one file.
import fs from 'node:fs';
const dir = 'AI-Agent-Workspace/Memory/';
const names = ['owner', 'direction', 'ideas', 'narrative'];
const text = Object.fromEntries(names.map(n => [n, fs.readFileSync(dir + n + '.md', 'utf8')]));
const flat = t => t.replace(/\\"/g, '"').replace(/[_*`]/g, '').replace(/\s+/g, ' ');
const flatText = Object.fromEntries(names.map(n => [n, flat(text[n])]));
function quotes(t) {
  const out = [];
  for (const line of t.split('\n')) {
    const l = line.replace(/\\"/g, '\u0001').replace(/`[^`]*`/g, m => m.replace(/"/g, '\u0002'));
    for (const m of l.matchAll(/"([^"]*)"|“([^”]*)”/g)) {
      const q = (m[1] ?? m[2]).replace(/[\u0001\u0002]/g, '"').trim();
      if (q.length >= 40) out.push(q);
    }
  }
  return out;
}
const B = s => Buffer.byteLength(s, 'utf8');
for (const n of names) {
  const qs = quotes(text[n]);
  const total = qs.reduce((a, q) => a + B(q), 0);
  const row = { file: n, bytes: B(text[n]), quotations: qs.length, quotedBytes: total, quotedShare: (100 * total / B(text[n])).toFixed(1) + '%' };
  for (const other of names) {
    if (other === n) continue;
    const dup = qs.filter(q => flatText[other].includes(flat(q)));
    row['alsoIn_' + other] = dup.length + ' (' + dup.reduce((a, q) => a + B(q), 0) + ' B)';
  }
  const seen = new Map(); for (const q of qs) seen.set(q, (seen.get(q) || 0) + 1);
  const twice = [...seen].filter(([, c]) => c > 1);
  row.repeatedWithin = twice.length + ' (' + twice.reduce((a, [q, c]) => a + B(q) * (c - 1), 0) + ' B)';
  console.log(JSON.stringify(row));
}
// Links: bytes spent on link targets
for (const n of names) {
  const links = [...text[n].matchAll(/\]\(([^)]+)\)/g)].map(m => m[1]);
  console.log(n, 'links', links.length, 'linkTargetBytes', links.reduce((a, l) => a + B(l), 0));
}
