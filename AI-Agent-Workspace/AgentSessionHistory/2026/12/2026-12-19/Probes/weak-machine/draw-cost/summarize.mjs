// Summarize matched reported input latency, reveal progression and per-frame stage timings.
import { readFileSync, existsSync } from "node:fs";
const median = a => a.length ? a.slice().sort((a,b)=>a-b)[Math.floor(a.length/2)] : "-";
const totals = a=> a.reduce((s,x)=>s+x,0);
const gap = fs => fs.slice(1).map((v,i)=>v-fs[i]);
for (const arm of ["control", ...readFileSync("arms", "utf8").trim().split("\n")]) {
  const f = arm==="control"?"../slow/structure.json":arm+"/structure.json";
  if (!existsSync(f)) continue;
  const r = JSON.parse(readFileSync(f,"utf8"));
  const start = 12000, end = 25000;
  const frames = r.frames.filter(t=>t>=start&&t<end);
  const tasks = r.tasks.map(([t,d])=>Math.max(0,Math.min(t+d,end)-Math.max(t,start)));
  const keys = r.paint.filter(([name])=>name==="keydown").map(e=>e[4]);
  const wheels = r.events.filter(([name])=>name==="wheel").map(e=>e[3]-e[2]);
  const dt = gap(frames), errors = r.errors.slice(0,3);
  console.log(arm,{frames:frames.length,medianGap:median(dt),longtask_ms:totals(tasks),keys,wheels,states:r.states.slice(1),errors});
  if (r.stages) {
    const stages = r.stages.filter(s=>s.at>=start&&s.at<end);
    const props = ["physics","bodies","camera","focus","state","drawStart","buffers","chamber","membranes","gpu","draw","hover","grow"];
    const js = stages.map(s=>totals(props.map(p=>s[p]??0)));
    console.log("median",Object.fromEntries(props.map(k=>[k,median(stages.map(s=>s[k]).filter(Number.isFinite))])),{draws:stages.filter(s=>'gpu' in s).length,total_ms:Math.round(median(js)), deferred:r.deferred});
    for (const s of [...stages.slice(0,1),...stages.slice(-1)]) console.log(s.at,"buffer",s.buffer,"reveal",s.shown,s.total,"deferred",s.deferred,"triangles",s.triangles);
    if (process.env.FULL) for (const s of stages) console.log(JSON.stringify(s));
  }
}
// Compare the same 11 progressing submissions (38,40,...,58 of 83), separate from the input time window.
for (const arm of readFileSync("arms","utf8").trim().split("\n")) {
  const { stages }=JSON.parse(readFileSync(arm+"/structure.json","utf8"));
  const matched=stages.filter(s=>s.shown>=38&&s.shown<=60);
  const settle=stages.filter(s=>s.shown===s.total);
  console.log(arm,"38–58",median(gap(matched.map(s=>s.at))),"ms, 38 nodes",matched[0]?.triangles,"triangles, after reveal",median(gap(settle.map(s=>s.at))),"ms");
}
