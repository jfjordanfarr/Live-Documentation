/** Compare the same settled rooms on the working board, without repainting during a pan or blocking any door. */
import {activePalette} from "../palette";
import type {ExplorerGraphPayload} from "../../shared/types";
import type {ForceGraphTuning} from "../types";
import type {WorldMapView} from "./worldMap";
import type {WorldPiece} from "./worldMap/model";
import {arrangement} from "./field";
import {bake,print,type Finish} from "./interior";

export function glassBoard(board:WorldMapView, graph:ExplorerGraphPayload, tuning:()=>ForceGraphTuning,reset:()=>void){
  const world=document.getElementById("view-world")!;
  board.render();
  const api=board.api!, model=board.model!;
  const pieces=model.pieces.filter(p=>p.files.length&&!p.imagined);
  const roads=model.roads.filter(r=>r.kind==="call"&&r.lines.length);
  const openings=(piece:WorldPiece)=>new Set(roads.flatMap(r=>r.from===piece.name?["uses:"+r.to]:
    r.to===piece.name?["offers:"+(r.door?.name ?? "from "+r.from)]:[])).size;
  const bar=document.createElement("div");
  bar.id="glass-bar"; bar.hidden=true;
  const line=document.createElement("div");
  const choices=document.createElement("div");
  bar.append(choices,line);
  world.append(bar);
  let target="";
  let follow:((file:string,next?:string)=>void)|undefined;
  const abort=new AbortController(), {signal}=abort;
  const options=(label:string,items:string[][],parent:HTMLElement)=>{
    const control=document.createElement("select");
    control.setAttribute("aria-label",label);
    control.title=label;
    for(const [value,text] of items)control.add(new Option(text,value));
    parent.append(control);
    return control;
  };
  const button=(title:string,caption:string,action:()=>void,container=line)=>{
    const b=document.createElement("button");
    b.type="button";b.title=title;b.setAttribute("aria-label",title);b.textContent=caption;
    b.addEventListener("click",action);container.append(b);
    return b;
  };
  const finishes=new Map<Finish,HTMLButtonElement>();
  let finish:Finish="cut";
  for(const [id,name] of [["solid","Solid"],["windows","Panes"],["frost","Frost"],["cut","Cutaway"],["all","Clear"]] as const){
    const b=button(name,name,()=>{
      finish=id;
      for(const [k,el] of finishes)el.setAttribute("aria-pressed",String(k===finish));
      paint();
    },choices);
    b.setAttribute("aria-pressed",String(finish===id));
    finishes.set(id,b);
  }
  const row=document.createElement("div");
  bar.append(row);
  const subject=options("Frame system",[["","All systems"],...pieces.map(p=>[p.name,p.name])],line);
  const label=(name:string)=>{
    const text=document.createElement("label");
    text.textContent=name;
    row.append(text);
    return text;
  };
  const layout=options("Room layout",[["flow","Flow"],["singles","Singles"],["estate","Estate"],["free","Free"]],label("Gravity"));
  const lens=options("View at the cards",[["level","Level"],["bank","Height"],["match","Cards"]],label("View"));
  const turn=button("Turn the board by a quarter","↻",()=>{void api.rotate(1)});
  button("Look down or across","↕",()=>{
    const state=api.state();
    void api.orbit(state.theta*180/Math.PI,state.phi>Math.PI/3?30:82);
  });
  button("Change sky","◐",()=>api.theme(api.state().theme==="light"?"dark":"light"));
  const enter=button("Go inside","Enter",()=>{
    const p=pieces.find(p=>p.name===target);
    if(!p||!follow)return;
    // Follow two files meeting inside the piece, preferring an entry, then a connected caller.
    const candidates=field.room(p).pairs;
    const pair=candidates.find(([id])=>field.profile.get(id)?.door)||candidates[0]||p.files.slice(0,1);
    const [first,next]=pair;
    world.dataset.inside=world.dataset.entry=p.name;
    bar.hidden=true;
    delete world.dataset.glass;
    cancelAnimationFrame(flight);
    if(api.state().pinned)api.unpin();
    api.hover(null);
    follow(first,next);
  });
  const movement=()=>!matchMedia("(prefers-reduced-motion: reduce)").matches;
  let flight=0;
  function focus(name:string){
    if(api.state().pinned)api.unpin();
    subject.value=target=name;
    enter.disabled=!name;
    cancelAnimationFrame(flight);
    api.hover(null);
    if(!name){api.fit();paint();return;}
    const {width,height,left,top}=world.getBoundingClientRect();
    const from=api.camera();
    const pt=api.screenPointOf(name);
    const k=Math.max(.9,Math.min(width/184,(height-125)/172));
    const cx=(pt[0]-left-from.x)/from.k, cy=(pt[1]-top-from.y)/from.k;
    const start=performance.now();
    function tick(now:number){
      const t=movement()?Math.max(0,Math.min(1,(now-start)/500)):1;
      const a=t*t*(3-2*t);
      const scale=from.k*(k/from.k)**a;
      api.placeCamera({x:(pt[0]-left)*(1-a)+width/2*a-cx*scale,y:(pt[1]-top)*(1-a)+(height-bar.offsetHeight)*a/2-cy*scale,k:scale});
      if(t<1)flight=requestAnimationFrame(tick);
    }
    paint();
    flight=requestAnimationFrame(tick);
  }
  subject.onchange=()=>focus(subject.value);
  let params=tuning();
  let field=arrangement(graph,params,"hyphae");
  const cache=new Map<string,{angle:string,bag:ReturnType<typeof bake>,finish?:string,surface?:HTMLCanvasElement}>();
  layout.onchange=()=>{
    reset();
    params=tuning();
    field=arrangement(graph,params,layout.value==="singles"?"singles":layout.value==="estate"?"estate":layout.value==="free"?"free":"hyphae");
    cache.clear();paint();
  };
  bar.addEventListener("keydown",e=>{if(e.key!=="Escape")e.stopPropagation()});
  world.addEventListener("glass",event=>{
    follow=(event as CustomEvent).detail;
    world.dataset.glass="";
    bar.hidden=false;
    focus(target||"gateway");
    turn.focus({preventScroll:true});
  },{signal});
  world.addEventListener("keydown",e=>{
    if(!bar.hidden&&e.key==="Escape"&&!api.state().pinned){e.preventDefault();document.getElementById("brief-open")?.click();}
  },{signal,capture:true});
  document.addEventListener("click",e=>{
    if((e.target as Element).closest("#brief-open")){
      bar.hidden=true;
      delete world.dataset.glass;
      cancelAnimationFrame(flight);
    }
  },{signal,capture:true});
  const svg="http://www.w3.org/2000/svg";
  const layer=world.querySelector(".w-layer-blocks")!;
  function paint(redrawn=false){
    const state=api.state();
    const current=[state.theta,state.phi].join("/");
    if(redrawn&&!bar.hidden&&target&&!state.pinned){
      // World normally turns about a point on the ground. In close-up the piece, above that point,
      // can travel out of the picture. Keep its centre above the controls as the view turns.
      const rect=world.getBoundingClientRect();
      const [x,y]=api.screenPointOf(target), at=api.camera();
      api.placeCamera({k:at.k,x:at.x+rect.left+rect.width/2-x,y:at.y+rect.top+(rect.height-bar.offsetHeight)/2-y});
    }
    const active=state.pinned??state.hover;
    const door=active?.kind==="door"?Array.from(world.querySelectorAll<SVGGElement>(".w-door-group")).find(g=>g.dataset.door===active.id):undefined;
    const key=active?.kind==="piece"?active.id:door?.dataset.piece;
    const selected=world.dataset.inside||(state.pinned?key:undefined)||(!bar.hidden&&target)||key;
    const angle=[current,state.theme,activePalette().ground.page].join("/");
    for(const piece of pieces){
      const name=piece.name;
      const group=layer.querySelector<SVGGElement>('.w-piece[data-piece="'+CSS.escape(name)+'"]');
      if(!group)continue;
      const host=group.querySelector("foreignObject");
      const mode=finish==="cut"&&name!==selected?"solid":finish;
      if(mode==="solid"){host?.remove();continue;}
      let entry=cache.get(name);
      if(!entry||entry.angle!==angle){
        const room=field.room(piece);
        entry={angle,bag:bake(piece,room,state,params,state.theme==="light",openings(piece),448)};
        cache.set(name,entry);
      }
      // The same projected outline as the keyboard stop, including the tank's two rims.
      const hull=world.querySelector<SVGPolygonElement>('.w-focus[data-focus="'+CSS.escape(name)+'"] polygon');
      if(!hull?.points.length)continue;
      const points=Array.from(hull.points);
      const x0=Math.min(...points.map(p=>p.x)), y0=Math.min(...points.map(p=>p.y));
      const w=Math.max(...points.map(p=>p.x))-x0, h=Math.max(...points.map(p=>p.y))-y0;
      if(entry.finish!==mode||!entry.surface){
        const ports=Array.from(world.querySelectorAll<SVGElement>('.w-door-group[data-piece="'+CSS.escape(name)+'"] .w-door:not(.ghost):not(.declared)')).map(d=>{
          const [x,y]=d.dataset.fixed!.split(",").map(Number);
          return {x:x-x0-w/2,y:y-y0-h/2,round:d.tagName==="circle"};
        });
        entry.surface=print(entry.bag,mode,ports);
        entry.finish=mode;
      }
      if(host?.firstElementChild===entry.surface)continue;
      host?.remove();
      const panel=document.createElementNS(svg,"foreignObject");
      panel.setAttribute("pointer-events","none");
      panel.setAttribute("aria-hidden","true");
      panel.setAttribute("x",String(x0));panel.setAttribute("y",String(y0));
      panel.setAttribute("width",String(w));panel.setAttribute("height",String(h));
      panel.dataset.points=JSON.stringify(entry.bag.points);
      panel.dataset.groups=String(entry.bag.groups);
      panel.dataset.finish=mode;
      panel.dataset.angle=angle;
      panel.dataset.openings=String(openings(piece));
      const canvas=entry.surface;
      Object.assign(canvas.style,{display:"block",width:"160px",height:"160px",marginLeft:(w-160)/2+"px",marginTop:(h-160)/2+"px",pointerEvents:"none"});
      panel.append(canvas);
      group.append(panel);
    }
  }
  const observer=new MutationObserver(records=>{
    // The last frame of a turn draws twice at the same bearing. Both draws need the same pivot.
    const redrawn=records.some(r=>r.target===layer);
    if(redrawn||records.some(r=>r.type==="attributes"&&(r.target as Element).matches(".w-piece")))paint(redrawn);
  });
  observer.observe(layer,{subtree:true,childList:true,attributes:true,attributeFilter:["class"]});
  paint();
  return {
    paint,openings,
    mode:()=>lens.value==="level"?layout.value:lens.value,
    room:(piece:WorldPiece)=>field.room(piece),
    dispose(){abort.abort();observer.disconnect();cancelAnimationFrame(flight);bar.remove();cache.clear();}
  };
}
