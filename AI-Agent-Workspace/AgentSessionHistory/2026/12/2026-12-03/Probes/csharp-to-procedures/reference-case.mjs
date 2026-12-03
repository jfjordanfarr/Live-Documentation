// The project references a filesystem that tells case apart loses: each `<ProjectReference Include=…>` whose folder
// does not exist as written but does when case is ignored, as Windows finds it. What the C# oracle's default record
// gained when it came to find a reference's folder whatever its case (section 11). Usage: node reference-case.mjs <checkout>...
import fs from "node:fs";
import path from "node:path";

function walk(dir, found = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "bin" || entry.name === "obj") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, found);
    else if (entry.name.toLowerCase().endsWith(".csproj")) found.push(full);
  }
  return found;
}
/** The path as Windows would find it, segment by segment ignoring case; undefined when no such path exists. */
function caseless(target) {
  let current = path.parse(target).root;
  for (const segment of target.slice(current.length).split(path.sep).filter(Boolean)) {
    if (segment === "..") { current = path.dirname(current); continue; }
    if (segment === ".") continue;
    if (!fs.existsSync(current)) return undefined;
    const match = fs.readdirSync(current).find((name) => name.toLowerCase() === segment.toLowerCase());
    if (!match) return undefined;
    current = path.join(current, match);
  }
  return current;
}
for (const checkout of process.argv.slice(2)) {
  const lost = [];
  let references = 0;
  for (const project of walk(checkout)) {
    const text = fs.readFileSync(project, "utf8");
    for (const match of text.matchAll(/<ProjectReference\s+Include="([^"]+)"/gu)) {
      references++;
      // The oracle takes a reference by its folder, so only the folder's case counts.
      const target = path.dirname(path.resolve(path.dirname(project), match[1].replace(/\\/gu, "/")));
      if (fs.existsSync(target)) continue;
      const found = caseless(target);
      if (found) lost.push(`${path.relative(checkout, project)} -> ${match[1]}`);
    }
  }
  console.log(JSON.stringify({ checkout: path.basename(checkout), references, foundOnlyIgnoringCase: lost.length, lost }));
}
