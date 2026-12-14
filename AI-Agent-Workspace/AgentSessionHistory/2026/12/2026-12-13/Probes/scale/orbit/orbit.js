// Three matched orthographic views. Turning or filtering one turns or filters them
// all. Each inset and each column retains the entry that supplied its dimensions.
import * as T from "three"
import {shell,columns,foundation,unit,barRadius} from "./shape.mjs"
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const stage=$("main"), data=DATA, colors=COLORS
const roles={table:"Tables",procedure:"Procedures",view:"SQL views",manifest:"Manifest",route:"Routes","service-contract":"Service contracts","sql-function":"SQL functions","sql-type":"SQL types",assembly:"Assembly",nuget:"NuGet",npm:"npm",cargo:"Cargo"}
const fmt=n=>n.toLocaleString("en-US")
const phone=matchMedia("(max-width:740px)"),motion=matchMedia("(prefers-reduced-motion:reduce)")
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,110)
const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
renderer.setPixelRatio(Math.min(2,devicePixelRatio))
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
const canvas=renderer.domElement
stage.prepend(canvas)
canvas.tabIndex=0
canvas.setAttribute("aria-label","Rotate with arrow keys. Choose a scan name for its windows and references.")
const light=new T.DirectionalLight(0xfff7ef,2.35),fill=new T.DirectionalLight(0xa6c6ff,1.55)
light.position.set(-6,24,12)
fill.position.set(4,5,-12)
light.castShadow=true
light.shadow.mapSize.set(2048,2048)
Object.assign(light.shadow.camera,{left:-24,right:24,top:24,bottom:-24,near:1,far:62})
light.shadow.camera.updateProjectionMatrix()
light.shadow.bias=-.00025
light.shadow.normalBias=.025
light.shadow.radius=3
scene.add(new T.HemisphereLight(0xe6f6ff,0xb6c7eb,1.53),light,fill)
const ground=new T.Mesh(new T.PlaneGeometry(120,90),new T.ShadowMaterial({opacity:.32}))
ground.rotation.x=-Math.PI/2;ground.position.y=-6.6;ground.receiveShadow=true
scene.add(ground)
const steel=new T.MeshStandardMaterial({color:0x394d63,metalness:.22,roughness:.56,flatShading:true})
const edge=new T.MeshStandardMaterial({color:0x546b7e,metalness:.36,roughness:.48,flatShading:true})
const frame=new T.MeshStandardMaterial({color:0x1d3245,metalness:.14,roughness:.6,flatShading:true})
const glass=new T.MeshLambertMaterial({color:new T.Color(colors.offers).multiplyScalar(.48),emissive:colors.offers,emissiveIntensity:.14})
const bars=new T.MeshStandardMaterial({flatShading:true,roughness:.6,metalness:.06})
const tau=2*Math.PI,clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const meshMatrix=new T.Object3D(),color=new T.Color()
const url=new URLSearchParams(location.hash.slice(1))
let mode=["square","fixed"].includes(url.get("mode"))?url.get("mode"):"radial"
let count=url.get("group")==="labels"?"labels":"files",pitch=.245,yaw=-.44,active=0,w=1,h=1,turn
function add(root,geometry,material,y=0,cast=true){
 const m=new T.Mesh(geometry,material)
 m.position.y=y;m.castShadow=cast;m.receiveShadow=true;root.add(m)
 return m
}
function batch(root,geo,mat,items){
 const b=new T.InstancedMesh(geo,mat,items.length)
 b.userData.items=items;b.castShadow=true;b.receiveShadow=true
 root.add(b)
 return b
}
function instance(mesh,i,x,y,z,angle,wide,tall,deep,tone){
 meshMatrix.position.set(x,y,z);meshMatrix.rotation.set(0,angle,0)
 meshMatrix.scale.set(wide,tall,deep);meshMatrix.updateMatrix()
 mesh.setMatrixAt(i,meshMatrix.matrix)
 if(tone)mesh.setColorAt(i,color.set(tone))
}
function build(s){
 const root=s.group
 for(const obj of [...root.children]){
   obj.geometry.dispose();obj.dispose?.();root.remove(obj)
 }
 s.visible=s.doors.filter(d=>!$("#offers").value||d.kind===$("#offers").value)
 const dims=s.dims=shell(s.visible.length,mode)
 const {height,sides,radius,inset,panes}=dims
 function cap(radiusTop,radiusBottom,ht,y,material){
   add(root,new T.CylinderGeometry(radiusTop,radiusBottom,ht,sides,1,false,-Math.PI/sides),material,y)
 }
 cap(radius,radius,height-.08,height/2,steel)
 cap(radius-.065,radius,.065,height-.018,edge)
 cap(radius,radius-.055,.08,.042,frame)
 const grouped=columns(s.labels,count)
 const rows=foundation(grouped)
 const support=Math.max(...rows.map(r=>Math.hypot(r.x,r.z)))+barRadius+.05
 cap(radius+.03,radius-.01,.115,-.046,edge)
 if(support>inset)add(root,new T.CylinderGeometry(support,support-.03,.095,72),edge,-.055)
 const glassPane=batch(root,new T.BoxGeometry(),glass,s.visible)
 glassPane.castShadow=false
 const reveals=batch(root,new T.BoxGeometry(),frame,s.visible)
 reveals.castShadow=false
 panes.forEach(({x,y,face,size},i)=>{
   const a=face*tau/sides,sn=Math.sin(a),cs=Math.cos(a)
   function square(m,d,f,depth){instance(m,i,x*cs+d*sn,y,-x*sn+d*cs,a,size*f,size*f,depth)}
   square(reveals,inset+.003,1.13,.012)
   square(glassPane,inset+.012,.84,.009)
 })
 const pieces=[]
 for(const {x,z,item,assemblies,packages} of rows){
   if(assemblies)pieces.push({item,x,z,len:assemblies*unit,offset:0,tone:colors.assembly})
   if(packages)pieces.push({item,x,z,len:packages*unit,offset:assemblies*unit,tone:colors.package})
 }
 const stalks=batch(root,new T.CylinderGeometry(barRadius,barRadius,1,6),bars,pieces.map(r=>r.item))
 pieces.forEach(({x,z,len,offset,tone},i)=>{
   instance(stalks,i,x,-.103-offset-len/2,z,0,1,len,1,tone)
 })
 s.columns=grouped
 const text=fmt(s.visible.length)+" offers"
 s.label.querySelector("em").textContent=text
 s.label.querySelector("span span").textContent="  ·  "+fmt(s.total)+" references"
 s.label.setAttribute("aria-label","Inspect "+s.name+", "+text+", "+fmt(s.total)+" references")
 s.label.title=s.dims.sides+" faces · "+s.dims.tiers+" rows · "+grouped.length+(count==="files"?" manifests":" labels")+". Inspect sources"
}
const names=[...new Set(data.flatMap(s=>s.doors.map(r=>r.kind)))].sort()
for(const name of names)$("#offers").add(new Option(roles[name],name))
if(names.includes(url.get("kind")))$("#offers").value=url.get("kind")
for(const [i,s] of data.entries()){
 s.group=new T.Group();scene.add(s.group)
 s.total=s.labels.reduce((n,item)=>n+item.paths.length,0)
 const btn=s.label=document.createElement("button")
 const title=document.createElement("b"),sub=document.createElement("span")
 title.textContent=s.name;sub.append(document.createElement("em"),document.createElement("span"))
 btn.append(title,sub);btn.onclick=()=>inspect(s)
 $("section").append(btn)
 const choose=document.createElement("button")
 choose.textContent=s.name;choose.dataset.scan=i;choose.onclick=()=>{active=i;update()}
 $("#project").append(choose)
}
function draw(){
 const single=phone.matches
 const scale=Math.min(w/(single?10.65:31.95),(h-108)/14.2)
 const y=.23+18/scale
 camera.left=-w/scale/2;camera.right=-camera.left
 camera.top=h/scale/2+y;camera.bottom=-h/scale/2+y
 camera.position.set(0,40*Math.sin(pitch),40*Math.cos(pitch))
 camera.lookAt(0,0,0);camera.updateProjectionMatrix()
 for(const [i,s] of data.entries()){
   s.group.visible=!single||active===i
   s.label.hidden=!s.group.visible
   s.group.rotation.y=yaw
   s.group.position.x=single?0:(i-1)*w/scale/3
 }
 ground.visible=pitch>.03
 ground.material.opacity=.34*clamp((pitch-.03)/.25,0,1)
 renderer.render(scene,camera)
}
function resetHint(){ $("#hint").textContent="Drag to turn  ·  Select a window or column" }
function update(){
 for(const s of data)build(s)
 for(const b of all("[data-mode]"))b.setAttribute("aria-pressed",b.dataset.mode===mode)
 for(const b of all("[data-count]"))b.setAttribute("aria-pressed",b.dataset.count===count)
 for(const b of all("[data-scan]"))b.setAttribute("aria-pressed",+b.dataset.scan===active)
 resetHint();draw()
}
function resize(){
 w=stage.clientWidth;h=stage.clientHeight
 renderer.setSize(w,h)
 draw()
}
const dialog=$("dialog")
function inspect(s,item){
 const offers=$("#windows"),base=$("#columns"),sel=$("#list")
 $("#title").textContent=s.name
 $("#help").hidden=true;$("#readout").hidden=false
 offers.textContent=fmt(s.visible.length)+" offers"
 offers.disabled=!s.visible.length
 base.textContent=fmt(s.columns.length)+(count==="labels"?" labels":" manifests")
 function choose(isBase,selected){
   const items=isBase?s.columns:s.visible
   offers.setAttribute("aria-pressed",!isBase)
   base.setAttribute("aria-pressed",isBase)
   const options=items.map(e=>{
     if(e.kind!=="manifest")return new Option(e.kind+"  ·  "+e.name)
     // Keep a useful filename on a phone. The selected row shows the full path.
     const parts=e.name.split("/")
     let n=1,ending=parts.at(-1)
     while(n<parts.length&&items.some(r=>r!==e&&r.name.endsWith("/"+ending))){
       ending=parts.slice(-(++n)).join("/")
     }
     return new Option(ending)
   })
   sel.replaceChildren(...options)
   function show(){
     const e=items[sel.selectedIndex]
     $("#selected").textContent=e.name
     const unit=e.kind==="manifest"?"reference":"manifest"
     $("#kind").textContent=e.paths?roles[e.kind]+"  ·  "+e.paths.length+" "+unit+(e.paths.length===1?"":"s"):"Offer  ·  "+e.kind
     $("#files").setAttribute("aria-label",e.kind==="manifest"?"References":"Source paths")
     $("#files").replaceChildren(...(e.paths??[e.file]).map(f=>{const li=document.createElement("li");li.textContent=f;return li}))
     $("#files").scrollTop=0
   }
   $("#omitted").textContent=isBase&&s.withheld?"One entry was withheld in this scan and is excluded.":""
   sel.onchange=show
   sel.selectedIndex=Math.max(0,items.indexOf(selected))
   show()
   requestAnimationFrame(()=>{sel.scrollTop=Math.max(0,sel.selectedIndex-2)*(sel.options[0]?.offsetHeight||0)})
 }
 base.onclick=()=>choose(true)
 offers.onclick=()=>choose(false)
 choose(item?!!item.paths:!s.visible.length||pitch<0,item)
 dialog.showModal()
}
$("#info").onclick=()=>{
 $("#readout").hidden=true;$("#help").hidden=false;$("#title").textContent="What is measured?"
 dialog.showModal()
}
$("#close").onclick=()=>dialog.close()
for(const b of all("[data-mode]"))b.onclick=()=>{mode=b.dataset.mode;update()}
for(const b of all("[data-count]"))b.onclick=()=>{count=b.dataset.count;update()}
$("#offers").onchange=update
function viewLabel(name){for(const b of all("[data-view]"))b.setAttribute("aria-pressed",b.dataset.view===name)}
for(const b of all("[data-view]"))b.onclick=()=>{
 cancelAnimationFrame(turn)
 const from=pitch,to={above:1.28,front:.245,below:-.65}[b.dataset.view]
 const start=performance.now()
 viewLabel(b.dataset.view)
 function step(now){
   const t=motion.matches?1:clamp((now-start)/520,0,1)
   pitch=from+(to-from)*(.5-.5*Math.cos(t*Math.PI))
   draw();if(t<1)turn=requestAnimationFrame(step)
 }
 turn=requestAnimationFrame(step)
}
const ray=new T.Raycaster(),cursor=new T.Vector2()
function pick(e){
 cursor.set(e.offsetX/w*2-1,1-e.offsetY/h*2)
 ray.setFromCamera(cursor,camera)
 const first=ray.intersectObjects(data.filter(s=>s.group.visible).map(s=>s.group),true)[0]
 if(!first)return null
 const item=first.object.userData.items?.[first.instanceId]
 return {s:data.find(s=>s.group===first.object.parent),item}
}
let drag=null,pending=null
canvas.onpointerdown=e=>{
 pending=null;cancelAnimationFrame(turn);canvas.setPointerCapture(e.pointerId)
 drag={x:e.clientX,y:e.clientY,pitch,yaw,turned:false}
}
canvas.onpointermove=e=>{
 if(!drag){
  if(e.pointerType!=="mouse")return
  const found=pick(e)
  if(!found)return resetHint()
  const {s,item}=found
  const unit=item?.kind==="manifest"?"reference":"file"
  const suffix=item?.paths?"  ·  "+item.paths.length+" "+unit+(item.paths.length===1?"":"s"):""
  $("#hint").textContent=s.name+"  /  "+(item?item.name+suffix:"Inspect names")
  return
 }
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y
 if(!drag.turned&&Math.hypot(dx,dy)<5)return
 if(!drag.turned)resetHint()
 drag.turned=true;viewLabel("")
 yaw=drag.yaw+dx*.008;pitch=clamp(drag.pitch+dy*.006,-1.39,1.39)
 draw()
}
canvas.onpointerup=e=>{
 pending=drag&&!drag.turned&&pick(e);drag=null
}
// A tap also sends a click. Opening on pointerup lets that same tap pick a
// second row in the list that has just appeared beneath the finger.
canvas.onclick=()=>{
 if(pending)inspect(pending.s,pending.item)
 pending=null
}
canvas.onpointercancel=()=>{pending=drag=null}
canvas.onpointerleave=resetHint
canvas.onkeydown=e=>{
 if(!e.key.startsWith("Arrow"))return
 cancelAnimationFrame(turn);e.preventDefault()
 if(e.key==="ArrowLeft"||e.key==="ArrowRight")yaw+=e.key==="ArrowLeft"?-.18:.18
 else pitch=clamp(pitch+(e.key==="ArrowUp"?.12:-.12),-1.39,1.39)
 viewLabel("");draw()
}
resize();update();viewLabel("front")
new ResizeObserver(resize).observe(stage)
