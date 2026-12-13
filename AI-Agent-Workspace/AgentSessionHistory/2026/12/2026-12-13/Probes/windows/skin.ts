/** Carry the chamber's implicit surface all the way to the folder outlines.
 * While the files move, recompute their original sphere and tube field. On the
 * tilted plane, expand the lobes up to the real SVG boundaries of their folders. */
import {Box3,Matrix4,Vector3,type Mesh} from "three";
import {membrane} from "./form";
import type {LocalScene} from "./perspectiveTransition";
import type {createTravelRoom} from "./travel-room";
import {transitionEase as ease} from "./perspectiveGeometry";

type Visit = ReturnType<ReturnType<typeof createTravelRoom>["visit"]>;

// Distance to the edge of the native shape, positive inside. Retain gutter
// joins and steps rather than replacing them by the band's bounding box.
function distances(band:HTMLElement) {
  const shape=band.querySelector<SVGPathElement>(":scope > svg .local-membrane-shape")!;
  const r=band.getBoundingClientRect(), s=r.width/band.offsetWidth;
  const w=Math.ceil(r.width)+4,h=Math.ceil(r.height)+4;
  const canvas=document.createElement("canvas");
  canvas.width=w; canvas.height=h;
  const ctx=canvas.getContext("2d")!;
  ctx.translate(2,2);ctx.scale(s,s);
  ctx.fill(new Path2D(shape.getAttribute("d")!));
  const mask=ctx.getImageData(0,0,w,h).data;
  const data=new Float32Array(w*h).fill(w+h);
  for(let i=1;i<data.length-1;i++){
    const a=mask[i*4+3]>127;
    if(a!==(mask[(i-1)*4+3]>127))data[i]=data[i-1]=.5;
    if(i>=w&&a!==(mask[(i-w)*4+3]>127))data[i]=data[i-w]=.5;
  }
  for(const sign of [1,-1]){
    for(let j=w+1;j<data.length-w-1;j++){
      const i=sign>0?j:data.length-1-j,k=i-w*sign;
      data[i]=Math.min(data[i],data[i-sign]+1,data[k]+1,data[k-1]+Math.SQRT2,data[k+1]+Math.SQRT2);
    }
  }
  return (x:number,y:number)=>{
    const dx=Math.round(x-r.left)+2,dy=Math.round(y-r.top)+2;
    if(dx<0||dy<0||dx>=w||dy>=h)return -1e6;
    const i=dx+dy*w;
    return mask[i*4+3]>127?data[i]:-data[i];
  };
}

export function foldingSkin(visit:Visit,map:HTMLElement,scene:LocalScene,plane:Matrix4,unit:number) {
  const {skin,nodes,links}=visit;
  if(!skin)return;
  const initial={geometry:skin.geometry};
  const local=plane.clone().invert();
  const ids=nodes.map(n=>n.id);
  const shown=scene.cards.filter(c=>ids.includes(c.file.id));
  const faces=Array.from(map.querySelectorAll<HTMLElement>('.local-directory-band[data-depth="0"]')).flatMap(band=>{
    if(!band.querySelector(":scope > svg .local-membrane-shape"))return [];
    const members=shown.filter(c=>band.querySelector('.node-card[data-id="'+CSS.escape(c.file.id)+'"]'));
    if(!members.length)return [];
    band.dataset.skin="true";
    const rect=band.getBoundingClientRect(),limit=distances(band);
    const points=members.map(c=>c.file);
    // Grow along the same branches. Expanding just the end points left
    // a triangular hole as soon as neighbouring lobes met behind a wire.
    const byId=new Map(points.map(p=>[p.id,p]));
    const branches=links.flatMap(l=>{
      const a=byId.get(typeof l.source==="string"?l.source:l.source.id);
      const b=byId.get(typeof l.target==="string"?l.target:l.target.id);
      if(!a||!b||a===b)return [];
      const dx=b.x-a.x,dy=b.y-a.y;
      return [{a,dx,dy,length2:dx*dx+dy*dy||1}];
    });
    return [{band,rect,limit,points,branches}];
  });
  const point=(n:typeof nodes[number])=>new Vector3(n.x!,n.y!,n.z!).applyMatrix4(local);
  const start=nodes.map(point);
  const radii=nodes.map(n=>visit.radius(n)/unit);
  const median=(v:number[])=>v.sort((a,b)=>a-b)[Math.floor(v.length/2)];
  const pitch=nodes.length===1 ? radii[0]*1.24 : Math.max(.21*skin.scale.x/unit,Math.min(median(start.map(p=>Math.min(...start.filter(q=>q!==p).map(q=>p.distanceTo(q))))),median(radii)*5.5));
  const index=(n:string|{id:string})=>ids.indexOf(typeof n==="string"?n:n.id);
  const pairs=links.map(l=>({a:index(l.source),b:index(l.target)}));
  const member=ids.map(id=>shown.some(c=>c.file.id===id));
  const bounds=new Box3();
  for(const {rect:r} of faces){
    bounds.expandByPoint(new Vector3(r.left,r.top,0));
    bounds.expandByPoint(new Vector3(r.right,r.bottom,0));
  }
  const scratch:{dispose?:()=>void}={};
  // Use the same isosurface in a coordinate system attached to the card plane.
  // At full extension the only non-negative samples are on the actual folder.
  function draw(mesh:Mesh,t:number){
    const lift=ease((t-.65)/.29), progress=ease((.63-t)/.48);
    const points=nodes.map(point);
    const box=new Box3().setFromPoints(points.filter((_,i)=>member[i]||lift>0));
    if(progress>0)box.union(bounds);
    const origin=box.getCenter(new Vector3());
    const size=Math.max(60,box.getSize(new Vector3()).length()*.56);
    const norm=(p:Vector3)=>p.clone().sub(origin).divideScalar(size);
    const first=points.map(norm);
    const k=pitch/size;
    const strength=member.map(b=>b?1-progress:lift);
    const sheet=(x:number,y:number)=>{
      x=x*size+origin.x;y=y*size+origin.y;
      let best=-1e6;
      for(const {limit,points,rect,branches} of faces){
        const d=limit(x,y);
        if(d<best)continue;
        const reach=progress*Math.hypot(rect.width,rect.height)*.77;
        for(const {a,dx,dy,length2} of branches){
          const u=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/length2));
          best=Math.max(best,Math.min(d,reach*.8-Math.hypot(x-a.x-dx*u,y-a.y-dy*u)));
        }
        for(const p of points)best=Math.max(best,Math.min(d,reach-Math.hypot(x-p.x,y-p.y)));
      }
      return best/size;
    };
    const geom=membrane({points:first,radii:radii.map(r=>r/size),pitch:k,
      morph:{strength,progress,origin:-origin.z/size,sheet,scratch}},"linked",pairs);
    if(mesh.geometry!==initial.geometry)mesh.geometry.dispose();
    mesh.geometry=geom;
    mesh.matrixAutoUpdate=false;
    mesh.matrix.copy(plane).multiply(new Matrix4().makeTranslation(origin.x,origin.y,origin.z))
      .scale(new Vector3(size,size,size));
    mesh.matrixWorldNeedsUpdate=true;
    return geom.attributes.position.count/3;
  }
  return {draw:(t:number)=>draw(skin,t),faces,
    restore(){
      scratch.dispose?.();
      if(skin.geometry!==initial.geometry)skin.geometry.dispose();
      skin.geometry=initial.geometry;
      skin.matrixAutoUpdate=true;
      skin.updateMatrix();
      for(const {band} of faces)delete band.dataset.skin;
    }};
}
