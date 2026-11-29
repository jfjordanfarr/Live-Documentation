// For each quotation (>= 12 characters) in direction.md's "## Next" and "## Open with the owner" sections:
// is it also found, word for word, in the rest of direction.md, or in owner.md, ideas.md or narrative.md?
import fs from 'node:fs';
const dir = 'AI-Agent-Workspace/Memory/';
const d = fs.readFileSync(dir + 'direction.md', 'utf8').split('\n');
const start = h => d.findIndex(l => l === h);
const sections = [['## Next', '## Open with the owner'], ['## Open with the owner', '## The product and its horizon']];
const flat = t => t.replace(/\\"/g, '"').replace(/[_*`]/g, '').replace(/\s+/g, ' ');
const other = Object.fromEntries(['owner', 'ideas', 'narrative'].map(n => [n, flat(fs.readFileSync(dir + n + '.md', 'utf8'))]));
function quotes(lines, from) {
  const out = [];
  lines.forEach((line, i) => {
    const l = line.replace(/\\"/g, '\u0001').replace(/`[^`]*`/g, m => m.replace(/"/g, '\u0002'));
    for (const m of l.matchAll(/"([^"]*)"|“([^”]*)”/g)) {
      const q = (m[1] ?? m[2]).replace(/[\u0001\u0002]/g, '"').trim();
      if (q.length >= 12) out.push([q, from + i + 1]);
    }
  });
  return out;
}
for (const [a, b] of sections) {
  const s = start(a), e = start(b);
  const inside = d.slice(s, e), rest = flat(d.slice(0, s).concat(d.slice(e)).join('\n'));
  const qs = quotes(inside, s);
  const B = q => Buffer.byteLength(q);
  const tally = { restOfDirection: 0, owner: 0, ideas: 0, narrative: 0, nowhereElse: 0 }, bytes = { ...tally }, lone = [];
  for (const [q, ln] of qs) {
    const f = flat(q);
    const where = rest.includes(f) ? 'restOfDirection' : other.owner.includes(f) ? 'owner' : other.ideas.includes(f) ? 'ideas' : other.narrative.includes(f) ? 'narrative' : 'nowhereElse';
    tally[where]++; bytes[where] += B(q); if (where === 'nowhereElse') lone.push([ln, q]);
  }
  console.log(a, 'lines', s + 1, 'to', e, '| bytes', B(inside.join('\n')), '| quotations', qs.length, JSON.stringify(tally), 'bytes', JSON.stringify(bytes));
  if (process.argv[2] === '--list') for (const [ln, q] of lone) console.log('  [' + ln + '] ' + q.slice(0, 110));
}
