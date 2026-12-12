// How often does a neighbour change sides, and how often is the difference big enough to see on both maps?
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

const folder=process.argv[2] ?? import.meta.dirname
const data=name=>JSON.parse(readFileSync(resolve(folder,name+'.json')))
const camera=data('camera')
const rows=[]
const byScene=[]
for (const weight of [0,0.25,1,5]){
  const runs=data('result-'+weight)
  assert.equal(runs.length,camera.length)
  const total=key=>runs.reduce((n,r)=>n+r[key],0)
  const counts={together:0, reversed:0, close:0}
  const travel=[]
  const wide={}
  for (const r of runs){
    const {y,subject}=camera[r.id]
    assert.equal(r.subject,subject)
    assert.equal(r.price,weight)
    assert.deepEqual(Object.keys(y).sort(),Object.keys(r.centers).sort())
    assert.equal(r.drawn,r.routes)
    travel.push(Math.abs(y[subject]-r.centers[subject]))
    let pin=0
    wide[r.id]=0
    for(const id of Object.keys(y)){
      if (id===subject)continue
      const a=y[id]-y[subject],b=r.centers[id]-r.centers[subject]
      const d=Math.min(Math.abs(a),Math.abs(b))
      if(d>=0.5&&a*b<0) pin++
      if(d<12)counts.close++
      else if(a*b<0){counts.reversed++;wide[r.id]++}
      else counts.together++
    }
    assert.equal(pin,r.pin)
    byScene[r.id]??={file:subject.split('/').pop()}
    byScene[r.id]['weight '+weight]=[pin,wide[r.id],r.fit,r.crossings,r.length].join(' / ')
  }
  const fit=runs.map(r=>r.fit).sort((a,b)=>a-b)
  travel.sort((a,b)=>a-b)
  rows.push({weight,medianY:+((travel[5]+travel[6])/2).toFixed(1),maxY:+travel.at(-1).toFixed(1),fit:(fit[5]+fit[6])/2,pin:total('pin'),...counts,all:total('all'),
    links:total('routes'),length:total('length'),crossings:total('crossings'),foreign:total('foreign'),
    samples:total('samples'),occluded:total('occluded'),symbols:total('legible'),cuts:total('cuts'),overlaps:total('overlaps')})
}
console.table(rows)
console.log('Reversals against the pin / clear reversals / fit / crossings / length')
console.table(byScene)
