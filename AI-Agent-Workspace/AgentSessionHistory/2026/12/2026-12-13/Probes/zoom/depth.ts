/** Compare sustained pressure with a fresh stroke at each end of the same three camera ranges. */
import {captureLocalScene} from "./perspectiveTransition";
import {foldInRoom} from "./fold-in-room";
import {photograph} from "./crossing";
import type {glassBoard} from "./glass";
import type {createTravelRoom} from "./travel-room";
import type {WorldMapView} from "./worldMap";
import type {WorldPiece} from "./worldMap/model";

type Camera={x:number;y:number;k:number};
const clamp=(t:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,t));
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const smooth=(t:number)=>t*t*(3-2*t);
const reduced=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
const stops=["2D","3D","World"];
const rest=[.35,2.5,5];
const frame=()=>new Promise<void>(done=>requestAnimationFrame(()=>done()));

export async function installDepth(board:WorldMapView,lens:ReturnType<typeof glassBoard>,room:ReturnType<typeof createTravelRoom>,
   piece:WorldPiece,file:string,centred:(piece:WorldPiece)=>Camera, initial=0, waiting=false) {
  const api=board.api!, holder=room.holder;
  const body=document.body, map=document.getElementById("view-map")!, world=document.getElementById("view-world")!;
  const viewport=document.getElementById("map-viewport")!;
  body.dataset.journey="still";
  world.dataset.travel="look";
  world.dataset.inside=piece.name;
  document.querySelector("main")!.inert=true;
  document.title="Gateway · semantic zoom";
  await document.fonts.ready;
  // Let the path and its wires settle before taking a copy at the widest view.
  if(body.dataset.depth==="loading")await new Promise(done=>setTimeout(done,600));
  await frame();
  const area=world.getBoundingClientRect(), {width:w,height:h}=area;
  api.fit();
  const home=api.camera(), centre=centred(piece);
  // Reserve room for the piece name as the board takes over.
  const inset=Math.min(1,(h-56)/h);
  centre.x=w/2+(centre.x-w/2)*inset;
  centre.y=h/2+(centre.y-h/2)*inset;
  centre.k*=inset;
  world.querySelector('.w-focus[data-focus="'+CSS.escape(piece.name)+'"]')?.classList.add("depth-subject");
  lens.paint();
  photograph(lens,room,{piece,file});
  lens.reveal();
  const visit=room.visit(piece,file,area,centre.k);
  const cards=[...map.querySelectorAll<HTMLElement>(".node-card")];
  const subject=cards.find(n=>n.dataset.id===file)!;
  viewport.style.setProperty("transform","none","important");
  const box=viewport.getBoundingClientRect(), rect=subject.getBoundingClientRect();
  const boxes=Array.from(map.querySelectorAll(".node-card,.local-directory-band,.local-directory-closed"),e=>e.getBoundingClientRect());
  const x=Math.min(...boxes.map(b=>b.left)),y=Math.min(...boxes.map(b=>b.top));
  const right=Math.max(...boxes.map(b=>b.right)),bottom=Math.max(...boxes.map(b=>b.bottom));
  const far=Math.min(.89,(w-36)/(right-x),(h-36)/(bottom-y));
  const near=Math.min(2.25,(w-24)/rect.width*1.5,(h-24)/rect.height*1.7);
  const sight=Math.min(1.1,(w-32)/rect.width,(h-32)/rect.height);
  const target=subject.querySelector(".node-title")!.getBoundingClientRect();
  function local(t:number){
    const k=t<rest[0]?near*(sight/near)**(t/rest[0]):sight*(far/sight)**((t-rest[0])/(1-rest[0]));
    const u=smooth(clamp((t-rest[0])/(1-rest[0])));
    const a=mix(rect.left+rect.width/2,(x+right)/2,
      u+(1-u)*clamp((w-480)/1120)*clamp(t/rest[0]));
    const b=mix(mix(target.top+target.height/2,rect.top+rect.height/2,clamp(t/rest[0])),(y+bottom)/2,u);
    viewport.style.setProperty("transform","translate3d("+(area.left+w/2-box.left-(a-box.left)*k)+"px,"+
      (area.top+h/2-box.top-(b-box.top)*k)+"px,0) scale("+k+")","important");
  }
  local(1);
  const capture=captureLocalScene(map,area);
  await capture.copied;
  let plane:ReturnType<typeof foldInRoom>|undefined;
  let shown=false;
  function reveal(on:boolean){
    if(on!==shown)lens.reveal(on?piece.name:"");
    shown=on;
  }
  function draw(z:number){
    // [0,1] cards, [2,3] files in one room, [4,5] that room on the board.
    // A single position defines the two intervening journeys in both directions.
    const folding=z>1&&z<2;
    if(!folding&&plane){plane.restore();plane=undefined;}
    body.dataset.journey=z<=1?"still":folding?"fold":z>=4?"look":"departure";
    world.dataset.travel=body.dataset.journey;
    holder.hidden=z<=1||z>=4;
    reveal(!holder.hidden);
    if(z<=1){local(z);return;}
    if(z>=4){
      const t=z-4, k=centre.k*(home.k/centre.k)**t;
      const f=home.k===centre.k?t:(k-centre.k)/(home.k-centre.k);
      api.placeCamera({x:mix(centre.x,home.x,f),y:mix(centre.y,home.y,f),k});
      return;
    }
    const f=clamp(4-z);
    const factor=Math.pow(Math.max(2.5,Math.hypot(w,h)/(42*centre.k)),smooth(f));
    api.placeCamera({k:centre.k*factor,x:w/2+(centre.x-w/2)*factor,y:h/2+(centre.y-h/2)*factor});
    if(folding) {
      if(!plane){
        local(1);
        visit.draw(1,1.38);
        plane=foldInRoom(capture.scene,visit,map,file,area);
      }
      plane.draw(z-1,z-1);
    }else {
      visit.draw(f,z<3?1.38*(.63/1.38)**(z-2):1-.37*smooth(f));
      visit.labels.style.opacity=String(smooth(clamp((f-.22)/.3)));
    }
  }

  let level=initial, z=rest[level], goal=z, start=z, since=0, duration=0, task=0;
  let pause=waiting, edge=0, pressure=0, reached=0, last=-Infinity, landed=0, committed=false, release=0;
  const title=document.createElement("header"), bar=document.createElement("nav"), group=document.createElement("div");
  const status=document.createElement("output"), rail=document.createElement("i");
  title.id="depth-title";bar.id="depth-bar";bar.ariaLabel="Map scale";
  function button(parent:HTMLElement,text:string,hint:string,fn:()=>void){
    const b=document.createElement("button"); b.textContent=text;b.title=hint;b.ariaLabel=hint;
    b.onclick=fn;parent.append(b);return b;
  }
  const name=document.createElement("strong"), scope=document.createElement("span"),modes=document.createElement("div");
  name.textContent=file.split("/").pop()!;
  scope.textContent=piece.name+"   /";
  title.append(scope,name,modes);
  const options=["Push","Pause"].map((label,i)=>button(modes,label,i?"Pause and scroll again":"Keep scrolling against resistance",()=>{
    if(committed)return;
    pause=!!i;
    if(edge)back();
    update();
  }));
  button(bar,"+","Zoom in",()=>input(-100,true));
  bar.append(group);
  const buttons=stops.map((label,i)=>button(group,label,["2D Local Map","3D Local Map","World Map"][i],()=>go(i)));
  group.append(rail);
  bar.append(status);
  button(bar,"−","Zoom out",()=>input(100,true));
  body.append(title,bar);
  function update(){
    options.forEach((b,i)=>b.ariaPressed=String(i===Number(pause)));
    buttons.forEach((b,i)=>b.ariaPressed=String(i===level));
    const direction=edge===1?"out":"in";
    const target=stops[level+edge];
    const message=!edge || committed ? "" : pressure ?
      "Keep zooming "+direction+" · "+target: (pause?"Pause, then zoom ":"Keep zooming ")+direction+" · "+target;
    if(status.textContent!==message)status.textContent=message;
    Object.assign(body.dataset,{depth:stops[level],edge:String(edge),pressure:pressure.toFixed(3),busy:String(committed),mode:pause?"pause":"push"});
  }
  function render(){
    draw(z);
    body.dataset.position=z.toFixed(4);
    rail.style.width=(100*z/5)+"%";
  }
  function animate(now:number){
    task=0;
    const t=duration?clamp((now-since)/duration):1;
    z=mix(start,goal,smooth(t));render();
    if(t<1)task=requestAnimationFrame(animate);
    else if(committed){committed=false;landed=now;update();}
  }
  function move(value:number,ms:number){
    start=z;goal=value;duration=reduced()?0:ms;since=performance.now();
    if(!task)task=requestAnimationFrame(animate);
  }
  function clear(){
    clearTimeout(release);pressure=0;edge=0;
  }
  function go(index:number){
    if(committed)return;
    clear();level=index;committed=true;
    move(rest[level],Math.max(300,Math.abs(rest[level]-z)*565));update();
  }
  function back(){
    clearTimeout(release);pressure=0;
    move(2*level+(edge>0?1:0),265);update();
  }
  function input(raw:number,stroke=false){
    if(!raw)return;
    const now=performance.now(), sign=Math.sign(raw), gap=now-last;
    last=now;
    if(committed)return;
    if(!stroke&&landed&&(now-landed<145||gap<155))return;
    landed=0;
    const amount=Math.min(110,Math.abs(raw));
    if(edge===sign){
      // Count no overflow on arrival. Bound both a single wheel notch and a very fast burst.
      if(pause&&!stroke&&!pressure&&gap<175)return;
      if(!stroke&&now-reached<185)return;
      const effort=stroke||gap>100?amount:Math.min(amount,Math.max(5,gap*1.8));
      pressure=clamp(pressure+effort/380);
      if(pressure>=1){go(level+sign);return;}
      const rim=2*level+(sign>0?1:0);
      // Inward, the file spheres need to reach their card positions before the
      // tilt reads. Outward, the first visible angle is enough to show intent.
      const preview=level===0 ? .10+.32*pressure : level===2 ? .14+.54*pressure :
        sign<0 ? .27+.48*pressure : .32+.62*pressure;
      if(!reduced())move(rim+sign*preview,155);
      clearTimeout(release); release=window.setTimeout(back,880);update();return;
    }
    const base=edge?2*level+(edge>0?1:0):goal;
    clear();
    const next=clamp(base+sign*amount/640,2*level,2*level+1);
    if(sign>0&&level<2&&next===2*level+1||sign<0&&level>0&&next===2*level){
      edge=sign;reached=now;
    }
    move(next,145);update();
  }
  const events=new AbortController(),{signal}=events;
  window.addEventListener("wheel",event=>{
    event.preventDefault();event.stopImmediatePropagation();
    input(event.deltaY*(event.deltaMode===1?22:event.deltaMode===2?640:event.ctrlKey?5:1));
  },{signal,capture:true,passive:false});
  window.addEventListener("keydown",event=>{
    if(event.metaKey||event.ctrlKey||event.altKey)return;
    const key=event.key;
    if(["+","=","-","_"].includes(key)) input(key==="-"||key==="_"?100:-100,!event.repeat);
    else if(key==="Escape"&&edge)back();
    else if(!["Enter"," ","Tab"].includes(key)){event.stopImmediatePropagation();return;}
    else return;
    event.preventDefault();event.stopImmediatePropagation();
  },{capture:true,signal});
  let span=0;
  const size=(e:TouchEvent)=>e.touches.length===2?Math.hypot(e.touches[1].clientX-e.touches[0].clientX,e.touches[1].clientY-e.touches[0].clientY):0;
  window.addEventListener("touchstart",e=>{span=size(e);if(span)last=-Infinity;},{passive:true,signal});
  window.addEventListener("touchmove",e=>{
    const next=size(e);
    if(next&&span){e.preventDefault();input(Math.log(span/next)*600);}
    span=next;
  },{passive:false,signal});
  let resize=0;
  const rebuild=()=>{
    clearTimeout(resize);
    resize=window.setTimeout(()=>{
      events.abort();cancelAnimationFrame(task);clear();
      plane?.restore();holder.hidden=true;
      title.remove();bar.remove();lens.release();
      void installDepth(board,lens,room,piece,file,centred,level,pause);
    },140);
  };
  window.addEventListener("resize",rebuild,{signal});
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change",rebuild,{signal});
  update();render();
}
