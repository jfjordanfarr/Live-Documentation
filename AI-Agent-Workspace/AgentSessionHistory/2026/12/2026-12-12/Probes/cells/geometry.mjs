// Check every actual triangle against every file radius. Count overlaps in the starting layouts separately.
import {readFileSync,writeFileSync} from "node:fs"
import assert from "node:assert/strict"
import {Vector3,Triangle} from "three"
import {partition,arrangement,membrane,between} from "./form.mjs"
const [path,out,moves]=process.argv.slice(2)
const rows=[]
const travel=[]
function minimumSpacing({points,radii}){
 let spacing=Infinity
 for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
   spacing=Math.min(spacing,points[i].distanceTo(points[j])-radii[i]-radii[j])
 }
 return spacing
}
function components(pos){
  // Merge coincident vertices within a small rounding allowance at seams. Count joined faces.
  const parents=Array.from({length:pos.count/3},(_,i)=>i), seen=new Map()
  function root(i){
    while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i]}
    return i
  }
  for(let i=0;i<pos.count;i++){
    const p=[0,1,2].map(d=>Math.round(pos.array[3*i+d]*1e6)).join("/")
    const face=Math.floor(i/3)
    if(seen.has(p))parents[root(face)]=root(seen.get(p))
    else seen.set(p,face)
  }
  return new Set(parents.map(root)).size
}
for(const g of JSON.parse(readFileSync(path)).groups){
 const parts=partition(g)
 const modes=["flow","structure","spread"]
 for(const mode of modes){
  const state=arrangement(g,parts,mode)
  const {points,radii}=state
  const spacing=minimumSpacing(state)
  for(const next of modes.filter(m=>m!==mode)){
    const target=arrangement(g,parts,next)
    let before=Infinity,after=Infinity
    for(let i=0;i<=120;i++){
      const t=i/120,u=t*t*(3-2*t)
      before=Math.min(before,minimumSpacing({
        points:points.map((p,j)=>p.clone().lerp(target.points[j],u)),
        radii:radii.map((r,j)=>r+(target.radii[j]-r)*u)
      }))
      after=Math.min(after,minimumSpacing(between(state,target,u)))
    }
    assert(after>0)
    travel.push([g.key,mode,next,before.toFixed(6),after.toFixed(6)])
  }
  assert(spacing>0)
  for(const kind of ["sphere","convex","loose","close","linked",...(g.compiler?["linked-compiler"]:[])]){
    const shape=kind==="linked-compiler"?membrane(state,"linked",g.compiler):membrane(state,kind,g.links)
    const mesh=shape.index?shape.toNonIndexed():shape
    const pos=mesh.getAttribute("position")
    const tri=new Triangle()
    const point=new Vector3(),v=new Vector3()
    let volume=0,gap=Infinity
    const winding=new Float64Array(points.length)
    const a=new Vector3(),b=new Vector3(),c=new Vector3()
    for(let i=0;i<pos.count;i+=3){
      tri.a.fromBufferAttribute(pos,i)
      tri.b.fromBufferAttribute(pos,i+1)
      tri.c.fromBufferAttribute(pos,i+2)
      volume+=v.crossVectors(tri.a,tri.b).dot(tri.c)/6
      for(let j=0;j<points.length;j++){
        // The signed solid angle is a full turn round an interior point, zero outside.
        const p=points[j]
        tri.closestPointToPoint(p,point)
        if(tri.getArea()>1e-14)gap=Math.min(gap,p.distanceTo(point)-radii[j])
        a.subVectors(tri.a,p).normalize()
        b.subVectors(tri.b,p).normalize()
        c.subVectors(tri.c,p).normalize()
        winding[j]+=2*Math.atan2(v.crossVectors(a,b).dot(c),1+a.dot(b)+b.dot(c)+c.dot(a))
      }
    }
    const error=Math.max(...winding.map(x=>Math.abs(Math.abs(x)/(4*Math.PI)-1)))
    assert(gap>0 && error<.001,JSON.stringify({key:g.key,mode,kind,error,gap}))
    rows.push([g.key,mode,kind,g.files.length,pos.count/3,spacing.toFixed(6),gap.toFixed(6),error.toExponential(3),Math.abs(volume).toFixed(5),components(pos)])
    mesh.dispose()
    if(mesh!==shape)shape.dispose()
  }
 }
}
writeFileSync(out,"group\tlayout\tskin\tfiles\ttriangles\tminimum_file_gap\tminimum_skin_gap\tmax_winding_error\tvolume\tparts\n"+rows.map(r=>r.join("\t")+"\n").join(""))
writeFileSync(moves,"group\tfrom\tto\tlinear_gap\tadjusted_gap\n"+travel.map(r=>r.join("\t")+"\n").join(""))
console.log(rows.length+" surfaces, "+rows.reduce((n,r)=>n+r[3],0)+" enclosed files, minimum margin "+Math.min(...rows.map(r=>+r[6])))
