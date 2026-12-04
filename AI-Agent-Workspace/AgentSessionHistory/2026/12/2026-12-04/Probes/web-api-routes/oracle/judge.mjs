// Holds the reader's routes to what Web API 2 answered (results/, written by run.mjs). In each case's .requests, the
// lines before "# What the reader gives no route" are the routes the reader gives, each asked with a value for each
// parameter: each must reach a controller and not be refused as no resource (404) or no such method (405); a 500 for
// two actions that both fit reaches the controller, and is said. The lines after are what the reader leaves, listed
// with what Web API 2 did, so a miss is seen as a miss. Usage: node judge.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
let failures = 0;
for (const file of fs.readdirSync(path.join(here, "cases")).filter((name) => name.endsWith(".requests")).sort()) {
  const name = file.slice(0, -".requests".length);
  const lines = fs.readFileSync(path.join(here, "cases", file), "utf8").split("\n").map((line) => line.trim());
  const split = lines.findIndex((line) => line.startsWith("# What the reader gives no route"));
  const given = new Set(lines.slice(0, split === -1 ? lines.length : split).filter((line) => line && !line.startsWith("#")));
  const results = fs.readFileSync(path.join(here, "results", `${name}.jsonl`), "utf8").trim().split("\n").map((line) => JSON.parse(line));
  console.log(`\n${name}`);
  for (const result of results) {
    const reached = result.controller !== null && result.status !== 404 && result.status !== 405;
    const byReader = given.has(result.request);
    const verdict = byReader ? (reached ? "given, reached" : "GIVEN, NOT REACHED") : (reached ? "left, reached (a miss)" : "left, not reached");
    if (byReader && !reached) failures += 1;
    const detail = result.status === 500 ? ` (${/Multiple (?:actions|types)/u.exec(result.detail)?.[0] ?? "error"})` : "";
    console.log(`  ${result.request.padEnd(32)} ${String(result.status).padEnd(4)} ${(result.answeredBy ?? result.controller ?? "-").replace(/^Case\./u, "").padEnd(40)} ${verdict}${detail}`);
  }
}
console.log(`\n${failures === 0 ? "Every route the reader gives reaches its controller." : `${failures} routes the reader gives reach no controller.`}`);
process.exitCode = failures === 0 ? 0 : 1;
