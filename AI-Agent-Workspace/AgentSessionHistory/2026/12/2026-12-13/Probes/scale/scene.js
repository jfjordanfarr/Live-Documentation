// Compare two proportions at the same capacity. One group contains up to sixteen
// offers of one kind, or sixteen dependency labels from one manifest.
import * as T from "three"
const $=s=>document.querySelector(s),stage=$("#stage"),aside=$("aside"),items=$("#entries")
const scans=DATA
const camera=new T.OrthographicCamera(-1,1,1,-1,.01,800)
const scene=new T.Scene(),renderer=new T.WebGLRenderer({alpha:true,antialias:true})
renderer.setPixelRatio(Math.min(2,devicePixelRatio))
stage.prepend(renderer.domElement)
renderer.domElement.setAttribute("aria-hidden","true")
const hemi=new T.HemisphereLight(0xf1faff,0x8983b2,1.6)
const sun=new T.DirectionalLight(0xfff8ea,2.3)
sun.position.set(-16,36,21)
scene.add(hemi,sun)
const button=(el,on)=>el.setAttribute("aria-pressed",String(on))
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
const cube=new T.BoxGeometry(1,1,1),flat=new T.MeshLambertMaterial(),lit=new T.MeshBasicMaterial()
const c=new T.Color(),dummy=new T.Object3D()
function batch(cap,material=flat){
 const mesh=new T.InstancedMesh(cube,material,cap)
 scene.add(mesh)
 mesh.frustumCulled=false
 mesh.count=0
 return mesh
}
const walls=batch(3500),windows=batch(3500,lit),shutters=batch(3500),glow=batch(3500,lit),marks=batch(16,lit)
const blocks=[walls,windows,shutters,glow,marks]
function box(batch,x,y,z,w,h,d,tint,strength=1){
 dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.updateMatrix()
 const i=batch.count++
 if(i>=batch.instanceMatrix.count)throw Error("instance capacity")
 batch.setMatrixAt(i,dummy.matrix)
 batch.setColorAt(i,c.set(tint).multiplyScalar(strength))
}
function partition(rows,base){
 const groups=new Map()
 const key=r=>base?r.manifest:r.kind
 rows.sort((a,b)=>key(a).localeCompare(key(b),"en")||
   (a.file??"").localeCompare(b.file??"","en")||(a.label??a.name).localeCompare(b.label??b.name,"en"))
 for(const row of rows){
   if(!groups.has(key(row)))groups.set(key(row),[])
   groups.get(key(row)).push(row)
 }
 return [...groups].flatMap(([label,rows])=>{
   const count=Math.ceil(rows.length/16)
   return Array.from({length:count},(_,page)=>({base,label,page,count,rows:rows.slice(16*page,16*page+16)}))
 })
}
let selected=-1,active=null,marked=null,tall=false,k=1,width=1,height=1,zoom=1,pan=0,rise=0
const tiles=[]
const callers=$("#calls")
const procedures=scans.flatMap(s=>s.doors.filter(row=>row.caller!==undefined))
const matched=procedures.filter(row=>row.caller)
callers.add(new Option("All procedures · "+procedures.length,""))
callers.add(new Option("Either caller · "+matched.length,"both"))
for(const file of new Set(matched.map(r=>r.caller))){
 const count=matched.filter(row=>row.caller===file).length
 callers.add(new Option(file.split("/").pop()+" · "+count,file))
}
callers.add(new Option("Neither caller · "+(procedures.length-matched.length),"neither"))
const filtering=()=>!callers.hidden&&!!callers.value
const related=r=>callers.value==="both"?!!r.caller:callers.value==="neither"?r.caller===null:r.caller===callers.value
scans.forEach((sys,i)=>{
 sys.top=partition(sys.doors,false);sys.bottom=partition(sys.declared,true)
 sys.groups=[...sys.top,...sys.bottom]
 if(sys.groups.reduce((n,g)=>n+g.rows.length,0)!==sys.doors.length+sys.declared.length)throw Error("lost row")
 for(const g of sys.groups){g.id=i;tiles.push(g)}
 $("#piece").add(new Option(sys.title,i))
 const tag=sys.tag=document.createElement("button")
 for(const [kind,v] of [["b",sys.title],["i",sys.doors.length.toLocaleString("en")],["i",sys.declared.length]]){
   const part=document.createElement(kind);part.textContent=v;tag.append(part)
 }
 tag.className="tag"
 tag.ariaLabel=sys.title+", "+sys.doors.length+" openings, "+sys.declared.length+" declared dependencies"
 tag.onclick=()=>pick(i)
 stage.append(tag)
})
const point=(x,y,z=0)=>new T.Vector3(x,y,z)
function layOut(){
 const layouts=scans.map(sys=>{
   const columns=n=>Math.min(n,Math.ceil(Math.sqrt(n*(tall?.46:1.65))))
   const high=columns(sys.top.length),low=columns(sys.bottom.length)
   const w=Math.max(high,low),h=Math.ceil(sys.top.length/high),b=Math.ceil(sys.bottom.length/low)
   const d=clamp(Math.sqrt(w)*.95,1.1,4)
   return {w,h,b,d,high,low,span:w+.38*d}
 })
 const total=layouts.reduce((n,l)=>n+l.span,0)+5
 let x=-total/2
 scans.forEach((s,i)=>{
   const l=layouts[i]
   l.x=x+l.span/2+.19*l.d
   x+=l.span+2.5
   s.l=l
   for(const [list,columns] of [[s.top,l.high],[s.bottom,l.low]]){
     list.forEach((g,j)=>{
       g.x=l.x+(j%columns)-(columns-1)/2
       g.y=(g.base?-1:1)*(.86+Math.floor(j/columns))
       g.z=g.base?-.18:0
     })
   }
 })
}
function drawWall(){
 for(const b of blocks)b.count=0
 for(const [i,s] of scans.entries()){
   const {x,h,b,d,high,low,w}=s.l
   const light=selected===-1||selected===i?1:.26
   box(walls,x,h/2+.36,-d/2-.09,high+.2,h+.1,d,"#57779a",light)
   box(walls,x,h+.48,-d/2,high+.36,.13,d+.32,"#91abc5",light)
   box(walls,x,h+.57,-d/2,high-.05,.045,d-.05,"#65859d",light)
   box(walls,x,.15,-d/2,w+.54,.33,d+.45,"#6887a7",light)
   box(windows,x,-.04,.20,w+.48,.055,.025,"#d7edff",light*.79)
   box(walls,x,-b/2-.36,-d/2-.17,low+.1,b+.16,d-.22,"#685b82",light*.75)
   box(walls,x,-b-.53,-d/2-.16,low+.19,.14,d-.06,"#8c78ae",light)
   for(let j=0;j<=high;j++)box(walls,x+j-high/2,h/2+.36,.012,.041,h+.13,.08,"#91acbe",light)
   for(let j=0;j<=h;j++)box(walls,x,j+.36,.012,high+.1,.038,.092,"#7894ad",light)
   for(let j=0;j<=h;j++)box(walls,x-high/2-.108,j+.36,-d/2-.08,.045,.03,d+.04,"#8198ad",light*.63)
   for(let col=0;col<low;col++)box(walls,x+col-(low-1)/2,-.21,-d*.49,.28,.51,d*.48,"#9d8bbb",light)
   for(const g of s.groups){
     const {x,y,z,base}=g
     const compare=filtering()&&g.id===selected
     const dim=light*(selected>=0&&g.id===selected&&g!==active&&!compare?.68:1)
     const shown=compare?g.rows.filter(related).length:g.rows.length
     const tone=base?BASE:OFFERS
     box(walls,x,y,z-.037,.935,.935,.12,base?"#413b57":"#22354c",dim)
     // Recessed lights. Split a grouped window into its own actual rows on approach.
     box(glow,x,y,z+.026,.76,base?.46:.76,.012,tone,dim*(shown?.22+.52*shown/16:.052))
     for(const [j,r] of g.rows.entries()){
       const a=x+((j%4)-1.5)*.215,b=y+(1.5-Math.floor(j/4))*.215
       const on=g===active&&r===marked
       box(shutters,a,b,z+.042,.21,.21,.035,base?"#706587":"#4e667a",dim)
       box(windows,a,b,z+.06,.155,base?.083:.155,.018,tone,dim*(compare&&!related(r)?.095:on?1:.9))
       if(on)for(const step of [-.1,.1]){
         box(marks,a+step,b,z+.088,.023,.216,.02,"#fff4be")
         box(marks,a,b+step,z+.088,.216,.023,.02,"#fff4be")
       }
     }
     if(g===active){
       for(const d of [-.49,.49]){
         box(marks,x+d,y,z+.10,.052,1,.055,"#fff1ce")
         box(marks,x,y+d,z+.10,1,.052,.055,"#fff1ce")
       }
     }
   }
 }
 for(const b of blocks){
   b.instanceMatrix.needsUpdate=true
   if(b.instanceColor)b.instanceColor.needsUpdate=true
 }
}
let view={x:0,y:0,z:0,s:1,yaw:0,pitch:0},from,to,time,request
const direction=v=>point(-Math.sin(v.yaw)*Math.cos(v.pitch),Math.sin(v.pitch),Math.cos(v.yaw)*Math.cos(v.pitch))
function face(v){
 camera.position.copy(point(v.x,v.y,v.z)).addScaledVector(direction(v),180)
 camera.lookAt(v.x,v.y,v.z)
 camera.updateMatrixWorld()
}
function change(instant=false){
 const r=stage.getBoundingClientRect()
 width=r.width;height=r.height
 renderer.setSize(width,height,false)
 const focus=selected!==-1
 const members=focus?[scans[selected]]:scans
 const target={yaw:focus?.21:.38,pitch:focus?.14:.23,x:0,y:0,z:0,s:1}
 face(target)
 const bounds=new T.Box3()
 for(const {l} of members){
   for(const x of [l.x-l.w/2-.34,l.x+l.w/2+.34])for(const y of [-l.b-.66,l.h+.68])
     for(const z of [.2,-l.d-.36])bounds.expandByPoint(point(x,y,z).applyMatrix4(camera.matrixWorldInverse))
 }
 const size=bounds.getSize(point()),mid=bounds.getCenter(point()).applyMatrix4(camera.matrixWorld)
 const m=width<600
 const top=focus?18:m?74:87
 const scale=Math.min((width-(m?22:70))/size.x,(height-top-76)/size.y)
 k=Math.max(.1,scale*zoom)
 const aim=active&&zoom>1?point(active.x,active.y,active.z):mid
 const centre=aim.addScaledVector(point(1,0,0).applyQuaternion(camera.quaternion),pan/k)
   .addScaledVector(point(0,1,0).applyQuaternion(camera.quaternion),(rise+(top-76)/2)/k)
 Object.assign(target,{x:centre.x,y:centre.y,z:centre.z,s:k})
 from=view;to=target;time=performance.now()
 if(instant||matchMedia("(prefers-reduced-motion:reduce)").matches)from=to
 cancelAnimationFrame(request);animate(time)
}
function animate(now){
 const t=from===to?1:clamp((now-time)/490,0,1)
 const f=t*t*(3-2*t)
 view=Object.fromEntries(Object.keys(to).map(k=>[k,from[k]+(to[k]-from[k])*f]))
 paint()
 if(t<1)request=requestAnimationFrame(animate)
}
function screen(x,y,z=0){
 const p=point(x,y,z).project(camera)
 return [(p.x+1)*width/2,(1-p.y)*height/2]
}
function paint(){
 face(view)
 const s=view.s
 camera.left=-(camera.right=width/(2*s))
 camera.bottom=-(camera.top=height/(2*s))
 camera.updateProjectionMatrix()
 // The large panes and small lights are alternative representations of the same rows.
 const detail=s>=24
 glow.visible=!detail
 shutters.visible=detail
 windows.visible=detail
 renderer.render(scene,camera)
 stage.dataset.scale=s.toFixed(2)
 stage.dataset.detail=String(detail)
 const positions=[]
 for(const {tag,l} of scans){
   tag.hidden=selected!==-1
   if(tag.hidden)continue
   const [x,y]=screen(l.x,l.h+.7,-l.d*.8)
   const half=tag.offsetWidth/2+3
   const a=clamp(x,half,width-half),h=tag.offsetHeight
   positions.push({tag,x:a,y:clamp(y-5,h+6,height-60),half,h})
 }
 // Start with the lowest labels. Shift only their higher neighbours, keeping the room under each one fixed.
 const seen=[]
 for(const p of positions.sort((a,b)=>b.y-a.y)){
   for(const q of seen){
     if(Math.abs(q.x-p.x)<p.half+q.half&&p.y>q.y-q.h-5)p.y=q.y-q.h-5
   }
   p.tag.style.left=p.x+"px";p.tag.style.top=p.y+"px"
   seen.push(p)
 }
}
const list=()=>active.base?scans[selected].bottom:scans[selected].top
const label=g=>g.base?g.label.split("/").pop():g.label.replaceAll("-"," ")
function update(){
 $("#piece").value=selected
 $("#help").textContent=active?"Select a group or zoom in to choose one entry":"Select a building to inspect a group"
 aside.hidden=!active
 callers.hidden=active?.rows[0].caller===undefined
 if(callers.hidden)callers.value=""
 if(active){
   const s=scans[selected]
   $("#name").textContent=s.title
   $("#totals").textContent=s.files.toLocaleString("en")+" files · "+s.unmatched+" unmatched references"
   for(const [b,base,n] of [[$("#doors"),false,s.doors.length],[$("#libs"),true,s.declared.length]]){
     button(b,active.base===base)
     b.textContent=(base?"Declared ":"Offered ")+n.toLocaleString("en")
   }
   const totals=new Map()
   for(const g of list())totals.set(g.label,(totals.get(g.label)??0)+g.rows.length)
   const groups=$("#groups"),sheet=$("#sheet")
   groups.replaceChildren();sheet.replaceChildren()
   for(const [key,total] of totals){
     const option=new Option(key+" · "+total,key)
     option.title=key;groups.add(option)
   }
   groups.value=active.label;groups.title=groups.value
   list().forEach((g,i)=>{
     if(g.label!==active.label)return
     const n=g.page*16+1
     sheet.add(new Option(n+" – "+(n+g.rows.length-1)+" · "+label(g),i))
   })
   const ix=list().indexOf(active)
   sheet.value=ix
   $("#prev").disabled=ix===0
   $("#next").disabled=ix===list().length-1
   $("#detail").textContent=active.base?active.label:"From "+new Set(active.rows.map(r=>r.file)).size+" source file"+(new Set(active.rows.map(r=>r.file)).size===1?"":"s")
   if(!callers.hidden)$("#detail").textContent=filtering()?active.rows.filter(related).length+" of "+active.rows.length+" highlighted here":"Compare the two calling files"
   items.replaceChildren()
   for(const r of active.rows){
     const b=document.createElement("button")
     b.textContent=r.name??r.label
     b.title=b.textContent+" · "+(r.file??r.manifest)
     button(b,r===marked)
     if(filtering())b.dataset.related=String(related(r))
     if(r===marked){
       const p=document.createElement("small")
       p.textContent=r.file??r.manifest
       b.append(p)
       if(r.caller!==undefined){
         const call=document.createElement("small")
         call.textContent=r.caller?"Called from "+r.caller:"No match in the two callers"
         b.append(call)
       }
     }
     b.onclick=()=>{
       const y=items.scrollTop
       marked=marked===r?null:r
       update();items.scrollTop=y
       const entry=items.querySelectorAll("button")[active.rows.indexOf(r)]
       entry.focus({preventScroll:true})
       if(entry.offsetHeight>=items.clientHeight)items.scrollTop=entry.offsetTop-items.firstElementChild.offsetTop
       else entry.scrollIntoView({block:"nearest"})
       if(marked)zoom=Math.min(6,Math.max(zoom,2.2,90*zoom/k))
       pan=rise=0;change()
     }
     items.append(b)
     if(r===marked&&r.others){
       const paths=document.createElement("details"),summary=document.createElement("summary")
       summary.textContent="Also declared in "+r.others.length+" other file"+(r.others.length===1?"":"s")
       paths.append(summary)
       for(const path of r.others){
         const name=document.createElement("small")
         name.textContent=path
         paths.append(name)
       }
       items.append(paths)
     }
   }
 }
 button($("#wide"),!tall);button($("#tall"),tall)
 drawWall()
}
function pick(i,g,which){
 const swap=i!==selected
 if(swap)zoom=1
 selected=i
 active=g??scans[i]?.top[0]??null
 marked=which??null
 pan=rise=0
 update()
 aside.scrollTop=items.scrollTop=0
 change()
}
function frame(){zoom=1;pan=rise=0;change()}
function scale(f){
 if(selected===-1&&f>1){pick(1);return}
 if(selected!==-1&&f<1&&zoom<=1.001){pick(-1);return}
 zoom=clamp(zoom*f,1,6);pan=rise=0;change()
}
$("#piece").onchange=e=>pick(+e.target.value)
callers.onchange=()=>{
 const y=items.scrollTop,offset=aside.scrollTop
 update();items.scrollTop=y
 aside.scrollTop=offset
 paint()
}
$("#doors").onclick=()=>pick(selected,scans[selected].top[0])
$("#libs").onclick=()=>pick(selected,scans[selected].bottom[0])
$("#groups").onchange=e=>pick(selected,list().find(g=>g.label===e.target.value))
$("#sheet").onchange=e=>pick(selected,list()[+e.target.value])
$("#prev").onclick=()=>pick(selected,list()[list().indexOf(active)-1])
$("#next").onclick=()=>pick(selected,list()[list().indexOf(active)+1])
$("#all").onclick=()=>pick(-1)
$("#plus").onclick=()=>scale(1.75)
$("#minus").onclick=()=>scale(1/1.75)
$("#reset").onclick=frame
for(const [i,b] of [$("#wide"),$("#tall")].entries())b.onclick=()=>{
 if(tall===!!i)return
 tall=!!i;layOut();update();pan=rise=0;change(true)
}
addEventListener("keydown",e=>{
 if(e.target instanceof HTMLSelectElement)return
 if(e.key==="Escape"){if(zoom>1)frame();else pick(-1)}
 if(e.key==="+"||e.key==="=")scale(1.75)
 if(e.key==="-")scale(1/1.75)
})
let drag
const canvas=renderer.domElement
function at(x,y){
 const r=canvas.getBoundingClientRect()
 const ray=new T.Raycaster()
 ray.setFromCamera(new T.Vector2(2*(x-r.left)/width-1,1-2*(y-r.top)/height),camera)
 const p=point()
 for(const g of tiles){
   if(selected!==-1&&selected!==g.id)continue
   ray.ray.intersectPlane(new T.Plane(point(0,0,1),-g.z-.06),p)
   const a=p.x-g.x+.5,b=g.y-p.y+.5
   if(a<0||a>=1||b<0||b>=1)continue
   const i=clamp(Math.floor((a-.07)/.215),0,3)+4*clamp(Math.floor((b-.07)/.215),0,3)
   return {g,row:view.s>65?g.rows[i]:null}
 }
}
canvas.onpointerdown=e=>{
 if(e.button)return
 canvas.setPointerCapture(e.pointerId)
 drag={x:e.clientX,y:e.clientY,a:pan,b:rise,moved:false}
}
canvas.onpointermove=e=>{
 if(!drag){canvas.style.cursor=at(e.clientX,e.clientY)?"pointer":zoom>1?"grab":"";return}
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y
 if(Math.abs(dx)+Math.abs(dy)>5)drag.moved=true
 if(!drag.moved||zoom===1)return
 pan=clamp(drag.a-dx,-width*1.6,width*1.6)
 rise=clamp(drag.b+dy,-height*1.6,height*1.6)
 change(true)
}
canvas.onpointercancel=()=>drag=null
canvas.onpointerup=e=>{
 const clicked=drag&&!drag.moved;drag=null
 if(!clicked)return
 const hit=at(e.clientX,e.clientY)
 if(hit){
   if(selected===hit.g.id&&hit.g===active&&!hit.row){zoom=Math.max(1,zoom===1?3:1)}
   pick(hit.g.id,hit.g,hit.row)
   if(marked)items.querySelector('[aria-pressed=true]').scrollIntoView({block:"nearest"})
 }else if(zoom>1)frame()
}
let last=-Infinity
canvas.addEventListener("wheel",e=>{
 e.preventDefault()
 const elapsed=e.timeStamp-last;last=e.timeStamp
 if(elapsed<140)return
 const hit=at(e.clientX,e.clientY)
 if(e.deltaY<0&&hit&&(selected<0||hit.g!==active)){pick(hit.g.id,hit.g);return}
 scale(e.deltaY<0?1.75:1/1.75)
},{passive:false})
addEventListener("resize",()=>change(true))
layOut();update();change(true)
if(location.hash==="#calls"){
 const row=matched[0],i=scans.findIndex(s=>s.doors.includes(row))
 callers.value="both"
 pick(i,scans[i].top.find(g=>g.rows.includes(row)))
}
// From the sky view, open the selected system on the side the reader was inspecting.
const [name,side]=location.hash.slice(1).split("/")
const chosen=scans.findIndex(s=>s.name===name)
if(chosen>=0){
 const s=scans[chosen]
 pick(chosen,(side==="declared"?s.bottom:s.top)[0])
 change(true)
}
