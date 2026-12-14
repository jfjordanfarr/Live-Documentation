// The same three joins as the wall comparison. One pane per offer, one pendant per
// label or per file and label. The hills, water and light are orientation cues only.
import * as T from "three"
const scans=DATA,$=s=>document.querySelector(s),stage=$("main")
const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.1,210)
const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
const canvas=renderer.domElement
stage.prepend(canvas)
canvas.setAttribute("aria-hidden","true")
scene.fog=new T.FogExp2(0xd9f2fa,.011)
const sun=new T.DirectionalLight(0xffefd0,3.4)
sun.castShadow=true
sun.shadow.mapSize.set(2048,2048)
Object.assign(sun.shadow.camera,{left:-22,right:22,bottom:-22,top:22,near:3,far:90})
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.bias=-.00025
sun.shadow.normalBias=.015
sun.shadow.radius=2
scene.add(new T.HemisphereLight(0xe9f5ff,0xa9a7c3,1.35),sun,sun.target)
const tau=Math.PI*2,clamp=(x,l,h)=>Math.min(h,Math.max(l,x))
let seed=178
function rand(){seed=16807*seed%2147483647;return seed/2147483647}
const matte=new T.MeshLambertMaterial({flatShading:true})
const white=new T.MeshBasicMaterial()
const color=new T.Color(),dummy=new T.Object3D()
function batch(geo,count,material=matte,cast=true){
 const b=new T.InstancedMesh(geo,material,count)
 b.count=0;b.castShadow=cast;b.receiveShadow=material!==white;b.frustumCulled=false
 scene.add(b)
 return b
}
function add(b,x,y,z,w,h,d,c,yaw=0,tilt=0,l=1){
 const i=b.count++
 if(i>=b.instanceMatrix.count)throw Error("instance capacity")
 dummy.position.set(x,y,z);dummy.rotation.set(0,yaw,tilt,"YXZ");dummy.scale.set(w,h,d);dummy.updateMatrix()
 b.setMatrixAt(i,dummy.matrix);b.setColorAt(i,color.set(c).multiplyScalar(l))
}
const rock=batch(new T.CylinderGeometry(1,.78,1,7),1600)
const grass=batch(new T.CylinderGeometry(1,1,1,7),1600)
const buildings=batch(new T.CylinderGeometry(1,1,1,48),130)
const panes=batch(new T.BoxGeometry(1,1,1),2300,white,false)
const glass=batch(new T.BoxGeometry(1,1,1),2300)
const points=new T.CylinderGeometry(1,.55,.82,5,1,true).translate(0,.09,0)
const gems=[0,1].map(()=>[batch(points,1600),batch(new T.CylinderGeometry(.55,0,.18,5),1600)])
const forest=batch(new T.ConeGeometry(1,1,6),3200)
const pines=batch(new T.ConeGeometry(1,1,6),220)
const stone=batch(new T.DodecahedronGeometry(1,0),400)
function elevation(x,z){
 const r=Math.abs(x+3.4*Math.sin(z*.32)+.09*z-1)
 const ridges=(.8+.25*Math.sin(x*.7+z*.2)+.31*Math.sin(z*.8-x*.1)+.32*Math.cos(x*.48-z*.27))
 return clamp((r-1.1)*.38,0,1)*ridges*.88-.19+clamp((Math.hypot(x,z)-19)/24,0,1)*ridges*4
}
const geo=new T.PlaneGeometry(180,170,310,302)
geo.rotateX(-Math.PI/2);geo.translate(0,0,-23)
const positions=geo.attributes.position,colors=[]
for(let i=0;i<positions.count;i++){
 const x=positions.getX(i),z=positions.getZ(i)
 const y=elevation(x,z)+rand()*.07
 positions.setY(i,y)
 color.set(y<.065?0xfadd9a:y<.31?0xa7c97d:y<2?0x7db176:0x649b88).multiplyScalar(.94+rand()*.12)
 colors.push(color.r,color.g,color.b)
}
geo.setAttribute("color",new T.Float32BufferAttribute(colors,3))
geo.computeVertexNormals()
const ground=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,flatShading:true}))
const river=new T.Mesh(new T.PlaneGeometry(180,180),new T.MeshLambertMaterial({color:0x4aa7b0}))
river.rotation.x=-Math.PI/2;river.position.z=-22
ground.receiveShadow=river.receiveShadow=true
scene.add(ground,river)
for(let j=0;j<145;j++){
 const cx=rand()*68-34,cz=rand()*46-30
 for(let k=0;k<20;k++){
   const x=cx+rand()*3,z=cz+rand()*2,h=.24+rand()*.47,y=elevation(x,z)
   if(y>.12)add(forest,x,y+h*.47,z,h*.27,h,h*.27,k%3?0x27615a:0x538450)
 }
}
for(let i=0;i<96;i++){
 const a=tau*i/96,r=52+rand()*25
 add(stone,r*Math.sin(a),-3,r*Math.cos(a),7+rand()*11,6+rand()*6,10,0x81b1bc,a,rand()*.5)
}
const alt=7.9
const all=$("button[data-i]")
let focus=innerWidth<660?0:-1,byFile=1,pitch=.33,yaw=0,zoom=1,w=1,h=1
function island(s,i){
 const x=s.x=(i-1)*9.05,z=s.z=i===1?-2.1:.55
 const radius=s.r=2.25+.022*Math.sqrt(s.doors.length)+.023*Math.sqrt(s.declared.length)
 // Stagger the basalt columns. Each island stays anchored as its underside changes.
 for(let row=-9;row<=9;row++)for(let col=-9;col<=9;col++){
   const dx=(col+(row%2)*.5)*.56,dz=row*.48
   const r=Math.hypot(dx,dz)/radius
   if(r>1+(rand()-.5)*.10)continue
   const top=alt+.06*rand()-.24*r**3
   const len=.48+.46*rand()+.86*(1-r)
   const a=rand()*tau
   add(rock,x+dx,top-len*.5,z+dz,.377,len,.377,0x93796d,a,0,.64+rand()*.56)
   add(grass,x+dx,top+.015,z+dz,.375,.14,.375,0x9cbb68,a,0,.71+rand()*.5)
   if(r>.75&&rand()<.29){
     const t=.21+.52*rand()
     add(pines,x+dx,top+t*.5,z+dz,.13,t,.13,0x306a53,a)
   }
 }
 // One marker per offer. A full drum has five storeys, then the next one steps inward.
 const wall=radius*.71
 let height=.10,remaining=s.doors.length
 for(let level=0;remaining;level++){
   const r=Math.max(.85,wall-level*.21)
   const slots=Math.floor(tau*r/.149),rows=Math.min(5,Math.ceil(remaining/slots))
   const width=tau*r/slots,ht=rows*.177+.15
   add(buildings,x,alt+height+.022,z,r+.10,.085,r+.10,0xdbc097)
   add(buildings,x,alt+height+ht/2,z,r,ht,r,0x64757a)
   for(let row=0;row<rows;row++){
     const n=Math.min(slots,remaining)
     for(let k=0;k<n;k++){
       const a=tau*k/n+.17*level,xx=Math.sin(a),zz=Math.cos(a)
       const y=alt+height+.168+row*.177
       add(glass,x+xx*r,y,z+zz*r,width*.84,.145,.035,0x1c3449,a)
       add(panes,x+xx*(r+.021),y,z+zz*(r+.021),width*.6,.106,.014,OFFERS,a)
     }
     remaining-=n
   }
   height+=ht
   add(buildings,x,alt+height,z,r+.085,.083,r+.085,0xf5d9a3)
   height+=.08
 }
 add(buildings,x,alt+height,z,Math.max(.62,wall-.21*Math.floor((height-.1)/1.115))*.78,.1,Math.max(.62,wall-.21*Math.floor((height-.1)/1.115))*.78,0x8cae72)
 s.height=height
 s.total=s.declared.reduce((n,d)=>n+1+(d.others?.length??0),0)
 for(const [j,n] of [s.declared.length,s.total].entries()){
   const [stem,tip]=gems[j]
   for(let k=0;k<n;k++){
     const a=k*2.39996323,r=Math.sqrt((k+.5)/n)
     const spread=Math.min(radius*.95,.153*Math.sqrt(n))
     const dx=spread*Math.sin(a)*r,dz=spread*Math.cos(a)*r
     const b=clamp(spread/Math.sqrt(n)*1.16,.065,.18)
     const h=.78+Math.sqrt(n)*.154*(.17+.88*(1-r**1.5))*(.84+.33*rand())
     const tone=rand()*.55+.55
     add(stem,x+dx,alt-.43-.41*h,z+dz,b,h,b,BASE,a,0,tone)
     add(tip,x+dx,alt-.43-.91*h,z+dz,b,h,b,BASE,a,0,tone*1.38)
   }
 }
 const nav=document.createElement("button")
 nav.textContent=s.title;nav.dataset.i=i;all.parentNode.append(nav)
 const label=s.label=document.createElement("button")
 label.className="n";label.dataset.i=i;stage.append(label)
 const title=document.createElement("span");title.textContent=s.title;label.append(title)
 const counts=document.createElement("small");label.append(counts)
 for(const [name,n] of [["above",s.doors.length],["below",s.total]]){
    const b=document.createElement("b");b.className=name;b.textContent=n;counts.append(b)
 }
}
scans.forEach(island)
for(const g of [panes,...gems.flat()])if(g.count===0)throw Error("no entries")
function draw(){
 const wide=focus===-1
 const span=wide?29:10
 const dist=wide?36:30
 const field=Math.max(.282,span/(2*dist*camera.aspect*.95))/zoom
 camera.fov=2*Math.atan(field)*180/Math.PI
 camera.updateProjectionMatrix()
 const x=wide?0:scans[focus].x,z=wide?0:scans[focus].z
 const mid=focus===1||wide?6.25:5.7
 const y=mid+(8.1-mid)*clamp((.33-pitch)/.43,0,1)
 camera.position.set(x+dist*Math.sin(yaw)*Math.cos(pitch),y+dist*Math.sin(pitch),z+dist*Math.cos(yaw)*Math.cos(pitch))
 camera.lookAt(x,y,z);camera.updateMatrixWorld()
 const a=+$("#sun").value*.009
 sun.position.set(26*Math.sin(a),36,-22*Math.cos(a))
 renderer.render(scene,camera)
 for(const [i,s] of scans.entries()){
   const label=s.label
   label.hidden=!wide&&focus!==i
   label.style.display=label.hidden?"none":""
   if(label.hidden)continue
   const v=new T.Vector3(s.x,alt+s.height+.16,s.z).project(camera)
   const px=clamp((1+v.x)*w*.5,3+label.offsetWidth/2,w-3-label.offsetWidth/2)
   const py=clamp((1-v.y)*h*.5-label.offsetHeight-10,6,h-label.offsetHeight-8)
   label.style.transform="translate("+Math.round(px-label.offsetWidth*.5)+"px,"+Math.round(py)+"px)"
 }
}
function update(){
 $("header a").href="Start.html"+(focus<0?"":"#"+scans[focus].name+(pitch<0?"/declared":"/offered"))
 for(const [j,pair] of gems.entries())for(const obj of pair)obj.visible=j===byFile
 for(const s of scans){
   const count=byFile?s.total:s.declared.length
   s.label.querySelector(".below").textContent=count
   s.label.setAttribute("aria-label",s.title+", "+s.doors.length+" offers, "+count+(byFile?" manifest and label pairs":" distinct labels"))
 }
 for(const btn of document.querySelectorAll("nav [data-i]"))btn.setAttribute("aria-pressed",String(+btn.dataset.i===focus))
 for(const [id,pressed] of [["low",pitch<0],["high",pitch>=0],["labels",!byFile],["pairs",!!byFile]])$("#"+id).setAttribute("aria-pressed",String(pressed))
 draw()
}
function resize(){
 w=stage.clientWidth;h=stage.clientHeight
 renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix()
 draw()
}
for(const b of document.querySelectorAll("[data-i]"))b.onclick=()=>{focus=+b.dataset.i;yaw=0;zoom=1;update()}
$("#labels").onclick=()=>{byFile=0;update()}
$("#pairs").onclick=()=>{byFile=1;update()}
$("#low").onclick=()=>{pitch=-.10;yaw=0;zoom=1;update()}
$("#high").onclick=()=>{pitch=.33;yaw=0;zoom=1;update()}
$("#sun").oninput=draw
let drag=null
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,yaw,pitch]
}
canvas.onpointermove=e=>{
 if(!drag)return
 yaw=clamp(drag[2]-(e.clientX-drag[0])*.005,-.83,.83)
 pitch=clamp(drag[3]+(e.clientY-drag[1])*.004,-.105,.76)
 update()
}
canvas.onpointercancel=canvas.onpointerup=()=>{drag=null}
canvas.onwheel=e=>{
 e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.001),.74,2.1);draw()
}
resize();update();new ResizeObserver(resize).observe(stage)
