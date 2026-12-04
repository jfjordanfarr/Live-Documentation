const site = process.argv[2];
const d = JSON.parse(require("fs").readFileSync(site + "/explorer-data.json", "utf8"));
const files = Object.values(d.graph.files);
const arch = new Map(files.map(f => [f.codePath, (f.archetype || "").toLowerCase()]));
const rows = files.filter(f => (f.archetype || "").toLowerCase() !== "asset").map(f => {
  const n = new Set([...(f.outbound || []), ...(f.inbound || [])].filter(x => x !== f.codePath && arch.get(x) !== "asset"));
  return [f.codePath, n.size];
}).sort((a, b) => a[1] - b[1]);
for (const want of (process.argv[3] || "10,20,30,40").split(",").map(Number)) {
  console.log(want, JSON.stringify(rows.filter(([k, n]) => Math.abs(n - want) <= 1 && !/test|spec/i.test(k)).slice(0, 5)));
}
console.log("largest", JSON.stringify(rows.slice(-3)));
