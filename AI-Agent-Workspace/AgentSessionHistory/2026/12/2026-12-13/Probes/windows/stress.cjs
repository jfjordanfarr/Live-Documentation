// Exercise projection-independent spacing at the six real sizes. These are manufactured crowds, never new scan data.
const {resolve}=require("node:path")
const assert=require("node:assert/strict")
const {solidFor,wallOf}=require(resolve("packages/explorer/src/client/views/worldMap/layout.ts"))
const {panes}=require("./panes.ts")
console.log("shape\tangle\twall\tnames\tframes\tshared by at most\tspan")
for(const shape of ["cube","drum","tile","sheet","figure","cloud"]){
  const box={...solidFor(shape),cx:0,cy:0,z0:0}
  for(const angle of [0,57]){
    const camera={theta:angle*Math.PI/180,phi:(angle?54:30)*Math.PI/180}
    const sides=[...new Set([[1,0],[-1,0],[0,1],[0,-1]].map(p=>wallOf(camera,box,p)))]
    for(const count of [1,2,3,7,11,23,24,25,49,100,1000,10000]){
      const doors=Array.from({length:count},(_,i)=>({role:i%3?"offers":"uses"}))
      const all=[]
      for(const side of sides){
        const slots=panes(box,side,doors,camera.theta)
        assert.equal(slots.length,count)
        const frames=new Map()
        for(const [i,slot] of slots.entries()){
          const {centre:[x,y,z],span}=slot
          const k=slot.centre.join(",")
          const frame=frames.get(k)??{role:doors[i].role,n:0,slot}
          assert.equal(frame.role,doors[i].role)
          assert.ok(span>0 && Math.abs(y)+span/2 < box.h/2)
          if(box.r)assert.ok(Math.abs(Math.hypot(x,z)-box.r)<1e-6)
          else {
            const along=side==="E"||side==="W"
            assert.equal(Math.abs(along?x:z),(along?box.w:box.d)/2)
            assert.ok(Math.abs(along?z:x)+span/2 < (along?box.d:box.w)/2)
          }
          frame.n++;frames.set(k,frame)
        }
        assert(frames.size<=24)
        const group=[...frames.values()]
        console.log([shape,angle,side,count,frames.size,Math.max(...group.map(f=>f.n)),slots[0].span.toFixed(2)].join("\t"))
        for(const {slot} of group){
          const [x,y,z]=slot.centre
          for(const other of all){
            const [a,b,c]=other.centre
            if(!box.r&&other.side!==side)continue
            const horizontal=box.r?box.r*2*Math.asin(Math.min(1,Math.hypot(a-x,c-z)/(2*box.r))):Math.hypot(a-x,c-z)
            assert(Math.max(horizontal,Math.abs(y-b))>=(slot.span+other.span)/2,
              'overlap '+[shape,side,angle,count,x,y,z,a,b,c].join(" "))
          }
          all.push({...slot,side})
        }
      }
    }
  }
}
