// Analyze callback gaps at the same number of submitted nodes. Exclude one-time context and shader startup.
import fs from 'node:fs';
const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
for (const condition of ["full","no-files","no-balloons","no-bounce"]){
  if(!fs.existsSync(condition+".json"))continue;
  const r=JSON.parse(fs.readFileSync(condition+".json","utf8"));
  const gaps=r.draws.map(({t},i)=>(r.draws[i+1]?.t??r.done)-t);
  const shape=r.draws.at(-1);
  console.log(condition,{gaps,median:median(gaps.slice(1)),shape});
  if(condition==="full")console.log({fileRadius:r.fileRadius,chamberRadius:r.chamberRadius,area:r.area,longestEdge:r.longestEdge});
}
