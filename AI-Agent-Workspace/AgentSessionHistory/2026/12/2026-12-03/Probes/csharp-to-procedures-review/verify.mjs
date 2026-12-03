// For each sampled line: the CREATE line of the procedure in the target script (and whether it sits in a comment), and
// the C# call site's window up to the line that sets the type, for a hand reading.
import fs from "node:fs";
import path from "node:path";
const [cache, samplePath] = process.argv.slice(2);
const { sample } = JSON.parse(fs.readFileSync(samplePath, "utf8"));
sample.forEach((line, index) => {
  const bare = line.symbol.replace(/ \(.*\)$/u, "").split(".").pop().replace(/^\[|\]$/gu, "");
  const sql = fs.readFileSync(path.join(cache, line.corpus, line.to), "utf8").split(/\r?\n/u);
  let inBlock = false;
  const creates = [];
  sql.forEach((text, n) => {
    const opens = text.includes("/*"), closes = text.includes("*/");
    const create = new RegExp(`CREATE\\s+(?:OR\\s+ALTER\\s+)?PROC(?:EDURE)?\\s+(?:\\[?\\w+\\]?\\.)?\\[?${bare}\\]?(?![\\w])`, "iu");
    if (create.test(text)) creates.push(`${n + 1}${inBlock ? " (in block comment?)" : ""}${/^\s*--/u.test(text) ? " (line comment)" : ""}${/'[^']*CREATE/iu.test(text) ? " (in a string)" : ""}: ${text.trim().slice(0, 120)}`);
    if (opens && !closes) inBlock = true;
    if (closes) inBlock = false;
  });
  const source = fs.readFileSync(path.join(cache, line.corpus, line.from), "utf8").split(/\r?\n/u);
  const site = line.hits.map((hit) => /^(\d+):/u.exec(hit)?.[1]).filter(Boolean).map(Number).find((n) => !/const\s+string|\/\/|Error executing|returned error/u.test(source[n - 1] ?? ""));
  const window = [];
  if (site) for (let n = site; n <= Math.min(source.length, site + 14); n++) { window.push(`      ${n}: ${source[n - 1].trim().slice(0, 140)}`); if (/CommandType\s*=\s*CommandType\.StoredProcedure|CommandType\.StoredProcedure/u.test(source[n - 1]) && n > site) break; }
  const typed = window.some((text) => /CommandType\.StoredProcedure/u.test(text));
  console.log(`#${index + 1} ${line.corpus} ${line.from.split("/").pop()} -> ${line.to.split("/").pop()} [${line.symbol}]  creates: ${creates.length ? creates.join(" | ") : "NONE FOUND"}  type-within-window: ${typed}`);
  if (!typed || creates.length === 0 || creates.some((c) => /comment|string/u.test(c))) console.log(window.join("\n"));
});
