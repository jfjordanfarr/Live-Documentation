// Takes the scene data (files, ties, days, moments) out of each packed map and writes it as plain JSON
import { readFileSync, writeFileSync } from "node:fs"; import { gunzipSync } from "node:zlib";
const site = "/workspaces/Live-Documentation/live-documentation-examples/site/", out = process.argv[2];
for (const page of process.argv.slice(3)) {
  const d: any = JSON.parse(gunzipSync(Buffer.from(/<script id="live-docs-scene" type="application\/octet-stream">([A-Za-z0-9+/=\s]*)<\/script>/u.exec(readFileSync(`${site}${page}.html`, "utf8"))![1], "base64")).toString("utf8"));
  writeFileSync(`${out}/${page}.json`, JSON.stringify(d));
  console.log(page.padEnd(20), "files", d.files?.length, "ties", d.ties?.length, "days", d.days?.length, "moments", d.moments?.length, "systems", d.systems?.length);
}
