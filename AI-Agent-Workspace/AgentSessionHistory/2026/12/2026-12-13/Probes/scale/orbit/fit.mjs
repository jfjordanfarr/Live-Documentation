// Check face balance, clearances for the frame around every offer and volume
// conservation for the two groupings. The screen test checks the UI separately.
import {shell, columns, foundation, barRadius} from "./shape.mjs"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {join} from "node:path"
const counts = [...Array.from({length:2001}, (_,n)=>n),8191,10000]
for(const n of counts)for(const mode of ["fixed","square","radial"]){
  const {sides,panes,width,height}=shell(n,mode)
  assert.equal(panes.length,n)
  const totals=Array(sides).fill(0)
  let previous,across
  for(const p of panes){
    const half=.565*p.size
    assert.ok(Math.abs(p.x)+half<width/2)
    assert.ok(p.y-half>.06&&p.y+half<height-.06)
    if(p.face===previous?.face&&p.y===previous.y){
      assert.ok(p.x-previous.x>half*2)
      across++
    }else{
      if(p.face===previous?.face)assert.ok(p.y-previous.y>half*2)
      across=1
    }
    if(mode==="radial")assert.ok(across<=4)
    totals[p.face]++
    previous=p
  }
  assert.ok(Math.max(...totals)-Math.min(...totals)<=1)
}
console.log("input\toffers\trows\tradial faces\tmanifests\tlabels\treferences")
for(const input of ["dnn-platform","bitwarden-whole","websitepanel-trunk"]){
  const read=suffix=>JSON.parse(readFileSync(join(process.argv[2],input+suffix+".json")))
  const n=read("").doors.length
  const {sides,tiers}=shell(n,"radial")
  const labels=Object.entries(read(".labels")).map(([name,paths])=>({name,paths}))
  const manifests=columns(labels,"files")
  const total=labels.reduce((n,l)=>n+l.paths.length,0)
  for(const grouping of [labels,manifests]){
    const places=foundation(grouping)
    assert.equal(places.reduce((n,c)=>n+c.assemblies+c.packages,0),total)
    for(const [i,a] of places.entries()){
      for(const b of places.slice(i+1)){
        assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>Math.sqrt(3)*barRadius)
      }
    }
  }
  console.log([input,n,tiers,sides,manifests.length,labels.length,total].join("\t"))
}
