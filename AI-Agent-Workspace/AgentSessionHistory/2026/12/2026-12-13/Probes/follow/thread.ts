/** Keep one selected reference on the shared road. Different operations can use
 * precisely the same two files and even the same hole in one of their walls. */
import {type PerspectiveCamera,Float32BufferAttribute,Color,CubicBezierCurve3,Group,SphereGeometry,LineCurve3,Mesh,MeshBasicMaterial,TubeGeometry,Vector3} from "three";
import {activePalette} from "../palette";
import type {Opening} from "./panes";
import type {SpatialNode} from "./forceGraphLayout";
import type {WorldRoad} from "./worldMap/model";

type Coordinate=[number,number,number];
export type Contact={system:string;port:string;file:string;row?:string;role:Opening["role"]};
export type Trip={key:string;name:string;ends:[Contact,Contact];curve:Coordinate[];road:string};
const basename=(p:string)=>p.slice(p.lastIndexOf("/")+1);

export function trips(world:HTMLElement) {
  const paths=Array.from(world.querySelectorAll<SVGPathElement>(".w-road[data-trip]"));
  const choices=paths.flatMap(el=>JSON.parse(el.dataset.trip!) as Trip[]);
  const group=(t:Trip)=>paths.find(p=>p.parentElement?.dataset.road===t.road)?.parentElement;
  function mark(t?:Trip){
    if(t)world.dataset.follow=t.key;else delete world.dataset.follow;
    for(const p of paths)p.parentElement!.classList.toggle("held",!!t&&p.parentElement===group(t));
  }
  function closest(x:number,y:number){
    let best=10,trip:Trip|undefined;
    for(const p of paths){
      const matrix=p.getScreenCTM();
      if(!matrix)continue;
      const k=Math.hypot(matrix.a,matrix.b);
      const len=p.getTotalLength();
      const at=new DOMPoint(x,y).matrixTransform(matrix.inverse());
      for(let i=0;i<=len;i+=Math.max(1,len/75)){
        const a=p.getPointAtLength(i);
        const d=k*Math.hypot(at.x-a.x,at.y-a.y);
        if(d>=best)continue;
        best=d;
        const candidates=choices.filter(t=>p.parentElement?.dataset.road===t.road);
        trip=candidates.length===1?candidates[0]:undefined;
      }
    }
    return trip;
  }
  return {choices,mark,closest,carried:choices.find(t=>t.key===world.dataset.follow)};
}

export function describe(r:WorldRoad,key:string,curve:Coordinate[],outlet:string,inlet:string,
  rows:{from?:string;to?:string},i:number):Trip {
  const line=r.lines[i];
  return {key,road:r.id,curve,name:r.door?.name??line.label,ends:[
    {role:"uses",system:r.from,port:outlet,file:line.from,row:rows.from},
    {role:"offers",system:r.to,port:inlet,file:line.to,row:rows.to}
  ]};
}

export function caption(end:Contact) {
  return [end.system,basename(end.file),end.row].filter(Boolean).join(" · ");
}

// Keep the proof as specific as the scan, including a file-level start.
// If the visible slice does not have a single such path, leave it untouched.
export function markRoute(map:HTMLElement,t?:Trip) {
  const wires=Array.from(map.querySelectorAll<SVGElement>(".connection-path"));
  const held=t?wires.filter(p=>{
    const [from,to]=t.ends;
    const d=p.dataset;
    return d.sourceId===from.file&&d.targetId===to.file&&
      (d.sourceSymbol??"")===(from.row??"")&&(d.targetSymbol??"")===(to.row??"");
  }):[];
  map.classList.toggle("following",held.length===1);
  for(const p of wires)p.classList.toggle("held",held.length===1&&p===held[0]);
  for(const row of map.querySelectorAll<HTMLElement>(".symbol-row")){
    row.classList.toggle("called",!!t?.ends.some(e=>e.row&&e.file===row.closest<HTMLElement>(".node-card")?.dataset.id&&e.row===row.dataset.symbol));
  }
  return held.length;
}

/** Put the visible part of the wire inside the depth-tested scene. The wall
 * itself hides it when viewed from the side. Move the contact to the sill on
 * approach so the eye can pass through the opening without crossing the cable. */
export function cable(shell:Group,trip:Trip,end:Contact,port:Opening,node:SpatialNode,eye:PerspectiveCamera,area:DOMRect) {
  const shape=trip.curve.map(([x,z,y])=>new Vector3(x,y,z));
  if(end.role==="uses")shape.reverse();
  const centre=new Vector3(...port.centre);
  const offset=centre.clone().sub(shape[0]);
  const [a,b,c,d]=shape.map(v=>v.add(offset));
  const colour=new Color(activePalette().role[end.role]);
  const distant=new Color(activePalette().role[end.role==="uses"?"offers":"uses"]);
  const tones=Array.from({length:81},(_,i)=>colour.clone().lerp(distant,i/80).toArray());
  const tint=new Float32BufferAttribute(tones.flatMap(c=>Array(11).fill(c).flat()),3);
  const outer=new Mesh(new TubeGeometry(new CubicBezierCurve3(a,b,c,d),80,.45,10,false),
    new MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}));
  const inner=new Mesh(new TubeGeometry(new LineCurve3(a,a.clone().add(new Vector3(0,1,0))),12,.44,10,false),
    new MeshBasicMaterial({color:colour,transparent:true,depthWrite:false}));
  const contact=new Mesh(new SphereGeometry(.46,16,12),inner.material);
  outer.renderOrder=9;inner.renderOrder=contact.renderOrder=10;
  shell.add(inner,outer,contact);
  let last=-1,previous=new Vector3(NaN,NaN,NaN);
  // A turn towards this opening changes the projection of just this room.
  // Keep the other contact on the building still visible on the board.
  const road=document.querySelector<SVGPathElement>(".w-road-group.held .w-road[data-trip]");
  function draw(progress:number,weight=1) {
    const lift=Math.min(1,Math.max(0,(progress-.08)/.33));
    const start=a.clone().add(new Vector3(0,-port.span*.37*lift,0));
    const target=new Vector3(node.x!,node.y!,node.z!).sub(shell.position).divideScalar(shell.scale.x);
    const changed=last!==lift;
    if(changed||progress<=.63){
      const tip=d.clone(),bend=c.clone();
      const frame=road?.getScreenCTM();
      if(road&&frame&&progress<.47){
        const remote=road.getPointAtLength(end.role==="uses"?0:road.getTotalLength()).matrixTransform(frame);
        // Route in front of the corner. Project the sill into view space,
        // then take an equally deep plane for both far control points.
        const sill=shell.localToWorld(start.clone()).applyMatrix4(eye.matrixWorldInverse);
        sill.z+=Math.min(port.span*1.65*shell.scale.x,Math.max(0,(-sill.z-eye.near)*.75));
        const z=sill.applyMatrix4(eye.projectionMatrix).z;
        const spot=new Vector3(2*(remote.x-area.left)/area.width-1,1-2*(remote.y-area.top)/area.height,z);
        const t=Math.max(0,Math.min(1,(.47-progress)/.115));
        const delta=shell.worldToLocal(spot.unproject(eye)).sub(d).multiplyScalar(t*t*(3-2*t));
        tip.add(delta);
        const control=shell.localToWorld(c.clone()).project(eye);
        control.z=z;
        const guide=shell.worldToLocal(control.unproject(eye)).lerp(tip,.68);
        bend.lerp(guide,t*t*(3-2*t));
      }
      // Once the distant building has gone, its line continues out of view.
      // A short connection on the side of a drum can end just inside the frame.
      if(progress>.36&&progress<.63){
        const tail=shell.localToWorld(tip.clone()).project(eye);
        const size=Math.max(Math.abs(tail.x),Math.abs(tail.y));
        if(size>0&&size<1.12&&tail.z<1){
          const scale=1+(1.12/size-1)*Math.min(1,(progress-.36)/.09);
          tip.copy(shell.worldToLocal(tail.set(tail.x*scale,tail.y*scale,tail.z).unproject(eye)));
        }
      }
      last=lift;
      outer.geometry.dispose();
      contact.position.copy(start);
      const tangent=start.clone().addScaledVector(centre.clone().setY(0).normalize(),port.span*1.35);
      outer.geometry=new TubeGeometry(new CubicBezierCurve3(start,b.clone().lerp(tangent,lift*.48),bend,tip),80,.45,10,false);
      outer.geometry.setAttribute("color",tint);
    }
    if(changed||!previous.equals(target)){
      previous.copy(target);
      inner.geometry.dispose();
      const midpoint=start.clone().lerp(target,.52);
      midpoint.y-=Math.min(4,port.span*.22);
      inner.geometry=new TubeGeometry(new CubicBezierCurve3(start,midpoint,midpoint,target),24,.45,10,false);
    }
    inner.material.opacity=weight;
    outer.material.opacity=Math.max(0,1-Math.max(0,progress-.49)/.14);
    outer.visible=outer.material.opacity>0;
    inner.visible=contact.visible=weight>0;
  }

  return {draw,dispose(){
    shell.remove(contact);contact.geometry.dispose();
    for(const mesh of [inner,outer]){shell.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();}
  }};
}
