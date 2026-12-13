/** One verified board connection. Carry each end through its own port to the file in that room. */
import {activePalette} from "../palette";
import type {WorldPiece} from "./worldMap/model";
import type {glassBoard} from "./glass";
import type {createTravelRoom} from "./travel-room";

type XY={x:number,y:number};
type Visit=ReturnType<ReturnType<typeof createTravelRoom>["visit"]>;
export type End={piece:WorldPiece,file:string};
const svg="http://www.w3.org/2000/svg";
const mix=(a:XY,b:XY,t:number)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const line=(p:XY)=>p.x+","+p.y;

// The miniature IS the outside view of the live room. Take its picture before reusing
// the single WebGL context for the other half. The resting wall stays on the piece.
export function photograph(lens:ReturnType<typeof glassBoard>,room:ReturnType<typeof createTravelRoom>,end:End){
  const scale=4, span=160*scale;
  const view=room.visit(end.piece,end.file,new DOMRect(0,0,span,span),scale);
  view.draw(0);
  const camera=view.renderer.renderer().domElement;
  const points=view.project().files.map(({id,x,y})=>({id,x:x/scale-80,y:y/scale-80}));
  lens.frame(end.piece.name,camera,room.holder.dataset.ground!,points);
}

export function connection(world:HTMLElement, road:SVGPathElement, a:End, b:End,free=false) {
  const area=world.getBoundingClientRect(), colours=activePalette();
  const layer=document.createElementNS(svg,"svg");
  layer.id="through";
  layer.setAttribute("aria-hidden","true");
  Object.assign(layer.style,{left:area.left+"px",top:area.top+"px",width:area.width+"px",height:area.height+"px"});
  const add=<K extends keyof SVGElementTagNameMap>(kind:K,attributes:Record<string,string|number>)=>{
    const item=document.createElementNS(svg,kind);
    for(const [k,v] of Object.entries(attributes))item.setAttribute(k,String(v));
    layer.append(item);
    return item;
  };
  const gradient=add("linearGradient",{id:"crossing-colour",gradientUnits:"userSpaceOnUse"});
  for(const [offset,ink] of [["25%",colours.role.offers],["75%",colours.role.uses]]){
    gradient.append(add("stop",{offset,"stop-color":ink}));
  }
  const rim=add("path",{fill:"none",stroke:colours.ground.surface,"stroke-width":6});
  const edge=add("path",{id:"through-line",fill:"none",stroke:"url(#crossing-colour)","stroke-width":3.5});
  const square=add("rect",{x:-5,y:-5,width:10,height:10,stroke:colours.role.offers,fill:colours.ground.surface,"stroke-width":3});
  const circle=add("circle",{r:5,stroke:colours.role.uses,fill:colours.ground.surface,"stroke-width":3});
  const names=document.createElement("div");
  names.id="through-names";
  names.inert=true;
  names.style.cssText=layer.style.cssText;
  const tags=[a,b].map(({file,piece})=>{
    const tag=document.createElement("span");
    tag.className="force-graph-label";
    tag.dataset.room=piece.name;
    tag.textContent=file.split("/").pop()!;
    names.append(tag);
    return tag;
  });
  const ends=[a,b].map(({file},index)=>{
    const role=index?colours.role.uses:colours.role.offers;
    const point=add("circle",{r:5,stroke:colours.ground.surface,fill:role,"stroke-width":2});
    point.dataset.file=file;
    return point;
  });
  const len=road.getTotalLength();
  const path=Array.from({length:81},(_,i)=>road.getPointAtLength(len*i/80));
  const cell=(end:End)=>{
    const panel=world.querySelector<SVGForeignObjectElement>('.w-piece[data-piece="'+CSS.escape(end.piece.name)+'"] foreignObject')!;
    const item=JSON.parse(panel.dataset.points!).find((f:XY&{id:string})=>f.id===end.file);
    const box=panel.firstElementChild!.getBoundingClientRect();
    return {x:box.left+box.width*(.5+item.x/160),y:box.top+box.height*(.5+item.y/160)};
  };
  const local=(p:XY)=>({x:p.x-area.left,y:p.y-area.top});
  const place=(item:SVGElement,p:XY)=>item.setAttribute("transform","translate("+line(p)+")");
  if(free){
    for(const node of [layer,names])Object.assign(node.style,{position:"absolute",left:"0",top:"0",zIndex:"1"});
    world.append(layer,names);
  }else document.body.append(layer,names);
  // The road runs from offer to use in either direction of travel. Never reverse the roles.
  function draw(live?:{file:string,point:XY},fold?:{sample:XY[],weight:number}) {
    const ctm=road.getScreenCTM()!;
    const board=path.map(p=>local(p.matrixTransform(ctm)));
    const at=(end:End)=>local(end.file===live?.file?live.point:cell(end));
    const points=[at(a),...board,at(b)];
    if(fold){
      const {sample,weight}=fold;
      const last=sample.length-1;
      for(let i=0;i<points.length;i++){
        const index=Math.round(i*last/(points.length-1));
        points[i]=mix(sample[index],points[i],weight);
      }
      layer.style.opacity=String(Math.min(1,weight*5));
    }else layer.style.opacity="1";
    const start=points[0], finish=points[points.length-1];
    const src=points[1], dst=points[points.length-2];
    names.hidden=!!fold;
    if(!fold){
      const boxes=[start,finish].map((p,i)=>{
        const tag=tags[i], width=tag.offsetWidth;
        // At overview scale the two names could otherwise lie on the wire between the files.
        const other=i?start:finish;
        const apart=free&&area.width>600&&Math.abs(other.x-p.x)<195&&Math.abs(other.y-p.y)<95;
        const near=apart ? other.x>p.x ? p.x-width-10 : p.x+10 : p.x-width/2;
        const x=Math.max(5,Math.min(area.width-width-5,near));
        const y=p.y-tag.offsetHeight-12;
        tag.style.transform="translate("+x+"px,"+y+"px)";
        tag.style.opacity=String(Math.min(1,Math.max(0,Math.min(p.x,area.width-p.x,y,area.height-p.y)/22)));
        return {x,y,width,height:tag.offsetHeight};
      });
      if(Math.abs(boxes[0].y-boxes[1].y)<boxes[0].height+3 && Math.abs(boxes[0].x-boxes[1].x)<Math.max(boxes[0].width,boxes[1].width)+3)
        tags[live?.file===b.file?0:1].style.opacity="0";
    }
    const d="M"+points.map(line).join("L");
    for(const stroke of [edge,rim])stroke.setAttribute("d",d);
    for(const [k,v] of Object.entries({x1:src.x,y1:src.y,x2:dst.x,y2:dst.y}))gradient.setAttribute(k,String(v));
    place(square,src);place(circle,dst);
    place(ends[0],start);place(ends[1],finish);
    for(const el of [square,circle,...ends])el.style.opacity=String(fold?.weight??1);
  }
  return {draw,provider:a.file,consumer:b.file,dispose(){names.remove();layer.remove();}};
}
