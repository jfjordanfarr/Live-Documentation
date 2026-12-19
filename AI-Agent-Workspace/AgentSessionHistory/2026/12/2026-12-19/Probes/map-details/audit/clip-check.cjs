/** Compare exact clipping values and NaN decisions between two local snapshots of far-zoom-overlay.ts. */
const fs=require("node:fs"), esbuild=require(process.cwd()+"/node_modules/esbuild");
const [before,after]=process.argv.slice(2);
function load(file) {
 const source=fs.readFileSync(file,"utf8");
 const body=source.slice(source.indexOf("function clipSegmentMaxX("),source.indexOf("function segmentIntersectsBox("));
 const compiled=esbuild.transformSync(body,{loader:"ts",target:"es2022"});
 return new Function(compiled.code+";return clipSegmentMaxX")();
}
const a=load(before), b=load(after);
let cases=0, differences=0;
function compare(x1,y1,x2,y2,box) {
 for(const flags of [[0,1,false],[.01,.99,true]]) {
  const old=a(x1,y1,x2,y2,box,...flags), updated=b(x1,y1,x2,y2,box,...flags);
  cases++;
  if(!Object.is(old,updated)) {
   if(++differences<=3)console.log({x1,y1,x2,y2,box,flags,old,updated});
  }
 }
}
const fixed=[-1,-1e-4,-0,0,1e-4,1,1.0001,2];
for(const x1 of fixed)for(const x2 of fixed)for(const y1 of fixed)for(const y2 of fixed)
 compare(x1,y1,x2,y2,{left:0,top:0,right:1,bottom:1});
let seed=12345;
function next(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return (seed/(2**32)-.5)*2000;}
for(let i=0;i<100000;i++) {
 const left=next(),top=next();
 compare(next(),next(),next(),next(),{left,top,right:left+Math.abs(next()/4),bottom:top+Math.abs(next()/7)});
}
console.log({cases,differences});
if(differences)process.exitCode=1;
