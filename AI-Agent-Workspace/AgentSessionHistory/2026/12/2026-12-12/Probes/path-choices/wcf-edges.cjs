// Read one scan with the stored-form module of the same revision that wrote it.
const { graphOf, readScan } = require("@live-documentation/stored-form");
const fs = require("node:fs");

(async () => {
  const scan = await readScan(fs.readFileSync(process.argv[2]));
  if (!scan.ok) throw Error(scan.reason);
  const { files } = graphOf(scan.value);
  const edges = [], pairs = [], endpoints = [];
  for (const [source, file] of Object.entries(files)) {
    for (const to of file.outbound) pairs.push([source, to]);
    for (const edge of file.edges) {
      edges.push([source, edge]);
      if (edge.basis !== "configuration" || !/\.config$/i.test(source) || (edge.to && !/\.config$/i.test(edge.to))) continue;
      const sender = edge.from && file.symbols.find(s => s.slug === edge.from);
      const target = edge.to && files[edge.to].symbols.find(s => s.slug === edge.toSymbol);
      if (edge.from && sender?.kind !== "endpoint") throw Error("Unexpected client kind in " + source);
      if (edge.to && target?.kind !== "address") throw Error("Unexpected target kind in " + edge.to);
      endpoints.push([source, sender?.name ?? null, target?.name ?? edge.label, edge.to ?? null]);
    }
  }
  console.log(JSON.stringify({ files: Object.keys(files).length, pairs, edges, endpoints }));
})();
