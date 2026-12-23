/** Describe completed pilot forms by question. Do not print free text or pool dissimilar tasks. */
const { readFileSync } = require("node:fs");
const assert = require("node:assert/strict");
const groups = new Map();
const inputs = process.argv.slice(2);
assert(inputs.length, "Pass one local JSON file per reader from the same population.");
const seen = new Set();
for (const path of inputs) {
  const text = readFileSync(path,"utf8");
  assert(!seen.has(text), "Repeated file. Check assignment before counting.");
  seen.add(text);
  const {version,form,records} = JSON.parse(text);
  assert(version===1 && Number.isInteger(form) && form>=1 && form<=6 && records.length===9);
  for (const row of records) {
    const key = [form,row.picture,row.id].join(" / ");
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(row);
  }
}
const median = values=>{
  values.sort((a,b)=>a-b);
  const m = Math.floor(values.length/2);
  return values.length ? (values[m]+values[values.length-m-1])/2 : null;
};
for (const [key,rows] of [...groups].sort(([a],[b])=>a.localeCompare(b))) {
  const count = fn=>rows.filter(fn).length;
  const attempts = rows.filter(r=>!r.skipped && !r.missing);
  const by = field=>{
    const counts = Object.create(null);
    for(const r of rows) if(r[field]!=null) counts[r[field]]=(counts[r[field]]??0)+1;
    return counts;
  };
  const times = Object.create(null);
  for(const result of new Set(attempts.map(r=>r.outcome))) {
    const clean = attempts.filter(r=>r.outcome===result && !r.events.length);
    times[result] = {n:clean.length,firstMs:median(clean.map(r=>r.firstMs).filter(Number.isFinite)),
      answerMs:median(clean.map(r=>r.ms))};
  }
  const marked = attempts.filter(r=>r.point);
  console.log(JSON.stringify({
    group:key,offered:rows.length,attempted:attempts.length,missingImage:count(r=>r.missing),
    outcomes:by("outcome"),marked:marked.length,inside:marked.filter(r=>r.zone).length,
    choicesWithKey:attempts.filter(r=>r.choiceMatchesKey!==undefined).length,
    choicesMatching:attempts.filter(r=>r.choiceMatchesKey).length,
    verySure:attempts.filter(r=>r.confidence==="Very sure").length,
    confidentErrors:attempts.filter(r=>r.confidentError).length,teachingOpinion:by("useForTeaching"),
    displayEvents:count(r=>r.events.length>0),uninterruptedMedian:times
  }));
}
