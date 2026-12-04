// For each lost line (from a diff file), whether the C# compiler draws that pair, and by which names.
import fs from "node:fs";
const [diffFile, compilerFile] = process.argv.slice(2);
const record = JSON.parse(fs.readFileSync(compilerFile, "utf8"));
const edges = new Map(record.edges.map((e) => [`${e.from}\u0000${e.to}`, e]));
for (const line of fs.readFileSync(diffFile, "utf8").split("\n").filter((l) => l.startsWith("  lost "))) {
  const [from, to] = line.slice(7).split(" -> ");
  const edge = edges.get(`${from}\u0000${to}`);
  console.log(`${edge ? "COMPILER " + JSON.stringify({ type: edge.type, member: edge.member }) : "not-compiler"}\t${from} -> ${to}`);
}
