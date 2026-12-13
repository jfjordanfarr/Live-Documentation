/** Reveal the files behind the connection the reader found. Never choose among different file pairs for them. */
import type {WorldMapView} from "./worldMap";
import {connection} from "./crossing";

export function explore(board:WorldMapView){
  const world=document.getElementById("view-world")!;
  const model=board.model!,api=board.api!;
  let shown:ReturnType<typeof connection>|undefined;
  let wire:SVGPathElement|null=null;
  let task=0;
  function draw(){
    task=0;
    const state=api.state();
    // A guided trip carries its own stroke. Only connect rooms whose files are on display.
    const key=world.dataset.travel || document.querySelector("#brief[open]") ? null : state.pinned??state.hover;
    const roads=model.roads.filter(r=>r.kind==="call"&&r.lines.length&&(
      key?.kind==="road" ? key.id===r.id :
      key?.kind==="door" && (key.id==="uses:"+r.from+":"+r.to || key.id==="offers:"+r.to+":"+(r.door?.name??"from "+r.from))));
    const road=roads.length===1 ? roads[0] : undefined;
    const visible=road && [road.from,road.to].every(name=>
      world.querySelector('.w-piece[data-piece="'+CSS.escape(name)+'"] foreignObject'));
    const path=visible?world.querySelector<SVGPathElement>('[data-road="'+CSS.escape(road.id)+'"] .w-road-hit'):null;
    if(path!==wire){
      shown?.dispose();shown=undefined;
      wire=path;
      const first=road?.lines[0];
      if(road&&path&&first&&road.lines.every(l=>l.from===first.from&&l.to===first.to)){
        const caller=model.pieces.find(p=>p.name===road.from&&p.files.includes(first.from));
        const service=model.pieces.find(p=>p.name===road.to&&p.files.includes(first.to));
        if(caller&&service)shown=connection(world,path,{piece:service,file:first.to},{piece:caller,file:first.from},true);
      }
    }
    shown?.draw();
  }
  const update=()=>{task||=requestAnimationFrame(draw)};
  const changes=new MutationObserver(update);
  changes.observe(world.querySelector("svg.world")??world.querySelector<SVGGElement>(".w-layer-blocks")!.ownerSVGElement!,{
    attributes:true,subtree:true,attributeFilter:["class","transform","viewBox"],childList:true
  });
  const size=new ResizeObserver(()=>{wire=null;shown?.dispose();shown=undefined;update()});
  size.observe(world);
  return ()=>{cancelAnimationFrame(task);changes.disconnect();size.disconnect();shown?.dispose();};
}
