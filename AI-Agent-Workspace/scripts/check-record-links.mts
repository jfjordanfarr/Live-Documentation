// Check the archive and Memory with the Explorer's Markdown reader. Skip code examples and quoted messages,
// check local files and references, and look up heading anchors with the engine's slugger.
// Usage, from the repository's root:
//   npx tsx --tsconfig ./tsconfig.base.json AI-Agent-Workspace/scripts/check-record-links.mts [--since <git-rev>] <file.md>...
// --since checks uses and reference destinations touching added lines. Read the full file to retain fence context.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createSlugger, slugText } from '../../packages/engine/src/tooling/githubSlugger.ts';
import { linkPath, normalizeLabel, readMarkdownLinks } from '../../packages/engine/src/tooling/markdownLinks.ts';
import { computeLineStarts, fencedLines, toLineAndColumn } from '../../scripts/slopcop/markdownShared.ts';

const args = process.argv.slice(2);
let since = '';
const files: string[] = [];
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === '--since') { since = args[i + 1]; i += 1; } else files.push(args[i]);
}

const anchorsOf = new Map<string, Set<string>>();
function headingAnchors(file: string): Set<string> {
  const known = anchorsOf.get(file);
  if (known) return known;
  const slugger = createSlugger();
  const anchors = new Set<string>();
  const lines = fs.readFileSync(file, 'utf8').split(/\r\n?|\n/);
  const fenced = fencedLines(lines);
  for (const [index, line] of lines.entries()) {
    if (fenced[index]) continue;
    const heading = /^ {0,3}#{1,6}\s+(.*?)\s*#*\s*$/.exec(line);
    if (heading) anchors.add(slugger.slug(slugText(heading[1])));
  }
  anchorsOf.set(file, anchors);
  return anchors;
}

let broken = 0;
let checked = 0;
for (const file of files) {
  const content = fs.readFileSync(file, 'utf8');
  const added = new Set<number>();
  if (since) {
    const diff = execFileSync('git', ['diff', '-U0', since, '--', file], { encoding: 'utf8', maxBuffer: 1 << 28 });
    for (const hunk of diff.matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm)) {
      const start = Number(hunk[1]);
      const count = hunk[2] === undefined ? 1 : Number(hunk[2]);
      for (let n = start; n < start + count; n += 1) added.add(n);
    }
    if (!added.size) continue;
  }
  const starts = computeLineStarts(content);
  const { links, unresolved, definitionSpans } = readMarkdownLinks(content);
  const definitionLines = new Map<string, number>();
  for (const { label, destinationStart } of definitionSpans) {
    // The first definition wins, even if only a later duplicate changed.
    if (!definitionLines.has(label)) definitionLines.set(label, toLineAndColumn(destinationStart, starts).line);
  }
  for (const link of [...links, ...unresolved]) {
    if ('destination' in link && (!link.destination || /^[a-z][a-z0-9+.-]*:/i.test(link.destination))) continue;
    const { line } = toLineAndColumn(link.start, starts);
    if (since) {
      const last = toLineAndColumn(link.end - 1, starts).line;
      let first = line;
      while (first <= last && !added.has(first)) first += 1;
      if (first > last) {
        if (!('kind' in link) || link.kind !== 'reference') continue;
        // [text][label] supplies a label. For [label][] and [label] the reader uses the text itself.
        const label = normalizeLabel(content.slice(link.textEnd + 1, link.end))
          || normalizeLabel(content.slice(link.textStart - 1, link.textEnd + 1));
        if (!added.has(definitionLines.get(label) ?? 0)) continue;
      }
    }
    checked += 1;
    if ('label' in link) {
      broken += 1;
      console.log(`${file}:${line}: no such reference: ${link.label}`);
      continue;
    }
    const { path: decoded, fragment: anchor } = linkPath(link.destination);
    const resolved = decoded ? path.resolve(path.dirname(file), decoded) : path.resolve(file);
    if (!fs.existsSync(resolved)) {
      broken += 1;
      console.log(`${file}:${line}: no such file: ${link.destination}`);
    } else if (anchor && resolved.endsWith('.md') && !/^L\d+/.test(anchor) && !headingAnchors(resolved).has(anchor)) {
      broken += 1;
      console.log(`${file}:${line}: no such heading: ${link.destination}`);
    }
  }
}
console.log(`${checked} links checked, ${broken} broken`);
process.exit(broken ? 1 : 0);
