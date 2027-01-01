import fs from "node:fs"; import { gunzipSync } from "node:zlib";
const HELD = /<script id="live-docs-scene" type="application\/octet-stream">([A-Za-z0-9+/=\s]*)<\/script>/u;
for (const name of process.argv.slice(2)) { const text = fs.readFileSync(`/tmp/claude-1000/s/791865081162/scratchpad/pages/${name}.html`, "utf8"), held = HELD.exec(text)?.[1]; if (!held) { console.log(name, "no scene"); continue; }
 const json = gunzipSync(Buffer.from(held, "base64")).toString("utf8"); fs.writeFileSync(`${import.meta.dirname}/data/${name}.json`, json); const d = JSON.parse(json);
 const kinds: Record<string, number> = {}; for (const f of d.files) kinds[f[1]] = (kinds[f[1]] ?? 0) + 1;
 console.log(name, "title", d.title, "files", d.files.length, "paths", d.paths?.length, "moments", d.moments?.length, "days", d.days?.length, "systems", d.systems.length, "with nest", d.systems.filter((s: any) => s.nest).length, JSON.stringify(kinds), "trips", d.trips?.length); }
