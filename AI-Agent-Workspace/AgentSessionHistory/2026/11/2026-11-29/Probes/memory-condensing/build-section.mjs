// Rebuilds one section of direction.md from the committed file, so that nothing of the owner's is retyped.
// The second pass's form of build-direction.mjs: the section replaced is named, and a passage can be swapped.
// Usage, from the repository's root:
//   node <this file> <old-revision> <pieces-dir> <out-file> "<## heading of the section>" "<## heading after it>"
// <pieces-dir> holds new-section.txt (the whole new section, heading included) and inserts.txt. In both, these are
// replaced from the OLD file, verbatim (the pieces are text files and not Markdown documents, since a link in them is
// written as it will stand in direction.md and does not resolve from where the piece lies):
//   {{L<n>}}            old line n whole
//   {{B<n>}}            old line n without its leading list marker ("3. " or "- ")
//   {{Q<n>:<prefix>}}   the quotation in old line n whose words begin with <prefix>, with its quotation marks
// inserts.txt is a run of blocks, each opened by one directive line naming one old line outside the section by the
// text it starts with:
//   @@after <prefix>     the block's text goes in directly after that line
//   @@append <prefix>    the block's text (one line) is added to the end of that line
//   @@swap <prefix>      the block is two texts parted by a line holding only "=>": the first, found exactly once
//                        in that line, is replaced by the second
//   @@replace <prefix>   the block's text stands in place of that whole line; an empty block takes the line out
//                        (an entry moved elsewhere is copied there with {{L<n>}})
// A directive whose prefix matches no line, or more than one, stops the build.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const [rev, pieces, outFile, heading, headingAfter] = process.argv.slice(2);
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
const from = old.indexOf(heading), to = old.indexOf(headingAfter);
if (from < 0 || to <= from) throw new Error('the old file does not hold the two headings in that order');
const inRange = i => i >= from && i < to;
const after = new Map(), append = new Map(), swap = new Map(), replace = new Map();
const blocks = fs.readFileSync(`${pieces}/inserts.txt`, 'utf8').split(/^(?=@@(?:after|append|swap|replace) )/m).filter(b => b.trim());
for (const block of blocks) {
  const [, kind, prefix, body] = /^@@(after|append|swap|replace) (.*)\n?([\s\S]*)$/.exec(block) ?? [];
  if (!kind) throw new Error(`a block without a directive: ${block.slice(0, 60)}`);
  const hits = old.map((l, i) => [l, i]).filter(([l, i]) => !inRange(i) && l.startsWith(prefix));
  if (hits.length !== 1) throw new Error(`"${prefix}" matches ${hits.length} old lines`);
  const at = hits[0][1];
  if (kind === 'swap') {
    const [was, becomes] = body.replace(/\n+$/, '').split(/\n=>\n/);
    if (becomes === undefined) throw new Error(`swap at "${prefix}" has no "=>" line`);
    if (old[at].split(was).length !== 2) throw new Error(`swap at "${prefix}": the old text is found ${old[at].split(was).length - 1} times`);
    swap.set(at, (swap.get(at) ?? []).concat([[was, fill(becomes)]]));
    continue;
  }
  const text = fill(body.replace(/\n+$/, ''));
  if (kind === 'replace') { if (replace.has(at)) throw new Error(`"${prefix}" is replaced twice`); replace.set(at, text); continue; }
  const target = kind === 'after' ? after : append;
  target.set(at, (target.get(at) ?? []).concat(text));
}
const out = [];
for (let i = 0; i < old.length; i += 1) {
  if (i === from) out.push(...fill(fs.readFileSync(`${pieces}/new-section.txt`, 'utf8').replace(/\n+$/, '')).split('\n'), '');
  if (inRange(i)) continue;
  if (replace.has(i)) { if (replace.get(i) !== '') out.push(...replace.get(i).split('\n')); continue; }
  let l = old[i];
  for (const [was, becomes] of swap.get(i) ?? []) l = l.replace(was, () => becomes);
  out.push(l + (append.get(i) ?? []).map(t => ' ' + t).join(''));
  for (const t of after.get(i) ?? []) out.push(...t.split('\n'));
}
fs.writeFileSync(outFile, out.join('\n'));
const size = lines => Buffer.byteLength(lines.join('\n'));
console.log(`old ${size(old)} bytes, new ${size(out)} bytes; section ${size(old.slice(from, to))} bytes before; ${blocks.length} blocks placed`);
