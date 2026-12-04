// Every line the mend adds or removes, scan by scan, between two folders of stored forms (`<runs>/<name>/scan.fpk`),
// each added line printed with the source lines of its file that hold the object's name, for reading by hand.
// Usage: npx tsx --tsconfig ./tsconfig.base.json edge-diff.mts <runs before> <runs after> <out.json> <name>=<checkout>...
import fs from "node:fs";
import path from "node:path";
import { readScan } from "@live-documentation/stored-form";

const [before, after, out, ...pairs] = process.argv.slice(2);

function resolveLink(from: string, link: string): string {
  const folder = from.includes("/") ? from.slice(0, from.lastIndexOf("/")).split("/") : [];
  for (const segment of decodeURI(link.replace(/#.*$/u, "")).replace(/\.md$/u, "").split("/")) {
    if (segment === "" || segment === ".") continue;
    if (segment === "..") folder.pop();
    else folder.push(segment);
  }
  return folder.join("/");
}

/** Every line of a stored form: from, to (a file, or `(name) …` for a name kept with no line) and the label. */
async function lines(file: string): Promise<Set<string>> {
  const set = new Set<string>();
  if (!fs.existsSync(file)) return set;
  const read = await readScan(new Uint8Array(fs.readFileSync(file)));
  if (!read.ok) throw new Error(`${file}: ${read.reason}`);
  for (const stored of read.value.files) {
    for (const dependency of stored.dependencies) {
      set.add(`${stored.codePath}\t${dependency.link ? resolveLink(stored.codePath, dependency.link) : "(name)"}\t${dependency.label}`);
    }
  }
  return set;
}

const result: Record<string, unknown> = {};
for (const pair of pairs) {
  const [name, checkout] = pair.split("=");
  const was = await lines(path.join(before, name, "scan.fpk"));
  const now = await lines(path.join(after, name, "scan.fpk"));
  const added = [...now].filter((line) => !was.has(line)).sort();
  const removed = [...was].filter((line) => !now.has(line)).sort();
  const read = added.map((line) => {
    const [from, to, label] = line.split("\t");
    const object = label.split(".").pop()!.replace(/^\[|\]$/gu, "");
    const source = fs.existsSync(path.join(checkout, from)) ? fs.readFileSync(path.join(checkout, from), "utf8").split("\n") : [];
    const where = source.flatMap((text, index) => (text.toLowerCase().includes(object.toLowerCase()) ? [`${index + 1}: ${text.trim().slice(0, 160)}`] : [])).slice(0, 4);
    return { from, to, label, where };
  });
  result[name] = { before: was.size, after: now.size, added: read, removed };
  console.log(`\n## ${name}: ${was.size} lines before, ${now.size} after; ${added.length} added, ${removed.length} removed`);
  for (const line of read) console.log(`  + ${line.from} -> ${line.to} [${line.label}]\n      ${line.where.join("\n      ")}`);
  for (const line of removed) console.log(`  - ${line.replace(/\t/gu, " | ")}`);
}
fs.writeFileSync(out, JSON.stringify(result, null, 1));
