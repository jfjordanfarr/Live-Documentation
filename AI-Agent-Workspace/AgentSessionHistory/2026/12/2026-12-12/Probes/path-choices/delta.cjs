// Measure every changed directed file pair and edge on two scans of the same checkout.
const fs = require('node:fs');
const { readScan, graphOf } = require('@live-documentation/stored-form');
async function graph(filename) {
  const read = await readScan(fs.readFileSync(filename));
  if (!read.ok) throw Error(read.reason);
  const { files } = graphOf(read.value);
  const edges = new Map(), pairs = new Set();
  for (const [source, file] of Object.entries(files)) {
    for (const target of file.outbound) pairs.add(source + ' -> ' + target);
    for (const edge of file.edges) {
      const key = JSON.stringify({source,...edge});
      edges.set(key,(edges.get(key) || 0) + 1);
    }
  }
  return {files: Object.keys(files).length, pairs, edges};
}
function changed(from,to) {
 const pairs = [...to.pairs].filter(key=>!from.pairs.has(key));
 const edges = [...to.edges].flatMap(([key,count]) => Array(Math.max(0,count - (from.edges.get(key) || 0))).fill(JSON.parse(key)));
 const sources = new Set(edges.map(e=>e.source));
 const byTarget = {}, byKind = {};
 for (const e of edges) {
    const key=e.to??e.label;
    byTarget[key]=(byTarget[key]||0)+1;
    byKind[e.kind]=(byKind[e.kind]||0)+1;
 }
 return {files:to.files, filePairs:pairs.length,totalEdges:edges.length,from:sources.size,byTarget,byKind, ...(process.argv.includes('--details')?{pairs,edges}:{})};
}
(async () => {
 const a=await graph(process.argv[2]), b=await graph(process.argv[3]);
 console.log(JSON.stringify({added:changed(a,b),removed:changed(b,a)},null,2));
})();
