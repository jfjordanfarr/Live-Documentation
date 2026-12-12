// Compare how abruptly a file changes from the flat drawing to the room on the two POST journeys.
const {execFileSync}=require('node:child_process')
const {join}=require('node:path')
const {readFileSync}=require('node:fs')
const assert=require('node:assert/strict')

function grey(folder,frames) {
  // Each thumbnail is the middle of the map, without the trip and Show controls.
  const stride=110*55
  const pixels=execFileSync('convert',[
    ...frames.map(n=>join(folder,String(n).padStart(4,'0')+'.jpg')),
    '-crop','1100x550+0+160','+repage','-resize','110x55!','-depth','8','gray:-'
  ])
  assert.equal(pixels.length,frames.length*stride)
  return frames.map((_,i)=>pixels.subarray(i*stride,(i+1)*stride))
}
const step=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const difference=(a,b)=>a.reduce((sum,v,i)=>sum+Math.abs(v-b[i]),0)/a.length
function report(folder,tag) {
  const data=JSON.parse(readFileSync(join(folder,'crossings.json')))
  const world=[]
  for(const trip of [4,21]){
    const rows=data.filter(row=>row.trip===trip)
    const stages=rows.filter((r,i)=>r.stage!==rows[i-1]?.stage).map(r=>r.stage)
    assert.equal(stages.join(' '),'rest fold departure look outside look arrival fold rest')
    world.push(rows.filter(s=>s.stage==='outside'||s.stage==='look').map(({stage,mark,offset,radius,step})=>[stage,mark,offset,radius,step]))
    for(const out of [true,false]){
      const at=rows.findIndex(s=>s.stage==='outside')
      const change=(out?rows.slice(0,at):rows.slice(at)).filter(r=>r.stage==='fold')
      const first=change[0].frame,last=change.at(-1).frame
      const pics=grey(folder,Array.from({length:last-first+3},(_,i)=>i+first-1))
      const diffs=pics.slice(1).map((p,i)=>difference(p,pics[i]))
      const endpoint=out?change.at(-1):change[0]
      const steps=change.slice(1).map((r,i)=>r.fold===1&&change[i].fold===1?step(change[i].name,r.name):0)
      const delta=step(endpoint.name,endpoint.roomName)
      console.log([tag,trip,out?'2D-3D':'3D-2D',first,last,endpoint.file.split('/').pop(),
        change.length*32,Math.max(...steps).toFixed(1),delta.toFixed(1),
        (out?diffs.at(-1):diffs[0]).toFixed(2),Math.max(...diffs).toFixed(2)].join('\t'))
    }
  }
  return world
}
console.log('version\tvisit\tto\tfirst\tlast\tfile\tms_sampled\tmax_name_step_px\tname_offset_at_room_px\tchange_at_room\tmax_change')
const [first,time,room,cells,rim]=process.argv.slice(2)
report(first,'original')
const reference=report(time,'duration')
for(const [folder,tag] of [[room,'room'],[cells,'cells'],[rim,'rim']]){
  if(folder)assert.deepEqual(report(folder,tag),reference)
}
