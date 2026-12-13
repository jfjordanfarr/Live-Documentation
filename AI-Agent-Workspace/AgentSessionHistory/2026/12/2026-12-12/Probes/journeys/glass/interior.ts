/** A small orthographic picture for the board. Cache the leaves, then flatten each connected group into its parent. */
import {Color,Vector3} from "three";
import {activePalette, rgba, type Colour} from "../palette";
import type { ForceGraphTuning } from "../types";
import {spatialNodeStyle} from "./forceGraphAppearance";
import {spatialNodeRadius} from "./forceGraphLayout";
import {hasExternalDoorway} from "./forceGraphLighting";
import {placePiece, silhouette} from "./worldMap/layout";
import {cuboidFaces, depthOf, project, ring, type Camera, type Point2, type Point3} from "./worldMap/projection";
import type { WorldPiece } from "./worldMap/model";
import {inside, type arrangement} from "./field";

type Room=ReturnType<ReturnType<typeof arrangement>["room"]>;
const origin={x:0,y:0};
const span=160;
function layer(size:number) {
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext("2d")!;
  ctx.translate(size/2,size/2);
  ctx.scale(size/span,size/span);
  return ctx;
}
function polygon(vertices:Point2[]){
  const path=new Path2D();
  vertices.forEach(([x,y],i)=>i ? path.lineTo(x,y) : path.moveTo(x,y));
  path.closePath();
  return path;
}
const tint=(a:Colour,b:Colour,t:number)=>("#"+new Color(a).lerp(new Color(b),t).getHexString()) as Colour;
const sprites=new Map<string,HTMLCanvasElement>();
function cell(colour:Colour,lit:boolean,sun:boolean,hollow:boolean) {
  const palette=activePalette();
  const highlight=lit ? palette.doorway[sun?"sun":"moon"].beam : palette.scene.directionalLight;
  const key=[colour,highlight,hollow,palette.ground.shade].join("/");
  const saved=sprites.get(key);
  if(saved) return saved;
  const c=layer(80);
  const gradient=c.createRadialGradient(-25,-38,1,0,0,80);
  gradient.addColorStop(0,tint(colour,highlight,.96));
  gradient.addColorStop(.28,tint(colour,highlight,lit?.64:.19));
  gradient.addColorStop(.62,colour);
  gradient.addColorStop(.94,tint(colour,palette.ground.shade,.76));
  gradient.addColorStop(1,colour);
  c.beginPath(); c.arc(0,0,79,0,Math.PI*2);
  if(hollow) { c.moveTo(53,0); c.arc(0,0,53,0,Math.PI*2,true); }
  c.fillStyle=gradient;
  c.fill();
  sprites.set(key,c.canvas);
  return c.canvas;
}
export function bake(piece:WorldPiece,room:Room,camera:Camera,tuning:ForceGraphTuning,sun:boolean,openings:number,size:number){
  const box=placePiece(piece.name,piece.shape,[0,0]);
  box.z0=-box.h/2;
  const outline=polygon(silhouette(camera,origin,box));
  const clip=(s:number,c:CanvasRenderingContext2D)=>{
    c.scale(s,s); c.clip(outline); c.scale(1/s,1/s);
  };
  const palette=activePalette(), wall=palette.world[sun?"light":"dark"];
  const sky=palette.doorway[sun?"sun":"moon"], light=openings/(openings+3);
  const ink=tint(palette.scene.ground,wall.faceLight,.018+light*.16);
  const context=layer(size);
  const xy=(p:Point3)=>project(camera,origin,...p);
  const faces=box.form==="tank" ? [ring(0,0,box.r,box.z0)] :
    cuboidFaces(camera,origin,box).filter(f=>depthOf(camera,origin,...f.normal)<0).map(f=>f.points);
  context.fillStyle=ink; context.fill(outline);
  for(const vertices of faces){
    const face=polygon(vertices.map(xy));
    const floor=vertices.every(p=>p[2]===box.z0);
    const grad=context.createLinearGradient(0,-64,0,59);
    grad.addColorStop(0,tint(ink,sky.beam,.05+.16*light));
    grad.addColorStop(.65,ink);
    grad.addColorStop(1,tint(ink,palette.ground.shade,.55));
    context.fillStyle=floor?tint(ink,palette.ground.shade,.49):grad;
    context.fill(face);
    context.lineWidth=.4;
    context.strokeStyle=rgba(wall.faceLight,.25);context.stroke(face);
  }
  const {centre,scale,headroom}=inside(piece,room.nodes,tuning);
  const points=room.nodes.map(n=>{
    const v=new Vector3(n.x!,n.y!,n.z!).sub(centre);
    const pos:Point3=[v.x*scale,v.z*scale,v.y*scale*headroom];
    const [x,y]=xy(pos);
    const r=Math.min(7.8,Math.max(2.7,scale*spatialNodeRadius(n,tuning)*1.7));
    const lit=hasExternalDoorway(room.source.get(n.id),{roomShape:piece.shape==="drum"?"drum":piece.shape==="tile"?"tile":"cube"});
    const style=spatialNodeStyle(n.archetype);
    const [a,b]=xy([pos[0],pos[1],box.z0]);
    context.beginPath();context.ellipse(a,b,r*1.1,r*Math.sin(camera.phi),0,0,Math.PI*2);
    context.fillStyle=rgba(palette.ground.shade,.46);context.fill();
    if(lit){
      const [u,v]=xy([pos[0],pos[1],-box.z0]);
      const beam=context.createLinearGradient(u,v,x,y);
      beam.addColorStop(0,rgba(sky.beam,.54));
      beam.addColorStop(1,rgba(sky.wash,.09));
      context.fillStyle=beam; context.fill(polygon([[u-r,v],[u+r,v],[x+r*1.4,y],[x-r*1.4,y]]));
      context.fillStyle=sky.beam;context.fillRect(u-r,v-0.65,r*2,1.3);
    }
    return {id:n.id,x,y,r,depth:depthOf(camera,origin,...pos),lit,style};
  });
  const byId=new Map(points.map(p=>[p.id,p]));
  const neighbours=new Map(points.map(p=>[p.id,new Set<string>()]));
  const edges=room.links.map(link=>{
    const [a,b]=[link.source,link.target].map(n=>typeof n==="string"?n:n.id);
    neighbours.get(a)!.add(b); neighbours.get(b)!.add(a);
    return [byId.get(a)!,byId.get(b)!];
  });
  const pending=new Set(byId.keys());
  const bags=[];
  for(const file of points){
    if(!pending.delete(file.id))continue;
    const ids=new Set([file.id]);
    for(const id of ids)for(const n of neighbours.get(id)!)if(pending.delete(n))ids.add(n);
    const nodes=points.filter(p=>ids.has(p.id)).sort((a,b)=>a.depth-b.depth);
    bags.push({ids,nodes,depth:nodes.reduce((s,p)=>s+p.depth,0)/nodes.length});
  }
  // Paint each connected set separately. No invented bridge to an isolated project file.
  const group=layer(size);
  for(const {ids,nodes} of bags.sort((a,b)=>a.depth-b.depth)){
    group.clearRect(-80,-80,span,span);
    const links=new Path2D();
    for(const [a,b] of edges)if(ids.has(a.id)){
      links.moveTo(a.x,a.y);links.lineTo(b.x,b.y);
    }
    const rim=new Path2D(links);
    for(const {x,y,r} of nodes){rim.moveTo(x+r,y);rim.arc(x,y,r,0,2*Math.PI);}
    const film=tint(nodes[0].style.color,wall.faceLight,.42);
    group.lineCap="round";group.lineJoin="round";
    for(const [width,alpha] of [[8,.17],[6,.11],[4,.08]]){
      group.lineWidth=width;group.strokeStyle=rgba(film,alpha);group.stroke(rim);
    }
    group.strokeStyle=rgba(palette.scene.directionalLight,.8);
    group.lineWidth=.64;group.stroke(links);
    for(const {x,y,r,style,lit} of nodes) {
      group.save();
      if(lit){group.shadowColor=sky.beam;group.shadowBlur=size*.023;}
      group.drawImage(cell(style.color,lit,sun,!!style.hollow),x-r,y-r,2*r,2*r);
      group.restore();
    }
    context.drawImage(group.canvas,-80,-80,span,span);
  }
  // Keep the skin and ports separate. A change of finish or selection never asks for a new layout.
  const face=layer(size);
  clip(.89,face);
  face.drawImage(context.canvas,-80,-80,span,span);
  face.strokeStyle=rgba(wall.faceLight,.56);face.lineWidth=1.1;
  face.scale(.888,.888);face.stroke(outline);
  return {image:face.canvas,clip,points:points.map(({id,x,y})=>({id,x,y})),groups:bags.length};
}

export type Finish="solid"|"windows"|"frost"|"cut"|"all";
export function print(bag:ReturnType<typeof bake>,finish:Finish,ports:{x:number,y:number,round:boolean}[]){
  const c=layer(bag.image.width);
  if(finish==="cut"||finish==="all"){
    c.drawImage(bag.image,-80,-80,span,span);
  } else {
    bag.clip(.965,c);
    if(finish==="frost"){
      c.save();c.globalAlpha=.6;
      c.filter="blur("+(bag.image.width*.018)+"px)";
      c.drawImage(bag.image,-80,-80,span,span);c.restore();
    }
    const panes=new Path2D();
    for(const {x,y,round} of ports) {
      if(round){panes.moveTo(x+9,y);panes.arc(x,y,9,0,2*Math.PI);}
      else panes.rect(x-8,y-8,16,16);
    }
    c.clip(panes);
    c.drawImage(bag.image,-80,-80,span,span);
  }
  return c.canvas;
}
