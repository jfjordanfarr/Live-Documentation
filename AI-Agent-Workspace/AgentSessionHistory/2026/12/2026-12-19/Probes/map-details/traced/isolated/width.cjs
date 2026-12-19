/** Build both comparisons from a current copy by toggling just the wire-width reset, outside the working tree. */
const fs=require("node:fs"),path=require("node:path");
const [source,out]=process.argv.slice(2);
const limit='\n.node-card > .node-title,\n.node-card .local-reading-block:not(:focus-within),\n.node-card .symbol-label-wrapper > :not(:focus-within) { --wire-band: initial; }\n';
for(const name of ["postdoor","width"]){
 const dir=path.join(out,name);
 fs.cpSync(source,dir,{recursive:true});
 const file=path.join(dir,"static/styles/local.css");
 const css=fs.readFileSync(file,"utf8").replace(limit,"\n");
 fs.writeFileSync(file,name==="width"?css+limit:css);
}
