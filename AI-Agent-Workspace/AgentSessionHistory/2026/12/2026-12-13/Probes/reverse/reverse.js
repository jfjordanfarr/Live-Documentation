/** A rigid card turns in space, or its centre opens while the contact rails stay put. */
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const names = PAIR;
const find = s=>document.querySelector(s);
const canvas = find("canvas"), slider=find("input"), status=find("#status");
const renderer = new T.WebGLRenderer({ canvas, antialias:true, preserveDrawingBuffer:true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene(), camera = new T.PerspectiveCamera(30,1,500,3200);
camera.position.z=2200;
const V=(...a)=>new T.Vector3(...a);
const colour = key=>getComputedStyle(document.documentElement).getPropertyValue("--"+key).trim();
const offers=colour("role-offers"), uses=colour("role-uses"), ring=colour("has-tests-mark");
const lettering=colour("text-card-symbol-name");
const light=new T.DirectionalLight(0xfffcf5,2);
light.position.set(-450,660,1500);
light.castShadow=true;
light.shadow.mapSize.set(1024,1024);
Object.assign(light.shadow.camera,{left:-660,right:660,top:540,bottom:-540,near:900,far:2500});
light.shadow.radius=3;
light.shadow.intensity=.78;
light.shadow.bias=-.00012;
light.shadow.normalBias=.45;
scene.add(light,new T.HemisphereLight(0xffffff,0xb8c3d3,1.95));
const fill=new T.DirectionalLight(0xb9d9ff,1.4);
fill.position.set(300,-170,-250); scene.add(fill);

function group(parent,x=0,y=0,z=0) {
  const g=new T.Group();
  g.position.set(x,y,z); parent.add(g); return g;
}
function mesh(parent,geometry,material,x,y,z) {
  const m=new T.Mesh(geometry,material);
  m.position.set(x,y,z); parent.add(m);
  m.castShadow=true; m.receiveShadow=true; return m;
}
function finish(color,metalness=.12,roughness=.62) {
  return new T.MeshStandardMaterial({color,metalness,roughness});
}
function box(parent,w,h,d,x,y,z,material,radius=2) {
  return mesh(parent,new RoundedBoxGeometry(w,h,d,2,radius),material,x,y,z);
}
function drum(parent,r,h,x,y,z,material,axis="z") {
  const m=mesh(parent,new T.CylinderGeometry(r,r,h,24),material,x,y,z);
  if(axis==="z")m.rotation.x=Math.PI/2;
  if(axis==="x")m.rotation.z=Math.PI/2;
  return m;
}

// Print each surface once. The back is a second face of the same body, with readable type
// in the orientation in which it will be seen. The wires, sockets and hinges are solids.
function printed(parent,w,h,x,y,z,paint,scale=2.5) {
  const sheet=document.createElement("canvas");
  sheet.width=w*scale; sheet.height=h*scale;
  const ctx=sheet.getContext("2d");
  ctx.scale(scale,scale); ctx.translate(w/2,h/2);
  const label=(str,x,y,size,bold=false,align="center",ink=lettering)=>{
    ctx.font=(bold?"650 ":"400 ")+size+"px Segoe UI, sans-serif";
    ctx.fillStyle=ink; ctx.textAlign=align; ctx.textBaseline="middle";
    ctx.fillText(str,x,-y);
  };
  paint(ctx,label);
  const map=new T.CanvasTexture(sheet);
  map.colorSpace=T.SRGBColorSpace; map.anisotropy=4;
  const m=mesh(parent,new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map,roughness:.88}),x,y,z);
  m.castShadow=false; return m;
}
function lined(ctx,w,h,back=false) {
  const gradient=ctx.createLinearGradient(0,-h/2,0,h/2);
  gradient.addColorStop(0,back?"#2e3943":"#303035");
  gradient.addColorStop(1,back?"#1c232a":"#222226");
  ctx.fillStyle=gradient;ctx.fillRect(-w/2,-h/2,w,h);
  if(back){
    ctx.fillStyle="rgba(195,220,247,.10)";
    for(let x=0;x<w/2;x+=16)for(let y=0;y<h/2;y+=16)
      for (const sx of [-1,1]) for (const sy of [-1,1]) ctx.fillRect(x*sx,y*sy,1.25,1.25);
  }
  ctx.fillStyle="rgba(209,218,228,.15)"; ctx.fillRect(-w/2+9,-h/2+(back?45:57),w-18,1);
}
const shell=finish(0x434953), rail=finish(0x292c33), black=finish(0x101215);
const bright=finish(0xc7ccd5,.35), silver=finish(0x9aa5b8,.55,.32);
const trim=finish(ring,.18);
const board=group(scene), neighbour=group(scene), wireSpace=group(scene);
const front = group(board), rear=group(board), inside=group(board);
rear.rotation.x=Math.PI;
const hinge=group(board,0,142,12);
box(board,400,304,14,0,0,-5,shell,6);
box(board,402,306,3,0,0,-6,trim,1);
box(board,398,302,3,0,0,-12,bright,1);
box(board,398,302,3,0,0,1,bright,1);
box(board,393,297,2,0,0,2,rail,1);
const supply=52, input=-86, cross=-16, pin=172;
const contacts=[[pin,supply,offers],[-pin,input,uses],[pin,cross,offers]];
const inactive=[[-pin,supply,uses],[-pin,cross,uses],[pin,input,offers]];

function socket(parent,x,y,z,color,active=true) {
  const square=color===offers;
  const make=(diameter,depth,height,material)=>square
    ? box(parent,diameter,diameter,depth,x,y,z+height,material,1.7)
    : drum(parent,diameter/2,depth,x,y,z+height,material);
  if(!active) return make(15,1,.5,finish(new T.Color(color).multiplyScalar(.055)));
  make(23,3,1,black); make(19,4,2.6,finish(color,.1));
  make(14,3,3.7,finish(new T.Color(color).multiplyScalar(.42),.1));
}
// Sliding covers on the side rails expose the return from each edge with the lid.
const slides=[];
for(const side of [-1,1]){
  const slot=side>0?32:-66;
  for(const [from,to] of [[-143,slot-7],[slot+7,143]]) {
    box(front,43,to-from,7,174*side,(to+from)/2,6,rail,2);
  }
  slides.push({cover:box(front,44,17,2,174*side,slot,10,rail,1),slot,side});
  for (const y of [-133,133]) {
    drum(front,4,1,side*175,y,10,black);
    drum(front,2.7,1,side*175,y,10.7,silver);
  }
}
for(const [x,y,color] of contacts)socket(front,x,y,10,color);
for(const [x,y,color] of inactive)socket(front,x,y,10,color,false);
box(hinge,303,282,6,0,-142,0,shell,3);
printed(hinge,298,276,0,-142,3.1,(ctx,label)=>{
  lined(ctx,298,276);
  label(names.left,0,109,23,true);
  for(const [name,y] of [[names.offered,supply],[names.shared,cross],[names.used,input]]) label(name,0,y,21);
});
for(const x of [-119,119]){
  drum(front,5,39,x,142,12,black,"x");
  drum(front,5.5,21,x,142,12,silver,"x");
}

// Taut cable between the two clasps. Keep the neighbour's contact clear of the crossing.
function underside(parent,back) {
  const sign=back?-1:1;
  const width=back?388:300;
  const z=back?13.6:3.1;
  printed(parent,width,286,0,0,z,(ctx,label)=>{
    lined(ctx,width,286,true);
    label(names.left,0,120,22,true);
    label(names.used,-width/2+16,(back?85:95)*-sign,19,true,"left");
    label(names.offered,width/2-(back?46:15),(back?83:64)*sign,20,true,"right");
    label(names.shared,width/2-(back?42:15),cross*sign,17,false,"right");
  });
  if(back) {
    socket(parent,pin,-cross,z,offers);
    // Capture the cord under the clasps rather than printing it across the contact faces.
    for (const [x,y,color] of [[pin,-32,offers],[-pin,66,uses]]) {
      drum(parent,9,8,x,y,z+4,black);
      socket(parent,x,y,z+8,color);
    }
  } else {
    // The sleeve sits on the inner rail. A raised lid exposes where each return emerges.
    for (const [x,y,color] of [[144,32,offers],[-144,-66,uses]]) {
      drum(parent,4.8,12,x,y,6,silver,"x");
      drum(parent,5,3,x-Math.sign(x)*6,y,6,finish(color),"x");
    }
  }
}
underside(rear,true);
underside(inside,false);

const width=332, neighbourPins=[-4,-73];
box(neighbour,width,224,14,0,0,0,shell,6);
box(neighbour,width+3,227,4,0,0,2,trim,2);
box(neighbour,width,224,3,0,0,7,bright,1);
printed(neighbour,width-6,218,0,0,8.6,(ctx,label)=>{
  lined(ctx,width,218);
  label(names.right,0,77,23,true);
  names.users.forEach((name,i)=>label(name,0,neighbourPins[i],20));
});
for(const y of neighbourPins) {
  socket(neighbour,24-width/2,y,9,uses);
  socket(neighbour,width/2-24,y,9,offers,false);
}

// A jack through the right rail. Its square, barrel and ordinary routes meet on either face.
const jack=V(210,cross,0);
const connector=finish(offers);
drum(board,7,6,201,cross,0,silver,"x");
drum(board,3,31,207,cross,-2,connector);
drum(board,3.5,10,206,cross,0,connector,"x");
for (const z of [12,-17]) box(board,38,5,5,189,cross,z,connector);
const insulation=new T.MeshStandardMaterial({vertexColors:true,roughness:.47,metalness:.14});
function cable(parent,curve,radius,steps=96) {
  const geo=new T.TubeGeometry(curve,steps,radius,10,false);
  const colors=[],a=new T.Color(offers),b=new T.Color(uses);
  for(let i=0;i<=steps;i++){
    const c=a.clone().lerp(b,T.MathUtils.smoothstep(i/steps,.17,.83));
    for(let j=0;j<11;j++)colors.push(c.r,c.g,c.b);
  }
  geo.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  const m=mesh(parent,geo,insulation,0,0,0);
  return m;
}
function wrap(back) {
  const z=back?-21:5.8;
  const line=new T.CurvePath();
  let point=V(pin,supply,12);
  function bend(a,b,c) { line.add(new T.CubicBezierCurve3(point,a,b,c)); point=c; }
  bend(V(211,supply,12),V(221,supply,12),V(221,44,0));
  bend(V(221,32,z),V(205,32,z),V(pin,32,z));
  bend(V(32,32,z),V(-50,32,z),V(-82,-19,z));
  bend(V(-104,-55,z),V(-128,-66,z),V(-pin,-66,z));
  bend(V(-204,-66,z),V(-221,-66,z),V(-221,-76,0));
  bend(V(-221,input,12),V(-201,input,12),V(-pin,input,12));
  return cable(board,line,2.95,156);
}
const around=wrap(true), underCover=wrap(false);
printed(scene,2200,2200,0,0,-50,(ctx)=>{
  ctx.fillStyle="#16181c";ctx.fillRect(-1100,-1100,2200,2200);
  ctx.fillStyle="#30343c";
  for(let x=-1100;x<1100;x+=28) for(let y=-1100;y<1100;y+=28)ctx.fillRect(x,y,1.6,1.6);
},1);

let narrow=false, layer="turn", amount=0, active, motion;
function position() {
  const w=canvas.clientWidth,h=canvas.clientHeight;
  narrow=w<680;
  const unit=Math.max((narrow?540:960)/w,(narrow?780:475)/h);
  camera.aspect=w/h;
  camera.fov=T.MathUtils.radToDeg(2*Math.atan(h*unit/(2*camera.position.z)));
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(1.8,Math.max(1.25,devicePixelRatio)));
  renderer.setSize(w,h,false);
  neighbour.position.set(narrow?0:270,narrow?-202:0,0);
  draw(amount);
}
function ordinary(index) {
  const a=board.localToWorld(jack.clone());
  const b=neighbour.localToWorld(V(24-width/2,neighbourPins[index],11));
  const p=new T.CurvePath();
  let point=a;
  function bend(x,y,z){ p.add(new T.CubicBezierCurve3(point,x,y,z)); point=z; }
  if(narrow) {
    const r=253-index*13, l=-220-index*14, y=-47+index*14;
    const outer=r*(1-a.z/camera.position.z);
    bend(V(outer,a.y,a.z),V(outer,a.y,a.z),V(outer,a.y-24,a.z));
    bend(V(r,y,0),V(r,y,0),V(r-34,y,0));
    bend(V(56,y,0),V(-56,y,0),V(l+34,y,0));
    bend(V(l,y,0),V(l,y,0),V(l,y-35,0));
    bend(V(l,b.y,b.z),V(l,b.y,b.z),b);
  } else {
    bend(a.clone().add(V(66,0,0)),b.clone().add(V(-66,0,0)),b);
  }
  return cable(wireSpace,p,2.25);
}

function draw(t) {
  amount=t;
  const turn=layer==="turn";
  // Keep the turn's axis in place as the plate rises far enough to clear the floor.
  const angle=turn ? t*Math.PI*.90 : 0;
  const z=Math.sin(angle)*153;
  const distance=1-z/camera.position.z;
  board.position.set((narrow?0:-211)*distance,narrow?152*distance:0,z);
  board.rotation.x=-angle;
  hinge.rotation.x=turn?0:-t*Math.PI*.545;
  for(const {cover,side,slot} of slides) cover.position.y=slot-side*18*T.MathUtils.smoothstep(turn?0:t,.12,.42);
  underCover.visible=!turn; around.visible=turn;
  while(wireSpace.children.length){
    const m=wireSpace.children[0];
    wireSpace.remove(m); m.geometry.dispose();
  }
  ordinary(0);ordinary(1);
  renderer.render(scene,camera);
  slider.value=Math.round(t*100);
  slider.setAttribute("aria-label",turn?"Turn over the card":"Raise the cover");
  const shown = t===0 ? "front" : layer;
  document.querySelectorAll("button").forEach(button=>button.setAttribute("aria-pressed", String(button.id===(active||shown))));
  status.textContent=t>.80? "worldSkyFromDataset declares WorldSky as its return type." : "Which row uses WorldSky?";
}
function stop(){
  cancelAnimationFrame(motion);
  active=null;
}
function choose(target) {
  stop();
  const mode=target==="front" ? layer : target;
  const end=target==="front"?0:1;
  const steps=mode!==layer && amount>0 ? [[layer,0],[mode,end]] : [[mode,end]];
  if(matchMedia("(prefers-reduced-motion: reduce)").matches){layer=mode; draw(end); return;}
  active=target;
  function next(){
    const from=amount;
    [layer]=steps[0];
    const to=steps.shift()[1];
    const duration=Math.max(1,Math.abs(to-from)*(layer==="turn"?1650:1200));
    let start;
    function animate(now){
      start??=now;
      const t=Math.min(1,(now-start)/duration);
      draw(from+(to-from)*T.MathUtils.smoothstep(t,0,1));
      if(t<1)motion=requestAnimationFrame(animate);
      else if(steps.length)next();
      else active=null;
    }
    motion=requestAnimationFrame(animate);
  }
  next();
}
for (const button of document.querySelectorAll("button"))button.addEventListener("click",()=>choose(button.id));
slider.addEventListener("input",()=>{stop();draw(slider.valueAsNumber/100);});
document.addEventListener("keydown",e=>{if(e.key==="Escape")choose("front");});
new ResizeObserver(position).observe(canvas);
position();
