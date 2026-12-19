// Keep browser callback gaps distinct from the time between actual WebGL submissions.
import { existsSync, readFileSync } from "node:fs";
const median = a => a.length ? a.slice().sort((a,b)=>a-b)[Math.floor(a.length/2)] : "-";
for (const arm of ["reveal","settle","early"]) {
  const f=arm+"/structure.json";
  if(!existsSync(f)) continue;
  const r=JSON.parse(readFileSync(f,"utf8"));
  if(r.errors.length) { console.log("errors",r.errors.slice(0,2)); continue; }
  const frames=r.frames.filter(t=>t>=12000&&t<25000);
  const draws=r.stages.filter(s=>s.drew), gaps=draws.slice(1).map((s,i)=>s.at-draws[i].at);
  const reveal=draws.slice(0,draws.findIndex(s=>s.shown===s.total)+1);
  const wheels=r.events.filter(e=>e[0]==="wheel");
  const keys=r.paint.filter(e=>e[0]==="keydown").map(e=>e[4]);
  console.log(arm, {keys,wheelDelay:wheels.map(e=>e[3]-e[2]),states:r.states.slice(1),
    frames:frames.length, callbackMedianMs:median(frames.slice(1).map((t,i)=>t-frames[i])),
    submissions:draws.length, medianSubmitGapMs:median(gaps),
    reveal:reveal.map(s=>s.shown), skipped:r.stages.filter(s=>s.skipped).length,
    firstIdle:r.stages.find(s=>s.phase==="idle"&&s.shown===s.total)?.at});
  console.table(draws.map((s,i)=>({at:s.at,shown:s.shown,labels:s.labels,phase:s.phase,distance:s.camera,triangles:s.triangles,input:s.inputs.map(v=>v.slice(0,2).join(":")).join(","),quota:s.quota,gap:gaps[i]})).slice(0,22));
}
