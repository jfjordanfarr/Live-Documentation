// The map already decided which references exist and where their laces meet the edges.
// Recover the middle of each matching pair in that card's own coordinate space.
;(()=>{
 const examples=__START__,home=examples[0]
 if(!location.search){location.replace(location.href.split("#")[0]+home);return}
 const $=s=>document.querySelector(s),map=$("#map-container"),paths=$("#map-connections")
 const buttons=[...document.querySelectorAll("#lace button")],amount=$("#lace input")
 const pick=$("#lace select"),status=$("#lace output"),view=$("#view-map")
 pick.onchange=()=>{location.search=examples[+pick.value]}
 // Count what a surface change can reveal, even when the current face is opaque.
 function report(){
   const frame=view.getBoundingClientRect()
   let n=0
   if(frame.width&&frame.height)for(const card of lit){
     for(const path of card.querySelectorAll(".inner-cords path")){
       const r=path.getBoundingClientRect()
       if(r.right>frame.left&&r.left<frame.right&&r.bottom>=frame.top&&r.top<=frame.bottom)n++
     }
   }
   const msg=n?n+(n===1?" self-link in view":" self-links in view"):"No self-links in view"
   if(status.textContent!==msg)status.textContent=msg
   for(const el of [...buttons,amount])el.disabled=!n
 }
 function mode(id){
  for(const b of buttons)b.setAttribute("aria-pressed",String(b.id===id))
  map.dataset.veil=id
 }
 for(const b of buttons)b.onclick=()=>mode(b.id)
 amount.oninput=()=>{
   if(map.dataset.veil==="opaque")mode("veil")
   map.style.setProperty("--show-through",amount.value/100)
 }
 mode("veil")
 const svg=(tag,attrs,parent)=>{
   const el=document.createElementNS("http://www.w3.org/2000/svg",tag)
   for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v)
   parent.append(el);return el
 }
 let index=0,highlight
 const lit=new Set()
 function follow(row){
   highlight=row
   for(const card of lit){
     const name=row&&card.contains(row)?row.dataset.symbol:undefined
     const cords=card.querySelectorAll(".inner-cords path")
     for(const p of cords)p.classList.toggle("followed",!!name&&(p.dataset.source===name||p.dataset.target===name))
     card.toggleAttribute("data-follow-lace",!!card.querySelector(".inner-cords .followed"))
   }
 }
 for(const type of ["pointerover","focusin"])map.addEventListener(type,e=>{
    const row=e.target.closest(".symbol-row")
    if(row!==highlight)follow(row)
 })
 for(const type of ["pointerleave","focusout"])map.addEventListener(type,()=>follow(null))
 function edge(el,rect,k,border){
   const points=el.points,i=points.numberOfItems/2
   if(!Number.isInteger(i)||!i)return
   const a=points.getItem(i-1),b=points.getItem(i)
   const p=new DOMPoint((a.x+b.x)/2,(a.y+b.y)/2).matrixTransform(el.getScreenCTM())
   return [(p.x-rect.left)/k-border,(p.y-rect.top)/k-border]
 }
 function draw(){
   scheduled=false
   const byId=new Map()
   for(const el of paths.querySelectorAll("polygon.self-loop")){
     const {sourceId:file,targetId,sourceSymbol,targetSymbol,kind}=el.dataset
     if(file!==targetId||!el.points.numberOfItems)continue
     const pairs=byId.get(file)??new Map()
     const key=JSON.stringify([sourceSymbol,targetSymbol,kind])
     const link=pairs.get(key)??{source:sourceSymbol,target:targetSymbol}
     link[el.classList.contains("self-loop-provider")?"a":"b"]=el
     pairs.set(key,link);byId.set(file,pairs)
   }
   const keep=new Set()
   for(const card of map.querySelectorAll(".node-card")){
     const pairs=byId.get(card.dataset.id)
     if(!pairs)continue
     const rect=card.getBoundingClientRect()
     if(!rect.width||!card.offsetWidth)continue
     const k=rect.width/card.offsetWidth
     const laces=[]
     for(const {source,target,a,b} of pairs.values()){
       if(!a||!b)continue
       const first=edge(a,rect,k,card.clientLeft),last=edge(b,rect,k,card.clientLeft)
       if(!first||!last||Math.abs(first[0]-last[0])<rect.width/k*.8)continue
       laces.push({source,target,first,last})
     }
     if(!laces.length)continue
     keep.add(card)
     const key=JSON.stringify(laces,(_,v)=>typeof v==="number"?Math.round(v*4)/4:v)
     if(card.underKey===key&&card.querySelector(".inner-cords"))continue
     card.underKey=key
     card.querySelector(".inner-cords")?.remove()
     const layer=svg("svg",{class:"inner-cords",width:card.clientWidth,height:card.clientHeight,"aria-hidden":"true"},card)
     const defs=svg("defs",{},layer)
     const id="thread-"+index++
     const gradient=svg("linearGradient",{id,x1:laces[0].first[0]<laces[0].last[0]?0:1,x2:laces[0].first[0]<laces[0].last[0]?1:0},defs)
     for(const [offset,role] of [[0,"offers"],[1,"uses"]])svg("stop",{offset,"stop-color":"var(--role-"+role+")"},gradient)
     for(const {source,target,first:[a,y],last:[b,z]} of laces){
       const mid=(a+b)/2
       svg("path",{d:"M"+a+" "+y+" C"+mid+" "+y+" "+mid+" "+z+" "+b+" "+z,stroke:"url(#"+id+")","data-source":source,"data-target":target},layer)
     }
   }
   for(const card of lit)if(!keep.has(card)){
     card.querySelector(".inner-cords")?.remove()
     card.removeAttribute("data-follow-lace")
   }
   lit.clear();for(const card of keep)lit.add(card)
   follow(highlight)
   report()
 }
 let scheduled=false
 function queue(){if(!scheduled){scheduled=true;requestAnimationFrame(draw)}}
 new MutationObserver(queue).observe(paths,{childList:true,subtree:true,attributes:true,attributeFilter:["points"]})
 const watch=new MutationObserver(queue)
 for(const el of [map,$("#map-viewport"),view])watch.observe(el,{attributes:true,attributeFilter:["style","class"]})
 new ResizeObserver(queue).observe(view)
 addEventListener("resize",queue)
 map.addEventListener("animationend",queue)
 queue()
})()
