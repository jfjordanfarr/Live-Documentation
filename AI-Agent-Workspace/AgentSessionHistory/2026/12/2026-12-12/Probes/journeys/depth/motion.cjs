// Report largest changes of the moving names in consecutive visible frames.
const fs=require("node:fs")
for(const file of process.argv.slice(2)){
  const frames=JSON.parse(fs.readFileSync(file))
  const out={}
  for(const [i,f] of frames.entries()){
    const prev=frames[i-1]
    if(!prev||prev.file!==f.file)continue
    for(const t of f.tags){
      const n=out[t.id]??={max:0,whole:0,gone:0}
      const point=u=>[u.x+u.w/2,u.y+u.h/2]
      const visible=u=>u.alpha>.25&&u.x<f.w&&u.x+u.w>0
      if(!visible(t)){n.gone++;continue}
      if(t.x+t.w<f.w&&t.x>0)n.whole++
      const last=prev.tags.find(s=>s.id===t.id)
      if(!last||!visible(last))continue
      const [x,y]=point(t),[a,b]=point(last)
      const dist=Math.hypot(x-a,y-b)
      if(dist>n.max)Object.assign(n,{max:+dist.toFixed(1),when:f.elapsed,from:Math.round(a),to:Math.round(x)})
    }
  }
  console.log(file,JSON.stringify(out))
}
