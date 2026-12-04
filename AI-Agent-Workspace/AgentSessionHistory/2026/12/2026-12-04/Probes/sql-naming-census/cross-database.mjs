// SQL naming SQL across a boundary, counted in each checkout's `.sql` files: OPENQUERY / OPENROWSET / OPENDATASOURCE,
// EXEC AT a linked server, a four-part name, and a three-part name (a database's object), split by whether the database
// is the engine's own (master, msdb, tempdb, model) or a user's. Comments are dropped first; a count, not a reading.
// Usage: node cross-database.mjs <name>=<checkout>...
import fs from "node:fs";
import path from "node:path";

const PART = String.raw`(?:\[[^\]\n]+\]|[A-Za-z_#@][\w#@$]*)`;
const THREE = new RegExp(String.raw`(?<![\w.\]@])(${PART})\s*\.\s*(${PART})?\s*\.\s*(${PART})(?![\w.\[])`, "gu");
const FOUR = new RegExp(String.raw`(?<![\w.\]@])${PART}\s*\.\s*${PART}\s*\.\s*(?:${PART})?\s*\.\s*${PART}(?![\w.\[])`, "gu");
const walk = (dir, found = []) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, found);
    else if (/\.sql$/iu.test(entry.name)) found.push(full);
  }
  return found;
};
for (const pair of process.argv.slice(2)) {
  const [name, checkout] = pair.split("=");
  const counts = { files: 0, openquery: 0, execAt: 0, fourPart: 0, threePartEngine: 0, threePartUser: 0 };
  const users = new Map();
  for (const file of walk(checkout)) {
    counts.files++;
    let text = fs.readFileSync(file);
    text = text[0] === 0xff && text[1] === 0xfe ? text.toString("utf16le") : text.toString("utf8");
    text = text.replace(/\/\*[\s\S]*?\*\//gu, " ").replace(/--[^\n]*/gu, " ").replace(/'(?:[^']|'')*'/gu, "''");
    counts.openquery += (text.match(/\bOPEN(?:QUERY|ROWSET|DATASOURCE)\s*\(/giu) ?? []).length;
    counts.execAt += (text.match(/\)\s*AT\s+\[?\w+\]?/giu) ?? []).length;
    counts.fourPart += (text.match(FOUR) ?? []).length;
    for (const match of text.matchAll(THREE)) {
      const database = match[1].replace(/^\[|\]$/gu, "").toLowerCase();
      if (["master", "msdb", "tempdb", "model", "sys", "information_schema"].includes(database)) counts.threePartEngine++;
      else if (match[2] !== undefined && !/^(?:sys|dbo|information_schema)$/iu.test(database) && /^(?:\[?dbo\]?|\[?sys\]?)$/iu.test(match[2])) { counts.threePartUser++; users.set(database, (users.get(database) ?? 0) + 1); }
    }
  }
  console.log(`${name}: ${JSON.stringify(counts)} user databases: ${JSON.stringify([...users.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6))}`);
}
