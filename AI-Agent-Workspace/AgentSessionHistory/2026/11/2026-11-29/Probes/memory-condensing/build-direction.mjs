// Builds a condensed direction.md from the committed one, so that nothing of the owner's is retyped.
// Usage, from the repository's root:
//   node <this file> <old-revision> <pieces-dir> <out-file>
// <pieces-dir> holds new-next.txt (the whole new "## Next" section) and inserts.txt. In both, these are replaced from
// the OLD file, verbatim:
//   {{L<n>}}            old line n whole
//   {{B<n>}}            old line n without its leading list marker ("3. " or "- ")
//   {{Q<n>:<prefix>}}   the quotation in old line n whose words begin with <prefix>, with its quotation marks
// inserts.txt is a run of blocks, each opened by one directive line:
//   @@after <prefix>     the block's text goes in directly after the one old line that starts with <prefix>
//   @@append <prefix>    the block's text (one line) is added to the end of that old line
// Old lines 5 to the line before "## Open with the owner" are replaced by new-next.txt. A directive whose prefix
// matches no line, or more than one, outside that range stops the build.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const [rev, pieces, outFile] = process.argv.slice(2);
const old = execFileSync('git', ['show', `${rev}:AI-Agent-Workspace/Memory/direction.md`], { encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n');
const line = n => { const l = old[n - 1]; if (l === undefined) throw new Error(`no old line ${n}`); return l; };
function quotation(n, prefix) {
  const l = line(n);
  const at = l.indexOf('"' + prefix);
  if (at < 0) throw new Error(`line ${n}: no quotation beginning "${prefix}"`);
  if (l.indexOf('"' + prefix, at + 1) >= 0) throw new Error(`line ${n}: more than one quotation beginning "${prefix}"`);
  let i = at + 1;
  for (; i < l.length; i += 1) { if (l[i] === '\\') { i += 1; continue; } if (l[i] === '"') break; }
  if (i >= l.length) throw new Error(`line ${n}: quotation beginning "${prefix}" never closes`);
  return l.slice(at, i + 1);
}
const fill = text => text
  .replace(/\{\{L(\d+)\}\}/g, (_, n) => line(+n))
  .replace(/\{\{B(\d+)\}\}/g, (_, n) => line(+n).replace(/^\s*(?:\d+\.|-)\s+/, ''))
  .replace(/\{\{Q(\d+):([^}]+)\}\}/g, (_, n, p) => quotation(+n, p));
const nextAt = old.indexOf('## Next'), openAt = old.indexOf('## Open with the owner');
if (nextAt !== 4 || openAt < 0) throw new Error('the old file is not shaped as expected');
const inRange = i => i >= nextAt && i < openAt;
const after = new Map(), append = new Map();
const blocks = fs.readFileSync(`${pieces}/inserts.txt`, 'utf8').split(/^(?=@@(?:after|append) )/m).filter(b => b.trim());
for (const block of blocks) {
  const [, kind, prefix, body] = /^@@(after|append) (.*)\n([\s\S]*)$/.exec(block) ?? [];
  if (!kind) throw new Error(`a block without a directive: ${block.slice(0, 60)}`);
  const hits = old.map((l, i) => [l, i]).filter(([l, i]) => !inRange(i) && l.startsWith(prefix));
  if (hits.length !== 1) throw new Error(`"${prefix}" matches ${hits.length} old lines`);
  const text = fill(body.replace(/\n+$/, ''));
  const target = kind === 'after' ? after : append;
  target.set(hits[0][1], (target.get(hits[0][1]) ?? []).concat(text));
}
const out = old.slice(0, nextAt);
out.push(...fill(fs.readFileSync(`${pieces}/new-next.txt`, 'utf8').replace(/\n+$/, '')).split('\n'), '');
for (let i = openAt; i < old.length; i += 1) {
  out.push(old[i] + (append.get(i) ?? []).map(t => ' ' + t).join(''));
  for (const t of after.get(i) ?? []) out.push(...t.split('\n'));
}
fs.writeFileSync(outFile, out.join('\n'));
console.log(`old ${Buffer.byteLength(old.join('\n'))} bytes, new ${Buffer.byteLength(out.join('\n'))} bytes; ${blocks.length} blocks placed`);
