// One 3D scene for each group. Removing a membrane or changing the wire source leaves every file in place.
import * as T from "three"
import {OrbitControls} from "three/addons/controls/OrbitControls.js"
import {connected,partition,arrangement,membrane,between,skinMaterial} from "./form.mjs"
const {groups,digests}=CELL_DATA
const $=id=>document.getElementById(id)
const host=$("view")
const reduce=()=>matchMedia("(prefers-reduced-motion: reduce)").matches
const mix=(a,b,t)=>a+(b-a)*t
const ease=t=>t*t*(3-2*t)
const pressed=(button,value)=>button.setAttribute("aria-pressed",String(value))
const tabs=(id,value)=>$(id).querySelectorAll("button").forEach(b=>pressed(b,b.dataset.key===value))
const bind=(id,set)=>$(id).querySelectorAll("button").forEach(b=>b.onclick=()=>set(b.dataset.key))
const pathIn=key=>groups.find(g=>g.key===key)??groups[0]
const caseNow=()=>pathIn(location.hash.slice(1))
const scene=new T.Scene()
const camera=new T.PerspectiveCamera(34,1,.005,120)
let renderer
try{renderer=new T.WebGLRenderer({alpha:true,antialias:true})}catch{
  $("failure").hidden=false
}
if(renderer)start()

function start(){
const canvas=renderer.domElement
canvas.tabIndex=0
canvas.setAttribute("aria-label","Turn the group with arrow keys. Press Home to fit.")
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
host.prepend(canvas)
const controls=new OrbitControls(camera,canvas)
controls.enablePan=false
controls.rotateSpeed=.72
controls.zoomSpeed=1.2
controls.minDistance=.12
controls.maxDistance=24
controls.minPolarAngle=.07
controls.maxPolarAngle=Math.PI-.07
const light=new T.DirectionalLight(0xf1faff,2.5)
light.position.set(-1,2,1)
const bounce=new T.DirectionalLight(0x8ab5ff,.85)
bounce.position.set(2,1,-1)
scene.add(light,bounce,new T.HemisphereLight(0xd8eeff,0x7086b6,2.25))
const sphere=new T.SphereGeometry(1,32,22)
const linkGeometry=new T.CylinderGeometry(1,1,1,10)
const up=new T.Vector3(0,1,0)
const ray=new T.Raycaster()
const pointer=new T.Vector2()
let data,cut,source="scan",shape="loose",layout="flow",focus=-1,hover=-1,probe=0
let state,live,cells=[],edges=[],skins=[],labels=[]
let inside,spinning=false,popped=false,need=true,raf=0,last=0
let shifting,moving,revealing,aside=false
let opacity=1
const zero=new T.Vector3()
const caseSelect=$("case"),fileSelect=$("file")
const links=()=>source==="compiler"?data.compiler:data.links
const side=i=>cut.groups.findIndex(g=>g.includes(i))
const crosses=l=>side(l.a)!==side(l.b)
const incident=(l,i)=>l.a===i||l.b===i
const remaining=()=>links().filter(l=>!incident(l,focus))
const rest=()=>!moving&&!shifting&&!revealing
const fitDistance=()=>1.11/Math.sin(Math.atan(Math.tan(T.MathUtils.degToRad(camera.fov/2))*Math.min(1,camera.aspect)))
const invalidate=()=>{need=true;if(!raf)raf=requestAnimationFrame(animate)}
function animate(now){
  raf=0
  const dt=Math.min(.06,(now-last)*.001)
  last=now
  if(shifting){
    const t=T.MathUtils.clamp((now-shifting.start-135)/600,0,1)
    live=between(shifting,state,ease(t))
    placeCells()
    if(t===1){shifting=undefined;swapSkin()}
    need=true
  }
  if(moving){
    const t=T.MathUtils.clamp((now-moving.start)/660,0,1),u=ease(t)
    camera.position.lerpVectors(moving.eye,moving.end,u)
    controls.target.lerpVectors(moving.target,moving.dst,u)
    if(t===1)moving=undefined
    need=true
  }
  if(revealing){
    const u=ease(T.MathUtils.clamp((now-revealing.start)/revealing.duration,0,1))
    const alpha=mix(revealing.from,revealing.to,u)
    for(const s of skins){
      s.material.uniforms.weight.value=s===skins.at(-1)?alpha:(1-u)*s.userData.from
      s.visible=s.material.uniforms.weight.value>0
    }
    opacity=alpha
    if(u===1){while(skins.length>1)discard(skins.shift());revealing=undefined}
    need=true
  }
  controls.autoRotate=spinning
  controls.autoRotateSpeed=1.65
  if(moving||spinning||need)controls.update(dt)
  if(need||spinning){
    renderer.render(scene,camera)
    placeLabels()
    need=false
  }
  if(!rest()||spinning)invalidate()
}
function turn(on){
  spinning=on
  pressed($("orbit"),on)
  invalidate()
}
function discard(o){scene.remove(o);o.material.dispose();if(o.userData.surface)o.geometry.dispose()}
function swapSkin(){
  if(shifting){reveal();return}
  let group=state, pairs=links()
  if(aside && shape==="linked"){
    const without=(_,i)=>i!==focus
    const kept=i=>i>focus?i-1:i
    group={pitch:state.pitch,points:state.points.filter(without),radii:state.radii.filter(without)}
    pairs=remaining().map(({a,b})=>({a:kept(a),b:kept(b)}))
  }
  const item=new T.Mesh(membrane(group,shape,pairs),skinMaterial(0))
  item.userData.surface=true
  item.renderOrder=3
  scene.add(item)
  skins.push(item)
  opacity=0
  reveal()
}
function reveal(){
  for(const s of skins)s.userData.from=s.material.uniforms.weight.value
  const to=popped||inside||shifting||(aside&&shape!=="linked")?0:1
  revealing={start:performance.now(),from:opacity,to,duration:reduce()?1:shifting?125:310}
  pressed($("pop"),popped)
  $("pop").textContent=popped?"Wrap":"Pop"
  invalidate()
}
function placeCells(){
  for(const [i,cell] of cells.entries()){
    cell.position.copy(live.points[i])
    cell.scale.setScalar(live.radii[i])
  }
  for(const {a,b,mesh} of edges){
    const p=live.points[a],q=live.points[b],dir=q.clone().sub(p)
    mesh.position.lerpVectors(p,q,.5)
    mesh.scale.y=dir.length()
    mesh.quaternion.setFromUnitVectors(up,dir.normalize())
  }
}
function redrawLinks(){
  for(const edge of edges)discard(edge.mesh)
  edges=links().map(l=>{
    const mesh=new T.Mesh(linkGeometry,new T.MeshBasicMaterial({transparent:true,depthWrite:false}))
    mesh.renderOrder=1
    scene.add(mesh)
    return {...l,mesh}
  })
  placeCells()
}
function load(){
  for(const item of [...cells,...skins])discard(item)
  skins=[]
  moving=inside=shifting=revealing=undefined
  aside=popped=false
  probe=0
  focus=hover=-1
  data=caseNow()
  cut=partition(data)
  source="scan"
  caseSelect.value=data.key
  $("rootPath").textContent=data.folder+(data.ext?"/**/*"+data.ext:"")
  $("source").hidden=!data.compiler
  $("key").replaceChildren()
  for(const [label,color] of new Map(data.files.map(f=>[f.label,f.color]))){
    const mark=document.createElement("span")
    mark.style.setProperty("--file-color",color)
    mark.textContent=label
    $("key").append(mark)
  }
  fileSelect.replaceChildren(new Option("Choose a file","-1"))
  cells=data.files.map((file,i)=>{
    fileSelect.add(new Option(file.name,String(i)))
    const mesh=new T.Mesh(sphere,new T.MeshPhongMaterial({color:file.color,specular:0x596477,shininess:34}))
    mesh.userData.idx=i
    scene.add(mesh)
    return mesh
  })
  state=arrangement(data,cut,layout)
  live={...state}
  swapSkin()
  redrawLinks()
  resize()
  home(true)
  describe()
}
function mode(m){
  if(layout===m)return
  layout=m
  if(inside)leave()
  shifting={start:performance.now(),points:live.points,radii:live.radii}
  state=arrangement(data,cut,layout)
  if(reduce()){shifting=undefined;live={...state};placeCells()}
  swapSkin()
  describe()
}
function skin(k){
  if(inside)leave()
  if(shape!==k){shape=k;popped=false;swapSkin()}
  else if(popped){popped=false;reveal()}
  describe()
}
function topology(k){
  if(k===source)return
  source=k
  redrawLinks()
  if(shape==="linked")swapSkin()
  if(inside)visit()
  describe()
}
function select(i){
  if(aside){aside=false;swapSkin()}
  focus=i
  probe=0
  if(inside&&focus!==-1)visit()
  else if(inside)leave()
  describe()
}
function trace(){
  if(focus>=0){
    if(inside)leave()
    aside=!aside
    swapSkin()
    describe()
    return
  }
  probe=(probe+1)%(cut.bridge?2:cut.groups.length+1)
  focus=-1
  if(inside)leave()
  describe()
}
function toggle(){
  if(inside)leave()
  popped=!popped
  reveal()
}
function writeLabels(list){
  const key=[data.key,focus,hover,...list].join("/")
  if($("tags").dataset.indices===key)return
  $("tags").dataset.indices=key
  labels=list.map(i=>{
    const el=document.createElement("span")
    el.className="tag"+(i===focus||i===hover?" hot":"")
    el.textContent=data.files[i].name
    return {i,el}
  })
  $("tags").replaceChildren(...labels.map(x=>x.el))
}
function paint(){
  const selected=hover>=0?hover:aside?-1:focus
  const highlighted=e=>probe&&(cut.bridge?crosses(e):side(e.a)===probe-1)
  const chosen=cut.bridge?[...new Set(edges.filter(highlighted).flatMap(e=>[e.a,e.b]))]:cut.groups[probe-1]??[]
  const neighbours=edges.filter(e=>incident(e,selected)&&!(aside&&incident(e,focus))).map(e=>e.a===selected?e.b:e.a)
  const names=selected>=0?[selected,...neighbours.slice(0,3)]:chosen.slice(0,6)
  writeLabels(names)
  for(const [i,cell] of cells.entries()){
    cell.visible=!(aside&&i===focus)
    const lit=i===selected
    const dim=selected>=0?!lit&&!neighbours.includes(i):probe&&chosen.length&&!chosen.includes(i)
    const mat=cell.material
    mat.color.set(data.files[i].color).multiplyScalar(dim?.18:1)
    mat.emissive.set(lit?0xffdf9e:0).multiplyScalar(.43)
    if(lit)mat.color.set(0xffdfa7)
  }
  for(const edge of edges){
    edge.mesh.visible=!(aside&&incident(edge,focus))
    const on=selected>=0?incident(edge,selected):highlighted(edge)
    const dim=selected>=0?!on:probe&&chosen.length&&!on
    edge.mesh.material.color.set(on?0xffdfa7:0xb8d1ed)
    edge.mesh.material.opacity=on?.98:dim?.14:.60
    edge.mesh.scale.x=edge.mesh.scale.z=(on?.006:.0035)
  }
  invalidate()
}
function describe(){
  const pairCount=aside?remaining().length:links().length,n=data.files.length-Number(aside)
  $("stats").textContent=n+" files · "+pairCount+" linked pairs"
  $("legend").firstChild.textContent=shape==="linked"?"Skin wraps wires.":"Skin follows files."
  fileSelect.value=String(focus)
  const b=$("probe")
  b.disabled=focus<0&&cut.groups.length===1
  pressed(b,aside||!!probe)
  b.textContent=b.disabled?"No split":!probe?"Trace split":cut.bridge||probe===cut.groups.length?"Clear":"Next group"
  $("pop").disabled=aside&&shape!=="linked"
  if(focus>=0){
    b.textContent=aside?"Restore":"Set aside"
    const name=data.files[focus].name
    if(aside){
      const sizes=connected(data.files,remaining()).filter(g=>!g.includes(focus)).map(g=>g.length)
      $("status").textContent="Without "+name+" · "+sizes.join(" + ")+" files"
    }else{
      const count=links().filter(e=>incident(e,focus)).length
      $("status").textContent=name+" · "+count+(count===1?" neighbour":" neighbours")
    }
  }else if(cut.groups.length===1){
    $("status").textContent="No single pair separates two groups of files."
  }else if(probe&&!cut.bridge){
    const group=cut.groups[probe-1]
    const roots=new Set(group.map(i=>data.files[i].id.slice(data.folder.length+1).split("/")[0]))
    const title=roots.size===1?[...roots][0]:"Group "+probe+" of "+cut.groups.length
    $("status").textContent=title+" · "+group.length+(group.length===1?" file":" files")
  }else{
    const size=cut.groups.map(g=>g.length).join(" + ")
    const n=links().filter(crosses).length
    $("status").textContent=size+" files · "+(n===0?"no link between groups":n+(n===1?" pair crosses":" pairs cross"))
  }
  tabs("source",source)
  tabs("shapes",shape)
  tabs("layout",layout)
  $("openFile").disabled=focus<0||aside
  $("openFile").textContent=inside?"Back":"Enter"
  paint()
}
function move(end,dst,instant=false){
  turn(false)
  if(instant||reduce()){
    moving=undefined
    camera.position.copy(end)
    controls.target.copy(dst)
    controls.update()
  }else moving={start:performance.now(),eye:camera.position.clone(),target:controls.target.clone(),end,dst}
  invalidate()
}
function home(instant=false){
  inside=undefined
  move(new T.Vector3(0,0,fitDistance()),zero,instant)
  reveal()
  describe()
}
function visit(instant=false){
  if(focus<0||aside)return
  inside??={eye:camera.position.clone(),target:controls.target.clone()}
  // Keep the bearing. Fit every neighbour against the four side planes of the available view.
  const around=[focus,...edges.filter(e=>incident(e,focus)).map(e=>e.a===focus?e.b:e.a)]
  const inverse=camera.quaternion.clone().invert()
  const points=around.map(i=>state.points[i].clone().applyQuaternion(inverse))
  const target=new T.Box3().setFromPoints(points).getCenter(new T.Vector3())
  const tangent=Math.tan(T.MathUtils.degToRad(camera.fov/2))
  const tx=tangent*camera.aspect*.85
  const margin=Math.max($("badge").offsetHeight+24,$("toolbox").offsetHeight+22)
  const ty=tangent*Math.max(.32,1-2*margin/host.clientHeight)
  let d=Math.max(.43,state.radii[focus]*10)
  points.forEach((p,i)=>{
    const r=state.radii[around[i]]
    p.sub(target)
    d=Math.max(d,p.z+(Math.abs(p.x)+r*Math.hypot(1,tx))/tx,p.z+(Math.abs(p.y)+r*Math.hypot(1,ty))/ty)
  })
  target.applyQuaternion(camera.quaternion)
  const dir=camera.position.clone().sub(controls.target).normalize()
  move(target.clone().addScaledVector(dir,d),target,instant)
  reveal()
  describe()
}
function leave(){
  if(!inside)return
  move(inside.eye,inside.target)
  inside=undefined
  reveal()
  describe()
}
function zoom(factor){
  const dir=camera.position.clone().sub(controls.target)
  const d=T.MathUtils.clamp(dir.length()*factor,.12,20)
  move(controls.target.clone().addScaledVector(dir.normalize(),d),controls.target.clone())
}
function resize(){
  const w=host.clientWidth,h=host.clientHeight,old=fitDistance()
  camera.aspect=w/h
  camera.updateProjectionMatrix()
  renderer.setSize(w,h)
  if(inside)visit(true)
  else if(camera.position.lengthSq())camera.position.multiplyScalar(fitDistance()/old)
  invalidate()
}
function screen(i){
  const {x,y,z}=cells[i].position.clone().project(camera)
  const distance=camera.position.distanceTo(live.points[i])
  return {x:(x+1)*host.clientWidth/2,y:(1-y)*host.clientHeight/2,z,
    r:live.radii[i]*host.clientHeight/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2))*distance)}
}
function placeLabels(){
  if(!labels.length)return
  const points=cells.map((_,i)=>screen(i))
  const rect=host.getBoundingClientRect()
  const occupied=[$("badge"),$("toolbox"),$("legend")].map(el=>{const b=el.getBoundingClientRect();return [b.left-rect.left,b.top-rect.top,b.right-rect.left,b.bottom-rect.top]})
  for(const [j,p] of points.entries())if(cells[j].visible)occupied.push([p.x-p.r,p.y-p.r,p.x+p.r,p.y+p.r])
  for(const {i,el} of labels){
    const p=points[i],w=el.offsetWidth,h=el.offsetHeight,gap=p.r+7
    el.style.visibility="hidden"
    if(Math.abs(p.z)>1||p.x<0||p.x>rect.width||p.y<0||p.y>rect.height)continue
    const margin=5
    const aboveBelow=x=>[[x,p.y-gap-h],[x,p.y+gap]]
    const centered=p.x-w/2
    const inset=T.MathUtils.clamp(centered,margin,rect.width-margin-w)
    // A small slide at the edge saves a label without changing the camera or covering a sphere.
    // Slide alongside an occupied box only while the name still spans its own file centre.
    const nearby=occupied.flatMap(([left,,right])=>[left-w-4,right+4])
      .filter(x=>x<=p.x&&x+w>=p.x)
      .sort((a,b)=>Math.abs(a-centered)-Math.abs(b-centered))
    const candidates=[inset,...nearby].flatMap(aboveBelow)
    candidates.push([p.x+gap,p.y-h/2],[p.x-gap-w,p.y-h/2])
    for(const offset of [10,20])candidates.push([inset,p.y+gap+offset],[inset,p.y-gap-h-offset])
    for(const [x,y] of candidates){
      if(x<margin||y<margin||x+w>rect.width-margin||y+h>rect.height-margin)continue
      if(occupied.some(([a,b,c,d])=>x<c+3&&x+w>a-3&&y<d+3&&y+h>b-3))continue
      occupied.push([x,y,x+w,y+h])
      el.style.visibility="visible"
      el.style.transform="translate("+Math.round(x)+"px,"+Math.round(y)+"px)"
      break
    }
  }
}
function pick(event){
  const box=canvas.getBoundingClientRect()
  pointer.set(2*(event.clientX-box.left)/box.width-1,1-2*(event.clientY-box.top)/box.height)
  ray.setFromCamera(pointer,camera)
  return ray.intersectObjects(cells,false).find(hit=>hit.object.visible)?.object.userData.idx??-1
}
let down
function pointAt(i){
  if(hover===i)return
  hover=i
  canvas.style.cursor=i>=0?"pointer":""
  paint()
}
canvas.addEventListener("pointerdown",e=>{down=e;pointAt(-1)})
canvas.addEventListener("pointermove",e=>{if(!e.buttons&&e.pointerType!=="touch")pointAt(pick(e))})
canvas.addEventListener("pointerleave",()=>pointAt(-1))
canvas.addEventListener("pointerup",e=>{
  if(down&&e.pointerId===down.pointerId&&Math.hypot(down.clientX-e.clientX,down.clientY-e.clientY)<5){
    const id=pick(e)
    if(id>=0&&id===focus)inside?leave():visit()
    else select(id)
  }
  down=undefined
})
canvas.addEventListener("keydown",e=>{
  const k=e.key
  if(k.startsWith("Arrow")){
    e.preventDefault()
    turn(false)
    const v=camera.position.clone().sub(controls.target)
    const spherical=new T.Spherical().setFromVector3(v)
    if(k==="ArrowLeft")spherical.theta-=.20
    if(k==="ArrowRight")spherical.theta+=.20
    if(k==="ArrowUp")spherical.phi-=.15
    if(k==="ArrowDown")spherical.phi+=.15
    camera.position.setFromSpherical(spherical.makeSafe()).add(controls.target)
    controls.update()
  }else if(k==="Home")home()
  else if(k==="Enter"&&focus>=0)inside?leave():visit()
  else if(k==="+"||k==="=")zoom(.76)
  else if(k==="-")zoom(1.32)
  else if(k===" "&&!$("pop").disabled){e.preventDefault();toggle()}
})
controls.addEventListener("start",()=>{moving=undefined;turn(false)})
controls.addEventListener("change",invalidate)
window.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&!$("info").open)inside?leave():select(-1)
})
new ResizeObserver(resize).observe(host)
for(const g of groups)caseSelect.add(new Option(g.title,g.key))
caseSelect.onchange=()=>{location.hash=caseSelect.value}
window.addEventListener("hashchange",load)
fileSelect.onchange=()=>select(+fileSelect.value)
$("openFile").onclick=()=>inside?leave():visit()
$("home").onclick=()=>home()
$("probe").onclick=trace
$("pop").onclick=toggle
$("orbit").onclick=()=>turn(!spinning)
$("closer").onclick=()=>zoom(.76)
$("farther").onclick=()=>zoom(1.32)
$("help").onclick=$("about").onclick=$("legend").onclick=()=>$("info").showModal()
$("dismiss").onclick=()=>$("info").close()
bind("layout",mode)
bind("shapes",skin)
bind("source",topology)
load()
// Read-only geometry for the replay. File positions come from the actual visible meshes.
window.cellScene=()=>({key:data.key,shape,layout,source,inside:!!inside,rest:rest()&&!spinning,popped,probe,focus,aside,
  origin:[host.offsetLeft,host.offsetTop],triangles:skins.at(-1).geometry.getAttribute("position").count/3,
  camera:camera.position.toArray(),target:controls.target.toArray(),cut:cut.groups,
  links:edges.filter(e=>e.mesh.visible).map(({a,b})=>[a,b]),files:cells.map((cell,i)=>({visible:cell.visible,id:data.files[i].id,p:cell.position.toArray(),radius:cell.scale.x,...screen(i)})),
  digests})
}
