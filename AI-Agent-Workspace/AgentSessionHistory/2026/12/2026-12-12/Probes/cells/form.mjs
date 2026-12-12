// Compare continuous, enclosing surfaces of the same set of physical cells.
// Only Spread and Linked use connectivity. Loose and Tight see positions and radii alone.
import {DoubleSide, ShaderMaterial, Vector3, Quaternion, IcosahedronGeometry, SphereGeometry, BufferGeometry, BufferAttribute} from "three"
import {ConvexGeometry} from "three/addons/geometries/ConvexGeometry.js"
import {MarchingCubes} from "three/addons/objects/MarchingCubes.js"

const axis=new Vector3(1,0,0)
const center=points=>points.reduce((c,p)=>c.add(p),new Vector3()).divideScalar(points.length)
const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)]
const span=points=>median(points.map(p=>Math.min(...points.filter(q=>q!==p).map(q=>p.distanceTo(q)))))

export function connected(files,links,omit){
  const seen=new Set(),groups=[]
  for(let i=0;i<files.length;i++){
    if(seen.has(i))continue
    const group=[i]
    seen.add(i)
    for(const current of group)for(const link of links){
      if(link===omit)continue
      const next=link.a===current?link.b:link.b===current?link.a:-1
      if(next<0||seen.has(next))continue
      seen.add(next)
      group.push(next)
    }
    groups.push(group)
  }
  return groups.sort((a,b)=>b.length-a.length)
}

// Look for an actual single file pair whose removal would split one group substantially.
export function partition({links,files}){
  const whole=connected(files,links)
  if(whole.length>1)return {groups:whole}
  let groups=whole,bridge
  for(const edge of links){
    const next=connected(files,links,edge)
    if(next.length===2&&next[1].length>(groups[1]?.length??1)){
      groups=next
      bridge=edge
    }
  }
  return {groups,bridge}
}

// Spread gives a little more air to disconnected clusters or the halves joined by just one pair.
// If neither exists it leaves all Flow coordinates alone.
export function arrangement(data,partition,mode){
  const p=data.poses[mode==="spread"?"flow":mode].map(x=>new Vector3(...x))
  const mid=center(p)
  const centroids=partition.groups.map(g=>center(g.map(i=>p[i])))
  const spacing=span(p)
  if(mode==="spread"&&partition.groups.length>1){
    partition.groups.forEach((g,j)=>{
      const d=centroids[j].clone().sub(mid).normalize()
      for(const i of g)p[i].addScaledVector(d,spacing*1.15)
    })
  }
  // Pick a useful initial bearing. Show the long axis across the screen and seek a view with few overlapping cells.
  const c=center(p)
  for(const v of p)v.sub(c)
  let right=p.reduce((a,b)=>a.lengthSq()>b.lengthSq()?a:b).clone()
  for(let step=0;step<18;step++){
    const v=new Vector3()
    for(const q of p)v.addScaledVector(q,right.dot(q))
    right=v.normalize()
  }
  if(partition.groups.length>1){
    const towards=centroids[0].clone().sub(centroids[1]).normalize()
    if(Math.abs(right.dot(towards))<.6)right=towards
    if(right.dot(towards)<0)right.negate()
  }else if(right.dot(p[0])>0)right.negate()
  const align=new Quaternion().setFromUnitVectors(right,axis)
  p.forEach(v=>v.applyQuaternion(align))
  const radius=data.files.map(f=>f.r)
  const pairs=[]
  for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++)pairs.push([i,j])
  const gain=Math.min(2.7,...pairs.map(([i,j])=>.78*p[i].distanceTo(p[j])/(radius[i]+radius[j])))
  const sizes=radius.map(r=>r*gain)
  let best=-Infinity,angle=0
  for(let n=0;n<72;n++){
    const t=Math.PI*n/36
    const y=p.map(v=>v.y*Math.cos(t)-v.z*Math.sin(t))
    let score=0
    for(const [i,j] of pairs){
      const separation=Math.hypot(p[i].x-p[j].x,y[i]-y[j])/(sizes[i]+sizes[j])
      score-=Math.max(0,1.4-separation)**2
    }
    score+=.10*(Math.max(...y)-Math.min(...y))/spacing
    if(score>best){best=score;angle=t}
  }
  for(const v of p)v.applyAxisAngle(axis,angle)
  const extent=Math.max(...p.map((v,i)=>v.length()+sizes[i]))
  const scale=1/(extent+spacing*.65)
  return {points:p.map(v=>v.multiplyScalar(scale)),radii:sizes.map(r=>r*scale),pitch:spacing*scale,scale,gain}
}

// Grow the smallest geometric tree joining the centres. The membrane may span unlinked files:
// none of these segments is a file reference and no segment is itself drawn.
function scaffold(points){
  const tree=[]
  const near=points.map(p=>p.distanceToSquared(points[0]))
  const to=near.map(()=>0)
  near[0]=Infinity
  while(tree.length<points.length-1){
    const index=near.indexOf(Math.min(...near))
    tree.push([points[index],points[to[index]]])
    near[index]=Infinity
    for(let j=0;j<points.length;j++){
      const d=points[j].distanceToSquared(points[index])
      if(d<near[j]&&near[j]!==Infinity){near[j]=d;to[j]=index}
    }
  }
  return tree
}

function fitted({points,radii,pitch},tight,links){
  const n=72
  const pad=pitch*(tight?.23:.47)
  const neck=Math.max(.057,pitch*(tight?.19:.34))
  const k=pitch*(tight?.37:.64)
  const edge=Math.max(...points.map((p,i)=>p.length()+radii[i]+pad))+k+.14
  const field=new MarchingCubes(n,undefined,false,false,80000)
  const step=2*edge/n, values=field.field
  values.fill(-100)
  field.isolation=0
  // Smooth maximum of sphere and capsule fields. Visit only voxels within one blend radius of each primitive.
  function add(a,b,r){
    const u=b.clone().sub(a),len=u.lengthSq()
    const pad=r+k+step*2
    const lo=(x,y)=>Math.max(0,Math.floor((Math.min(x,y)-pad+edge)/step))
    const hi=(x,y)=>Math.min(n-1,Math.ceil((Math.max(x,y)+pad+edge)/step))
    const x0=lo(a.x,b.x),x1=hi(a.x,b.x),y0=lo(a.y,b.y),y1=hi(a.y,b.y),z0=lo(a.z,b.z),z1=hi(a.z,b.z)
    for(let iz=z0;iz<=z1;iz++)for(let iy=y0;iy<=y1;iy++){
      const y=iy*step-edge-a.y,z=iz*step-edge-a.z
      const row=n*(iy+n*iz)
      for(let ix=x0;ix<=x1;ix++){
        const x=ix*step-edge-a.x
        const t=len?Math.max(0,Math.min(1,(x*u.x+y*u.y+z*u.z)/len)):0
        const s=r-Math.sqrt((x-t*u.x)**2+(y-t*u.y)**2+(z-t*u.z)**2)
        const old=values[row+ix]
        values[row+ix]=Math.max(old,s)+Math.max(0,k-Math.abs(old-s))**2/(4*k)
      }
    }
  }
  const segments=links?links.map(({a,b})=>[points[a],points[b]]):scaffold(points)
  for(const [a,b] of segments)add(a,b,neck)
  points.forEach((p,i)=>add(p,p,radii[i]+pad))
  field.update()
  if(!field.count||field.count>=field.positionArray.length/3)throw Error("Surface resolution exceeded")
  const g=new BufferGeometry()
  for(const type of ["position","normal"])g.setAttribute(type,new BufferAttribute(field.geometry.getAttribute(type).array.slice(0,field.count*3),3))
  field.geometry.dispose()
  field.material.dispose()
  return g.scale(edge,edge,edge)
}

export function membrane(state,shape,links){
  const {points,radii,pitch}=state
  const pad=pitch*.34
  if(shape==="sphere"){
    const r=Math.max(...points.map((p,i)=>p.length()+radii[i]))+pad
    return new SphereGeometry(r,64,40)
  }
  if(shape==="convex"){
    const sample=new IcosahedronGeometry(1,1)
    const support=[]
    const attr=sample.getAttribute("position")
    for(let j=0;j<attr.count;j++){
      const n=new Vector3().fromBufferAttribute(attr,j)
      for(let i=0;i<points.length;i++)support.push(points[i].clone().addScaledVector(n,(radii[i]+pad)*1.07))
    }
    sample.dispose()
    return new ConvexGeometry(support)
  }
  if(shape==="linked"&&!links)throw Error("Linked skin requires file pairs")
  return fitted(state,shape==="close",shape==="linked"?links:undefined)
}

// A changed layout can bring files through one another. Make room as they pass.
export function between(from,to,t){
  const points=from.points.map((a,i)=>a.clone().lerp(to.points[i],t))
  const radii=from.radii.map((r,i)=>r+(to.radii[i]-r)*t)
  const direction=new Vector3()
  for(let pass=0;pass<7;pass++){
    let apart=true
    for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
      direction.subVectors(points[j],points[i])
      const d=direction.length(),minimum=(radii[i]+radii[j])*1.02
      if(d>=minimum)continue
      if(!d)direction.copy(axis)
      direction.setLength((minimum-d)*.5)
      points[i].sub(direction)
      points[j].add(direction)
      apart=false
    }
    if(apart)break
  }
  return {points,radii}
}

export const skinMaterial=(weight=1)=>new ShaderMaterial({
 transparent:true,depthWrite:false,side:DoubleSide,
 uniforms:{weight:{value:weight}},
 vertexShader:`
 varying vec3 n;
 varying vec3 eye;
 void main(){
   n=normalMatrix*normal;
   vec4 positionInView=modelViewMatrix*vec4(position,1.);
   eye=-positionInView.xyz;
   gl_Position=projectionMatrix*positionInView;
 }`,
 fragmentShader:`
 varying vec3 n;
 varying vec3 eye;
 uniform float weight;
 void main(){
   vec3 normal=normalize(n);
   vec3 view=normalize(eye);
   float rim=1.-abs(dot(normal,view));
   float edge=pow(rim,2.5);
   float sheen=pow(max(0.,dot(normal,normalize(vec3(-.45,.78,.65)))),7.);
   float glaze=.5+.5*dot(normal,normalize(vec3(-.6,.85,.35)));
   vec3 color=mix(vec3(.17,.35,.55),vec3(.62,.87,.99),glaze*.45+edge*.55);
   color+=vec3(.18,.21,.24)*sheen;
   float alpha=.055+.10*glaze+.17*sheen+.72*edge;
   gl_FragColor=vec4(color,alpha*weight*(gl_FrontFacing?1.:.58));
 }`
})
