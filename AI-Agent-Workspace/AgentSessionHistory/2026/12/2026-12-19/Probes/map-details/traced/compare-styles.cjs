/** Clone the served bundle for a CSS trial, keeping the data, behavior and links identical. */
const fs=require("node:fs"),path=require("node:path");
const [source,out]=process.argv.slice(2);
fs.cpSync(source,out,{recursive:true});
const file=path.join(out,"static/styles/local.css");
const css=fs.readFileSync(file,"utf8");
const all='#map-viewport[data-card-lod="schematic"] .node-card * {';
const direct='#map-viewport[data-card-lod="schematic"] .node-card > *,\n#map-viewport[data-card-lod="schematic"] .node-card :is(.local-file-name, .symbol-label) {';
const limit='\n.node-card > .node-title,\n.node-card .local-reading-block:not(:focus-within),\n.node-card .symbol-label-wrapper > :not(:focus-within) { --wire-band: initial; }\n';
if(!css.includes(all)) throw Error('current baseline expected');
fs.writeFileSync(file,css.replace(all,direct)+limit);
