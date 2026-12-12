// Inspect the visible outline independently of any graph cut. Project triangle edges onto a vertical ruler.
import {partition,arrangement,membrane} from "./form.mjs"
import {readFileSync} from "node:fs"
const data=JSON.parse(readFileSync(process.argv[2],"utf8"))
// A landscape window uses a vertical 34-degree field and a bounding radius of 1.11 in cells.js.
const eye=process.argv[3]==="flat" ? Infinity : 1.11/Math.sin(17*Math.PI/180)
const bins=192
function silhouette(mesh,points,angle){
  const geom=mesh.getAttribute('position')
  const c=Math.cos(angle),s=Math.sin(angle)
  const perspective=(x,z)=>1/(1-(-s*x+c*z)/eye)
  const x=Array.from({length:geom.count},(_,i)=>(geom.getX(i)*c+geom.getZ(i)*s)*perspective(geom.getX(i),geom.getZ(i)))
  const y=Array.from({length:geom.count},(_,i)=>geom.getY(i)*perspective(geom.getX(i),geom.getZ(i)))
  let lo=Infinity,hi=-Infinity
  for(const v of x){lo=Math.min(lo,v);hi=Math.max(hi,v)}
  const dx=(hi-lo)/bins
  const bottom=Array(bins).fill(Infinity),top=Array(bins).fill(-Infinity)
  const edge=(a,b)=>{
    if(x[a]===x[b])return
    if(x[a]>x[b])[a,b]=[b,a]
    const first=Math.ceil((x[a]-lo)/dx-.5),last=Math.floor((x[b]-lo)/dx-.5)
    for(let i=first;i<=last;i++){
      const t=(lo+(i+.5)*dx-x[a])/(x[b]-x[a])
      const h=y[a]*(1-t)+y[b]*t
      top[i]=Math.max(top[i],h)
      bottom[i]=Math.min(bottom[i],h)
    }
  }
  const index=mesh.index?.array
  for(let i=0;i<(index?.length??geom.count);i+=3){
    const a=index?.[i]??i,b=index?.[i+1]??i+1,d=index?.[i+2]??i+2
    edge(a,b);edge(a,d);edge(b,d)
  }
  const h=top.map((v,i)=>v===-Infinity?0:v-bottom[i])
  const gapBins=h.filter(value=>value===0).length
  // A waist lies between two bulges. Read against the smaller of the two peaks.
  let depth=0,at
  const projected=points.map(v=>(v.x*c+v.z*s)*perspective(v.x,v.z))
  const sorted=projected.slice().sort((a,b)=>a-b)
  for(let i=1;i<bins-1;i++){
    const u=lo+(i+.5)*dx
    if(u<=sorted[1]||u>=sorted.at(-2)) continue
    const shoulder=Math.min(Math.max(...h.slice(0,i)),Math.max(...h.slice(i+1)))
    const dip=1-h[i]/shoulder
    if(dip>depth){depth=dip;at=u}
  }
  const side=projected.map(p=>p<at)
  return {depth,side,gapBins}
}
const count=(arr,f)=>arr.filter(f).length
const crossed=(links,side)=>count(links,e=>side[e.a]!==side[e.b])
console.log('group\tplacement\tskin\tdegrees\tnarrowingPercent\tfilesLeft\tscanPairsAcross\tcompilerPairsAcross\tsameSplit\tgapBins')
for(const g of data.groups){
 const split=partition(g)
 for(const placement of ['flow','structure','spread']){
  const layout=arrangement(g,split,placement)
  const skins=['sphere','convex','loose','close','linked']
  if(g.compiler)skins.push("compiler")
  for(const skin of skins){
    const geo=skin==="compiler"?membrane(layout,"linked",g.compiler):membrane(layout,skin,g.links)
    for(let degrees=0;degrees<(Number.isFinite(eye)?360:180);degrees+=15){
      const {side,depth,gapBins}=silhouette(geo,layout.points,degrees*Math.PI/180)
      const same=split.groups.length===2 && side.every((flag,i)=>(flag===side[split.groups[0][0]])===split.groups[0].includes(i))
      const values=depth<=0?[0,'','','','']:[(depth*100).toFixed(1),count(side,v=>v),crossed(g.links,side),g.compiler?crossed(g.compiler,side):'',same]
      if(gapBins && skin!=="linked" && skin!=="compiler")throw Error("Unexpected gap")
      console.log([g.key,placement,skin,degrees,...values,gapBins].join('\t'))
    }
    geo.dispose()
  }
 }
}
