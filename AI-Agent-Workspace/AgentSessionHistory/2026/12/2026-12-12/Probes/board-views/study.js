/** Compare three navigable arrangements over the same WorldModel facts without changing the Explorer. */
(() => {
const $ = s => document.querySelector(s)
const scene = $('#scene')
const status = $('#status')
const reduced = matchMedia('(prefers-reduced-motion:reduce)')
const format = n => (+n).toFixed(2)
const clamp = (n,lo,hi) => Math.max(lo,Math.min(hi,n))
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const path = (d,attrs='') => '<path d="'+d+'" '+attrs+'/>'
const vec = points=>points.map(q=>q.map(format).join(',')).join(' ')
const shape = (points,attrs='') => '<polygon points="'+vec(points)+'" '+attrs+'/>'
const at = (x,y) => 'translate('+format(x)+' '+format(y)+')'
const rect = (x,y,width,height,attrs='')=>'<rect x="'+format(x)+'" y="'+format(y)+'" width="'+format(width)+'" height="'+format(height)+'" '+attrs+'/>'
const text = (label, x, y, cls='') => '<text class="'+cls+'" x="'+format(x)+'" y="'+format(y)+'">'+esc(label)+'</text>'
const icon = d => '<svg fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">'+path(d)+'</svg>'
const test = document.createElement('canvas').getContext('2d')
const widthOf = (s,size=14,weight=650) => {
  test.font=weight+' '+size+'px system-ui'
  return test.measureText(s).width
}
const arrow = icon("M5 19 18 6 M7 6h11v11")
$('#turn').innerHTML = icon('M4 12a8 8 0 1 1 5 7.4 M4 5v7h7')
$('#theme').innerHTML = icon('M20.9 12.7a9 9 0 0 1-9.6-9.6A9 9 0 1 0 20.9 12.7Z')
$('#clear').innerHTML = icon('M6 6l12 12M6 18 18 6')
const start = new URLSearchParams(location.hash.slice(1))
let boardName, data, nodes, roads, byName, mode, pinned, all, angle, ink, words, subject, things, selected, groups, active, trace
let W,H,portrait,small,camera,palette,bodies,labels,over,delayed
let zoom=1,panX=0,panY=0
let ornaments=[],exact=false,fixed=false,turnSerial=0,curves=new Map()
const clearCamera=()=>{zoom=1;panX=panY=0}
const home = () => data.pieces.reduce((best,p)=>touch(p.name).length>touch(best.name).length?p:best).name
const touch = name => groups.filter(a=>a.from===name||a.to===name)
const other = (group, name) => group.from===name?group.to:group.from
const pair = a => a.from+'>'+a.to+':'+a.basis
function restore(p) {
  boardName = p.get('b')==='repository'?'repository':'estate'
  data=atlas.boards[boardName]
  nodes=data.pieces
  roads=data.roads
  byName=new Map(nodes.map(n=>[n.name,n]))
  const pairs = new Map()
  for (const a of roads) {
    const key=pair(a)
    if(!pairs.has(key))pairs.set(key,{key,from:a.from,to:a.to,basis:a.basis,rows:[]})
    pairs.get(key).rows.push(a)
  }
  groups=[...pairs.values()]
  mode=['table','plan','near'].includes(p.get('m'))?p.get('m'):'table'
  angle=[1,2,3].includes(Number(p.get('turn')))?Number(p.get('turn')):0
  all=p.has('all')?p.get('all')==='1':mode==='plan'
  words=p.get('read')!=='0'
  fixed=p.get('scale')==='fixed'
  exact=fixed||p.get('scale')==='exact'
  ink=p.get('theme')==='dark'?1:0
  pinned=(p.get('pins')||'').split(',').filter(x=>byName.has(x))
  if(mode==='near'&&!pinned.length)pinned.push(home())
  subject=pinned.at(-1)
  selected=roads.find(r=>r.href===p.get('wire'))
  if(selected&&mode==='near'&&subject!==selected.from&&subject!==selected.to)selected=null
  clearCamera()
  over=null;clearTimeout(delayed)
  $('#board').value=boardName
}
function record(push=true) {
  const p = new URLSearchParams({b:boardName,m:mode,pins:pinned.join(',')})
  if(all!==(mode==='plan'))p.set('all', Number(all))
  if(!words)p.set('read',0)
  if(exact)p.set('scale',fixed?'fixed':'exact')
  if(angle)p.set('turn',angle)
  if(ink)p.set('theme','dark')
  if(selected)p.set('wire',selected.href)
  history[push?'pushState':'replaceState'](null,'','#'+p)
}
const headline = a => a.basis==='declared' ? a.from+' → '+a.to+' · declared' : a.from+' uses '+a.to
const count = a => a.rows.reduce((total,r)=>total+r.count,0)
const fact = group => {
  if(group.basis==='declared')return (group.rows[0].over||'Link')+' · declared'
  const n=count(group)
  if(group.basis==='configuration')return 'configuration'
  if(group.basis==='contract')return n+(n===1?' contract':' contracts')
  return n+' in code'
}
const link = (href,name)=>boardName==='repository'?'':'<a href="http://127.0.0.1:8999/'+esc(href)+'" title="Requires a running Explorer at localhost:8999"><span>'+name+'<small>Needs local site</small></span>'+arrow+'</a>'
function middle(p){return p?.name===subject}
function isRelated(name) {return active.some(a=>a.from===name||a.to===name)}
function stateOf(name) {
  if( !subject&&!selected&&!over || middle(byName.get(name)) || isRelated(name) || name===over)return ''
  return trace.some(r=>r.from===name||r.to===name)?'prior':'muted'
}
function pick(name) {
  if(!byName.has(name))return
  if (subject===name&&mode!=='near'&&!selected) pinned.pop()
  else {pinned=pinned.filter(n=>n!==name);pinned.push(name)}
  subject=pinned.at(-1)
  selected=null
  over=null
  draw('pin');record()
}
function choose(group,index=0) {
  selected=group.rows[index]
  if(subject!==selected.from&&subject!==selected.to){subject=selected.from;pinned=[...pinned.filter(n=>n!==subject),subject]}
  over=null
  draw('wire');record()
}
function showMode(next) {
  if(mode===next)return
  const tiltTurn=mode!=='near'&&next!=='near'
  const prev=tiltTurn?{bodies,labels,curves,camera,zoom,panX,panY,land:scene.querySelector('.land').innerHTML}:null
  mode=next
  if(mode==='near'&&!subject){subject=home();pinned=[subject]}
  if(mode==='near'&&selected&&subject!==selected.from&&subject!==selected.to) {subject=selected.from;pinned.push(subject)}
  if(!subject)all=mode==='plan'
  clearCamera()
  draw(tiltTurn?'frame':'mode')
  if(tiltTurn&&!reduced.matches)animateTilt(prev)
  record()
}
function paint() {
  palette=atlas.colors[ink]
  for(const [name,v] of Object.entries(palette))if(typeof v==='string')document.body.style.setProperty('--'+name,v)
}
const mix=(x,y,t)=>x+t*(y-x)
const lerp=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t))
function tilt(t=0){
  const src=atlas.cameras[(portrait?4:0)+((portrait?1:0)+angle)%4]
  const j=clamp(t,0,1)*(src.movement.length-1)
  const i=Math.min(Math.floor(j),src.movement.length-2)
  const [u,v,w]=src.movement[i].map((a,k)=>lerp(a,src.movement[i+1][k],j-i))
  const solids={}
  for(const [name,form] of Object.entries(src.solids)) {
    if(Array.isArray(form)) solids[name]=form.map(f=>({
      light:f.light,points:f.points.map(([x,y,z])=>u.map((k,i)=>(k*x+v[i]*y+w[i]*z)/UNIT))
    }))
    else solids[name]={r:form.r,rise:-form.h*w[1]/UNIT,rim:form.r*Math.hypot(u[1],v[1])/UNIT}
  }
  return {u,v,solids}
}
function definitions(){
  let source='<defs>'
  source+='<linearGradient id="rim"><stop stop-color="var(--faceDark)"/><stop offset=".3" stop-color="var(--faceLight)"/><stop offset=".92" stop-color="var(--faceDark)"/></linearGradient>'
  source+='<radialGradient id="cast"><stop stop-color="var(--shade)" stop-opacity=".24"/><stop offset="1" stop-color="var(--shade)" stop-opacity="0"/></radialGradient>'
  source+='<pattern id="dots" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".75" fill="var(--line)"/></pattern>'
  for(const [kind,form] of Object.entries(camera.solids)){
    let faces=''
    if(Array.isArray(form)){
      for (const {light,points} of form) {
        faces+=shape(points,'fill="color-mix(in srgb,var(--faceLight) '+Math.round(light*100)+'%,var(--faceDark))"')
      }
    } else {
      const {r,rise,rim}=form
      faces=path('M-'+r+' 0 a'+r+','+rim+' 0 0 0 '+2*r+' 0 v-'+rise+' h-'+2*r+' Z','fill="url(#rim)"')
      faces+='<ellipse cx="0" cy="-'+rise+'" rx="'+r+'" ry="'+rim+'" fill="var(--faceLight)"/>'
    }
    source+='<g id="form-'+kind+'" stroke="var(--faceEdge)" stroke-linejoin="round" stroke-width="1.45">'+faces+'</g>'
  }
  return source+'</defs>'
}
function extent(p) {
  const a=camera.solids[p.shape]
  if(!Array.isArray(a))return {rx:a.r,ry:a.rim+a.rise/2,rise:a.rise/2}
  const corners=a.flatMap(face=>face.points)
  const ys=corners.map(q=>q[1])
  return {rx:Math.max(...corners.map(q=>q[0])),ry:(Math.max(...ys)-Math.min(...ys))/2,rise:-(Math.max(...ys)+Math.min(...ys))/2}
}
function prism(p,q) {
  const s=q.size, x=q.x, y=q.y, scale=s/96
  const rise=extent(p).rise
  const shadow='<ellipse cy="9" rx="81" ry="38" fill="url(#cast)"/>'
  const body='<use href="#form-'+p.shape+'" '+(p.imagined?'opacity=".77" stroke-dasharray="6 4"':'')+'/>'
  const mark=active.some(a=>a.from===p.name||a.to===p.name)&&middle(p)
  const foot=mark?'<ellipse cy="7" rx="68" ry="35" fill="var(--focused)" stroke="var(--offers)" stroke-width="2.5"/>':''
  return '<g transform="'+at(x,y)+' scale('+scale+') translate(0 '+rise+')">'+shadow+foot+body+'</g>'
}
function frame(list,padding) {
  const xs=list.map(q=>q.x),ys=list.map(q=>q.y)
  const x=Math.min(...xs)-padding,y=Math.min(...ys)-padding
  return {x,y,width:Math.max(...xs)+padding-x,height:Math.max(...ys)+padding-y}
}
function tableLayout(change) {
  const positions = nodes.map(n=>({p:n,x:n.pos[0]*camera.u[0]+n.pos[1]*camera.v[0],y:n.pos[0]*camera.u[1]+n.pos[1]*camera.v[1]}))
  const box=frame(positions,0)
  const margin=small?49:120, vertical=small?62:106
  const scale=Math.min((W-2*margin)/box.width,(H-2*vertical)/box.height,1.42)
  const midX=box.x+box.width/2,midY=box.y+box.height/2
  const relevant=positions.filter(a=>a.p.name===subject||isRelated(a.p.name))
  if((change==='pin'||change==='wire')&&relevant.length&&zoom>1) {
    const cluster=frame(relevant,0)
    zoom=Math.max(1,Math.min(zoom,(W-margin*2)/(scale*cluster.width),(H-vertical*2)/(scale*cluster.height)))
    panX=clamp(panX,margin-W/2-(cluster.x-midX)*scale*zoom,W/2-margin-(cluster.x+cluster.width-midX)*scale*zoom)
    panY=clamp(panY,vertical-H/2-(cluster.y-midY)*scale*zoom,H/2-vertical-(cluster.y+cluster.height-midY)*scale*zoom)
  }
  const k=scale*zoom
  const map=(x,y)=>({x:W/2+(x-midX)*k+panX,y:H/2+(y-midY)*k+panY})
  for(const {p,x,y} of positions){
    const q=map(x,y)
    q.size=clamp(UNIT*k*(portrait?1.16:1.32),small?22:34,small?58:98)
    const ext=extent(p)
    q.rx=ext.rx*q.size/96
    q.ry=ext.ry*q.size/96
    bodies.set(p.name,q)
  }
  function slab(list,pad) {
    const raw=frame(list.map(p=>({x:p.pos[0],y:p.pos[1]})),pad)
    return [[0,0],[1,0],[1,1],[0,1]].map(([u,v])=>{
      const x=raw.x+raw.width*u,y=raw.y+raw.height*v
      const p=map(x*camera.u[0]+y*camera.v[0],x*camera.u[1]+y*camera.v[1])
      return [p.x,p.y]
    })
  }
  const plane=slab(nodes,1.86)
  let paper=shape(plane.map(([x,y])=>[x,y+6]),'fill="var(--line)"')+shape(plane,'fill="var(--panel)" stroke="var(--line)"')
  paper+=shape(plane,'fill="url(#dots)" opacity=".42"')
  for(const region of data.regions){
    const floor=slab(nodes.filter(p=>region.pieces.includes(p.name)),1.24)
    paper+=shape(floor,'fill="'+palette.tints[region.tint]+'" stroke="var(--line)" stroke-width=".8"')
    const mark=floor.reduce((a,b)=>a[1]<b[1]?a:b)
    if(!small) {
      const x=clamp(mark[0]-20,10,W-110), y=mark[1]-8
      ornaments.push({left:x,top:y-14,right:x+89,bottom:y+5})
      paper+=text(region.name,x,y,'region paper')
    }
  }
  return paper
}
const UNIT=60
function planLayout(){
  const whole=tilt(1)
  const projected=nodes.map(p=>({p,x:p.pos[0]*whole.u[0]+p.pos[1]*whole.v[0],y:p.pos[0]*whole.u[1]+p.pos[1]*whole.v[1]}))
  const f=frame(projected,0)
  const dense=boardName==='repository'
  const unitWidth=portrait?(dense?94:116):Math.min(143,(W-50)/7.8)
  const turned=angle%2===1
  const unitHeight=portrait||turned?48:64
  const scale=Math.min((W-unitWidth-80)/f.width,(H-unitHeight-100)/f.height)
  const gap=f.width*scale*4/25
  const tight=exact&&!fixed&&dense&&!portrait&&!turned
  const cx=W/2,cy=H*(dense&&!portrait&&!turned?.41:.49)
  for(const {p,x:px,y:py} of projected) {
    const u=(px-f.x)/f.width-.5,v=(py-f.y)/f.height-.5
    const x=exact?cx+u*f.width*scale:cx+u*(portrait?(dense?W*.61:W*.43):(W-unitWidth-80))
    const y=exact?H/2+v*f.height*scale:cy+v*(portrait||turned?H-116:H*(dense?.55:.43))
    const minimum=Math.max(...p.name.split('-').map(n=>widthOf(n,small?12:14)))+8
    const width=tight?Math.max(Math.min(unitWidth,gap-18),minimum):unitWidth
    bodies.set(p.name,{x,y,rx:width/2,ry:unitHeight/2,size:unitHeight*.65,tight})
  }
  let bg=rect(0,0,W,H,'fill="url(#dots)" opacity=".46"')
  for(const region of data.regions) {
    const points=region.pieces.map(n=>bodies.get(n))
    const f=frame(points,portrait?10:24)
    const x=f.x-unitWidth/2,y=f.y-unitHeight/2
    bg+=rect(x,y,f.width+unitWidth,f.height+unitHeight,'rx="14" fill="'+palette.tints[region.tint]+'" stroke="var(--line)" opacity=".70"')
    bg+=text(region.name,x+8,y-7,'region paper')
  }
  return bg
}
function neighbourLayout(){
  const center=byName.get(subject)
  const refs=touch(subject)
  const declaredOnly=refs.every(r=>r.basis==='declared')
  const roles={supply:[], use:[], declared:[]}
  for(const r of refs) {
    const name=other(r,subject)
    const where=r.basis==='declared'&&!declaredOnly?'declared':r.from===subject?'supply':'use'
    if(!Object.values(roles).some(list=>list.includes(name)))roles[where].push(name)
  }
  for(const list of Object.values(roles))list.sort((a,b)=>byName.get(a).pos[0]-byName.get(b).pos[0])
  const mh=portrait?56:72
  const occupied=roles.declared.length
  const footer=occupied?(portrait?125:132):0
  const top=mh+42, room=H-top-footer
  const cx=W/2,cy=top+room*.46
  let bg=rect(0,0,W,mh,'fill="var(--page)"')
  const xs=nodes.map(n=>n.pos[0]),ys=nodes.map(n=>n.pos[1]),dx=Math.max(...xs)-Math.min(...xs),dy=Math.max(...ys)-Math.min(...ys)
  const scaleX=Math.min((W-48)/dx,28)
  const loc=n=>[W/2+(n.pos[0]-Math.min(...xs)-dx/2)*scaleX,13+(mh-26)*(n.pos[1]-Math.min(...ys))/dy]
  for(const a of active)bg+=path('M'+vec([loc(byName.get(a.from)),loc(byName.get(a.to))]),'stroke="var(--muted)" fill="none" stroke-opacity=".7"')
  for(const n of nodes) {
    const [x,y]=loc(n),z=middle(n)?14:10
    bg+='<g data-pick="'+n.name+'" class="hot"><title>'+n.name+'</title>'+rect(x-9,y-9,18,18,'fill="transparent"')+rect(x-z/2,y-z/2,z,z,'rx="2" fill="'+(middle(n)?'var(--offers)':n.imagined?'var(--board)':'var(--muted)')+'" stroke="var(--muted)" '+(isRelated(n)||middle(n)?'':'opacity=".4"') )+'</g>'
  }
  if(!small) bg+=text('BOARD',25,mh/2+4,'region')
  const rootSz=portrait?64:clamp(room/4,60,105)
  bodies.set(center.name,{x:cx,y:cy,rx:rootSz*.6,ry:rootSz*.65,size:rootSz,side:0})
  const zone=portrait?.17:.206
  for(const [i,names] of [roles.supply,roles.use].entries()) {
    if(!names.length)continue
    const x=W*(i?1-zone:zone)
    const title=declaredOnly?(i?'Declared from':'Declared to'):portrait?(i?'Used by':'Uses'):i?'Users of '+subject:subject+' uses'
    bg+=text(title,x,mh+28,'neighbour-title')
    const span=Math.min(room,162*names.length)
    const k=clamp(span/names.length-63,30,portrait?45:81)
    names.forEach((name,j)=>{
      const y=cy+((j+.5)/names.length-.5)*span
      const ext=extent(byName.get(name))
      bodies.set(name,{x,y,rx:k*ext.rx/96,ry:k*ext.ry/96,size:k,side:i?1:-1})
    })
  }
  if(occupied) {
    const mid=H-footer+10
    bg+=path('M18 '+mid+' H'+(W-18),'stroke="var(--line)"')
    bg+=text('Declared on the board',12,mid+19,'region')
    const inc=Math.min(W/occupied,218)
    roles.declared.forEach((name,j)=>{
      const x=cx+(j-(occupied-1)/2)*inc
      bodies.set(name,{x,y:mid+50,rx:24,ry:20,size:38,side:2})
    })
  }
  return bg
}
function caption(p) {
  const source=p.imagined?'imagined':p.kind
  if(!subject||p.name===subject||!isRelated(p.name))return source
  const relations=active.filter(a=>a.to===p.name||a.from===p.name)
  if(relations.length>1)return 'both ways'
  const a=relations[0]
  if(!a)return source
  if(a.basis==='declared')return a.from===subject?'declared to':'declared from'
  if(mode==='near')return fact(a)
  if(!words)return fact(a)
  if(small||bodies.get(p.name)?.tight)return a.from===p.name?'uses':'used by'
  return a.from===p.name?'uses '+subject:'used by '+subject
}
function collision(a,b,pad=2) {
  return Math.max(0, Math.min(a.right,b.right)-Math.max(a.left,b.left)+pad)*
    Math.max(0, Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)+pad)
}
const boxOf=(x,y,rx,ry)=>({left:x-rx,right:x+rx,top:y-ry,bottom:y+ry})
function placeLabels() {
  const filled=[...ornaments]
  const boxes=[]
  for(const [name,q] of bodies) {
    boxes.push(boxOf(q.x,q.y,q.rx,q.ry))
    filled.push(boxes.at(-1))
  }
  const order = [...nodes].sort((a,b)=>(middle(b)*2+isRelated(b.name))-(middle(a)*2+isRelated(a.name)))
  for(const p of order) {
    const q=bodies.get(p.name)
    if(!q) continue
    const sub=caption(p)
    const title=p.name
    const w=widthOf(title,small?12:14)
    const metaW=widthOf(sub,small?11:12,450)
    if(mode==='plan') {
      labels.set(p.name,{x:q.x,y:q.y,w:Math.max(w,metaW),h:32,sub,title})
      continue
    }
    const attach=mode==='near' || q.y<(H/3)
    let best
    const detailed=mode==='near'||!small||middle(p)||isRelated(p.name)
    for(const hasSub of (detailed&&sub?[true,false]:[false])) {
      const width=Math.max(w,hasSub?metaW+6:0)+8
      const h=hasSub?34:18
      const sx=q.rx+width/2+6, sy=q.ry+h/2+5
      const trial=mode==='near'?[[0,sy+5]]: [
        ...(portrait?[[sx,0],[-sx,0]]:[]),
        [0,sy*(attach?1:-1)],[0,sy*(attach?-1:1)],[sx,0],[-sx,0],
        [sx*.68,sy],[-sx*.68,sy],[sx*.68,-sy],[-sx*.68,-sy],[sx,sy*.64],[-sx,-sy*.64],
        [0,sy+20],[0,-sy-20],[sx,-sy],[-sx,sy]
      ]
      for(const [i,[dx,dy]] of trial.entries()) {
        const x=clamp(q.x+dx,5+width/2,W-5-width/2)
        const y=clamp(q.y+dy,4+h/2,H-4-h/2)
        const rect=boxOf(x,y,width/2,h/2)
        const overlap=filled.reduce((sum,b)=>sum+collision(rect,b,2),0)
        const cost=overlap*10+i+(hasSub?0:14)
        if(!best||cost<best.cost)best={x,y,w:width,h,sub:hasSub?sub:null,title,cost,rect}
      }
    }
    filled.push(best.rect)
    labels.set(p.name,best)
  }
}
function subTag(p,l,y) {
  if(!l.sub)return ''
  const referenced=active.filter(g=>subject!==p.name&&(g.from===p.name||g.to===p.name))
  if(!subject||referenced.length!==1)return text(l.sub,l.x,y,'meta')
  const a=referenced[0],index=groups.indexOf(a)
  const ww=widthOf(l.sub,11,540)+14
  return '<g class="ref" data-route="'+index+'" role="button" aria-label="'+esc(headline(a))+'">'+
    rect(l.x-ww/2,y-13,ww,18,'rx="9" fill="var(--board)" stroke="var(--line)"')+
    text(l.sub,l.x,y,'meta')+'</g>'
}
function nameTag(p,l) {
  const bg=middle(p)?rect(l.x-l.w/2-3,l.y-l.h/2-1,l.w+6,l.h+2,'rx="5" fill="var(--focused)" stroke="var(--offers)"'):''
  const lead=middle(p)?'':'paper'
  return bg+text(l.title,l.x,l.y+(l.sub?-2:5),lead+' name')+subTag(p,l,l.y+14)
}
function planPiece(p,q,l) {
  const x=q.x-q.rx,y=q.y-q.ry,w=q.rx*2,h=q.ry*2
  const tile=p.shape==='tile',tank=p.shape==='drum'||p.shape==='cloud'
  const corners=tile?4:tank?h*.43:10
  const drop=rect(x,y+3,w,h,'rx="'+corners+'" fill="var(--line)"')
  const front=rect(x,y,w,h,'rx="'+corners+'" fill="var(--'+(middle(p)?'focused':'panel')+')" stroke="var(--'+(middle(p)?'offers':'faceEdge')+')" stroke-width="'+(middle(p)?2:1.2)+'" '+(p.imagined?'stroke-dasharray="5 4"':''))
  const base=tile?path('M'+(x+5)+','+(y+h-5)+'h'+(w-10),'stroke="var(--line)"'):''
  const label=widthOf(l.title,small?12:14)>w-8
  const title=label?l.title.split(/(?<=-)/):[l.title]
  const read=label?Math.max(0,title.length-1):0
  return drop+front+base+title.map((part,i)=>text(part,q.x,q.y-2-9*read+i*14,'name')).join('')+subTag(p,l,q.y+14+4*read)
}
function piece(p) {
  const q=bodies.get(p.name),l=labels.get(p.name)
  const ring=rect(q.x-q.rx-3,q.y-q.ry-3,2*q.rx+6,2*q.ry+6,'class="focus" rx="9"')
  const hit=rect(q.x-q.rx,q.y-q.ry,q.rx*2,q.ry*2,'fill="transparent"')
  const title=mode==='plan'?'':rect(l.x-l.w/2,l.y-l.h/2,l.w,l.h,'fill="transparent"')
  const body=mode==='plan'?planPiece(p,q,l):prism(p,q)+nameTag(p,l)
  return '<g class="hot piece '+stateOf(p.name)+'" data-pick="'+p.name+'" tabindex="0" role="button" aria-label="'+p.name+'" aria-pressed="'+pinned.includes(p.name)+'">'+
    hit+title+body+ring+'</g>'
}
const len=(x,y)=>Math.hypot(x,y)||1
const point=(p,t)=>{
  const u=1-t
  return [0,1].map(i=>u**3*p[0][i]+3*u*u*t*p[1][i]+3*u*t*t*p[2][i]+t**3*p[3][i])
}
function curve(a){
  const s=bodies.get(a.from),e=bodies.get(a.to)
  const dx=e.x-s.x,dy=e.y-s.y
  const L=len(dx,dy), ux=dx/L,uy=dy/L
  const both=groups.some(b=>b.from===a.to&&b.to===a.from)
  const gr=mode==='plan', orbit=mode==='table'
  const vertical=Math.abs(dy)>Math.abs(dx)
  const side=vertical?-Math.sign(dy):Math.sign(dx)
  let offset=0
  let hasMiddle=0
  for(const [key,p] of bodies){
    if(key===a.from||key===a.to)continue
    const along=((p.x-s.x)*ux+(p.y-s.y)*uy)/L
    if(along>.03&&along<.97&&Math.abs((p.x-s.x)*uy-(p.y-s.y)*ux)<p.rx*.9)hasMiddle++
  }
  const trim=(q,x,y)=>gr?Math.min(q.rx/Math.abs(x||.001),q.ry/Math.abs(y||.001)):Math.min(q.rx/Math.abs(x||.001),q.ry/Math.abs(y||.001))*.92+1
  if(gr&&(hasMiddle||both)&&(Math.abs(dx)<2||Math.abs(dy)<2)) {
    const dir=both?Math.sign(vertical?dy:dx):1
    const along=vertical?[0,dy*.23]:[dx*.23,0]
    const gap=vertical?Math.min(s.x-s.rx-12,W-s.x-s.rx-12):Math.min(H-s.y-s.ry-10,s.y-s.ry-10)
    const bend=dir*clamp((small?26:64)+hasMiddle*(small?18:42),10,Math.max(16,gap)*1.25)
    const aim=vertical?[dir*(s.rx+1),0]:[0,dir*(s.ry+1)]
    const start=[s.x+aim[0],s.y+aim[1]], end=[e.x+aim[0],e.y+aim[1]]
    return [start,[start[0]+along[0]+(vertical?bend:0),start[1]+along[1]+(vertical?0:bend)],
      [end[0]-along[0]+(vertical?bend:0),end[1]-along[1]+(vertical?0:bend)],end]
  }
  if(orbit&&(hasMiddle||both))offset=(both?1:side)*(32+hasMiddle*(small?17:31))
  if(mode==='near'&&both)offset=24
  const t1=trim(s,ux,uy), t2=trim(e,ux,uy)
  const start=[s.x+ux*t1,s.y+uy*t1],end=[e.x-ux*t2,e.y-uy*t2]
  const c=(u,v,t)=>u+(v-u)*t
  const control=t=>[c(start[0],end[0],t)-uy*offset,c(start[1],end[1],t)+ux*offset]
  return [start,control(.28),control(.72),end]
}
function wire(a,index,pts=curve(a)) {
  curves.set(a.key,pts)
  const from=pts[0],to=pts[3]
  const d='M'+vec([from])+' C'+vec(pts.slice(1))
  const ghost=a.basis==='declared'
  const known=active.includes(a)
  const main=selected&&pair(selected)===a.key
  const tone=(subject||over||selected)&&!known?(trace.includes(a)?'prior':'muted'):''
  const id='link'+index
  const chord=Math.hypot(to[0]-from[0],to[1]-from[1])
  const station=mode==='plan'||chord<45?1:.84
  const headAt=point(pts,station)
  const before=point(pts,station-.03)
  const slope=Math.atan2(headAt[1]-before[1],headAt[0]-before[0])*180/Math.PI
  const len=Math.hypot(to[0]-from[0],to[1]-from[1])
  const weight=main?3.5:2.5
  const dash=ghost?' stroke-dasharray="5 5"':''
  const color=ghost?'var(--muted)':'url(#'+id+')'
  const gradient='<linearGradient id="'+id+'" gradientUnits="userSpaceOnUse" x1="'+from[0]+'" x2="'+to[0]+'" y1="'+from[1]+'" y2="'+to[1]+'"><stop offset=".1" stop-color="var(--uses)"/><stop offset=".9" stop-color="var(--offers)"/></linearGradient>'
  const edge='<g transform="'+at(...headAt)+' rotate('+slope+')" fill="var(--'+(ghost?'muted':'offers')+')">'+
    path('M0 0-10-5-8 0-10 5Z','stroke="var(--board)" stroke-width=".3"')+'</g>'
  const start='<circle cx="'+from[0]+'" cy="'+from[1]+'" r="3.5" fill="var(--'+(ghost?'board':'uses')+')" stroke="var(--'+(ghost?'muted':'board')+')"/>'
  const head=len<22?'':start
  const mot=ghost||!known||len<42?'':path(d,'class="moving" fill="none" stroke-width="2" stroke="var(--panel)" stroke-linecap="round"')
  const dot=point(pts,.5)
  const both=groups.some(other=>other.from===a.to&&other.to===a.from)
  const badge=both&&known?count(a):a.rows.length>1&&len>27?a.rows.length:null
  const label=badge?
    '<circle cx="'+dot[0]+'" cy="'+dot[1]+'" r="'+(both?12:9)+'" fill="var(--panel)" stroke="var(--muted)"/>'+text(badge,dot[0],dot[1]+4):''
  const halo=path(d,'fill="none" stroke-width="'+(weight+4)+'" stroke="var(--board)" opacity=".95"')
  const base=path(d,'class="route" fill="none" stroke-width="'+weight+'" stroke="'+color+'" stroke-linecap="round"'+dash)
  return '<g class="hot wire '+tone+'" data-key="'+esc(a.key)+'" data-route="'+index+'" role="button" tabindex="0" aria-label="'+esc(headline(a))+'">'+
    gradient+halo+base+mot+edge+head+label+path(d,'class="touch"')+'</g>'
}
function footer() {
  const open=byName.get(subject)
  let main,sub,tools='',parts=''
  if(selected) {
    const r=selected
    const peers=groups.find(g=>g.key===pair(selected))
    const name=n=>'<button class="subject" data-pick="'+n+'">'+n+'</button>'
    const cross=data.crossings.find(c=>c.from===byName.get(r.from).region&&c.to===byName.get(r.to).region)
    main=name(r.from)+(r.basis==='declared'?' → ':' uses ')+name(r.to)
    sub=[r.door||r.over,r.basis==='declared'?'declared on the board':r.basis==='source'?r.count+' references in code':r.basis,cross&&cross.over+' on the board'].filter(Boolean).join(' · ')
    tools=link(r.href,'Explorer')
    if(peers.rows.length>1)parts='<span class="parts">'+peers.rows.map((x,i)=>'<button data-part="'+i+'" aria-pressed="'+(x===r)+'">'+esc(x.door.split(' ')[0])+'</button>').join('')+'</span>'
  } else if(open) {
    main='<strong>'+subject+'</strong>'
    sub=[open.kind,open.region,open.imagined?'imagined · no folder':open.files+' files',open.folder].filter(Boolean).join(' · ')
    tools=link(open.href,'Explorer')
  } else {
    main='<strong>'+esc(data.title)+'</strong>'
    sub=nodes.length+' pieces · '+roads.length+' connections'
  }
  const ss='<div class="details"><div class="summary">'+main+'</div><span class="sub">'+esc(sub).replaceAll('/','/<wbr>')+'</span></div>'+parts+tools
  if(status.innerHTML!==ss)status.innerHTML=ss
  $('#announcement').textContent=status.textContent
}
function legend() {
  const sample=ghost=>'<svg width="36" height="13" viewBox="0 0 36 13" aria-hidden="true"><path d="M1 6.5H28" fill="none" stroke="var(--'+(ghost?'muted':'uses')+')" stroke-width="2.5" '+(ghost?'stroke-dasharray="5 4"':'')+'/><path d="m35 6.5-9-5v10Z" fill="var(--'+(ghost?'muted':'offers')+')"/></svg>'
  $('#legend').innerHTML='<span>'+sample(false)+'Uses</span><span>'+sample(true)+'Declared</span>'+(mode==='near'?'':'<button id="verbs" aria-pressed="'+words+'">Words</button>')
  if(mode==='plan')$('#legend').insertAdjacentHTML('beforeend','<button id="scale" aria-pressed="'+exact+'">True scale</button>')
  const n=things.reduce((s,a)=>s+a.rows.length,0)
  $('#where').textContent=n+' of '+roads.length+' connections'
}
function display(change) {
  const origin=bodies
  bodies=new Map()
  labels=new Map()
  const background=mode==='table'?tableLayout(change):mode==='plan'?planLayout():neighbourLayout()
  placeLabels()
  const priority=a=>Number(active.includes(a))*2+Number(groups.some(b=>b.from===a.to&&b.to===a.from))
  const stack=[...things].sort((a,b)=>priority(a)-priority(b))
  const edges=stack.map(g=>wire(g,groups.indexOf(g))).join('')
  const pieces=nodes.filter(p=>bodies.has(p.name)).sort((a,b)=>bodies.get(a.name).y-bodies.get(b.name).y).map(piece).join('')
  const priorFocus=document.activeElement?.dataset
  scene.innerHTML=definitions()+'<g class="land">'+background+'</g>'+edges+pieces
  if(priorFocus?.pick||priorFocus?.route) {
    const selector=priorFocus.pick?'[data-pick="'+CSS.escape(priorFocus.pick)+'"]':'[data-route="'+priorFocus.route+'"]'
    scene.querySelector(selector+'[tabindex]')?.focus({preventScroll:true})
  }
  if(!reduced.matches&&['mode','pin','turn','wire'].includes(change)){
    let shifted=false
    for(const g of scene.querySelectorAll('.piece')) {
      const key=g.dataset.pick,q=bodies.get(key),last=origin?.get(key)
      if(last&&(last.x!==q.x||last.y!==q.y)) {shifted=true;g.animate([{transform:'translate('+(last.x-q.x)+'px,'+(last.y-q.y)+'px)'},{transform:'translate(0,0)'}],{duration:370,easing:'cubic-bezier(.35,0,.15,1)'})}
      else if(!last)g.animate([{opacity:0},{opacity:1}],{duration:290})
    }
    if(shifted) for(const g of scene.querySelectorAll('.wire')) {
      // Lines wait for the sides to settle rather than briefly pointing at a different piece.
      g.animate([{opacity:0},{opacity:0,offset:.76},{opacity:getComputedStyle(g).opacity}],{duration:460})
    }
  }
}
function draw(change='load'){
  ++turnSerial
  document.body.classList.remove('tilting')
  curves=new Map()
  const current=over||subject
  active=selected?groups.filter(g=>g.key===pair(selected)):touch(current)
  trace=groups.filter(a=>pinned.includes(a.from)||pinned.includes(a.to))
  things=mode==='near'?touch(subject):groups.filter(g=>all||active.includes(g)||trace.includes(g))
  paint()
  for(const n of document.querySelectorAll('[data-mode]'))n.setAttribute('aria-pressed',String(n.dataset.mode===mode))
  $('#turn').disabled=mode!=='table'
  $('#turn').title=innerWidth<640?'Turn halfway':'Turn a quarter'
  $('#turn').setAttribute('aria-label',$('#turn').title)
  $('#all').disabled=mode==='near'
  $('#all').setAttribute('aria-pressed',String(all))
  $('#clear').disabled=!pinned.length&&!selected
  footer()
  W=scene.clientWidth
  H=scene.clientHeight-42
  portrait=W<640
  if(portrait&&angle%2)angle--
  small=W<860
  camera=tilt()
  ornaments=[]
  legend()
  display(change)
}
function animateTilt(from) {
  const id=turnSerial, started=performance.now()
  const to={bodies,labels,curves,camera,zoom,panX,panY,land:scene.querySelector('.land').innerHTML}
  const top=mode==='plan'?to:from
  const table=mode==='plan'?from:to
  const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
  const layer=(content,a)=>a>0?'<g opacity="'+a+'">'+content+'</g>':''
  document.body.classList.add('tilting')
  const show=now=>{
    if(id!==turnSerial)return
    const time=smooth((now-started)/560)
    if(time>=1){draw();return}
    const t=mode==='plan'?time:1-time
    const stretch=smooth((t-.38)/.62)
    const explain=smooth((t-.70)/.28)
    camera=tilt(t)
    ornaments=[];bodies=new Map();curves=new Map()
    zoom=mix(table.zoom,1,t);panX=table.panX*(1-t);panY=table.panY*(1-t)
    const floor=tableLayout('turning')
    let solids=''
    const delta={}
    for(const p of nodes){
      const name=p.name, q=bodies.get(name),same=table.bodies.get(name),flat=top.bodies.get(name)
      const x=mix(q.x,flat.x,stretch),y=mix(q.y,flat.y,stretch)
      delta[name]=[x-mix(same.x,flat.x,explain),y-mix(same.y,flat.y,explain)]
      q.x=x;q.y=y
      const a=table.labels.get(name), b=top.labels.get(name)
      const label={...a,x:x+(a.x-same.x)*(1-explain),y:y+(a.y-same.y)*(1-explain)}
      const plate=planPiece(p,{...flat,x,y},{...b,x,y})
      const prior=prism(p,q)+nameTag(p,label)
      solids+='<g data-pick="'+p.name+'" class="piece hot '+stateOf(name)+'">'+layer(prior,1-explain)+layer(plate,explain)+'</g>'
    }
    let links=''
    for(const a of things){
      const first=table.curves.get(a.key), last=top.curves.get(a.key)
      if(!first||!last)continue
      const pts=first.map((pt,i)=>{
        const offset=lerp(delta[a.from],delta[a.to],i/3)
        return lerp(pt,last[i],explain).map((n,j)=>n+offset[j])
      })
      links+=wire(a,groups.indexOf(a),pts)
    }
    scene.innerHTML=definitions()+'<g class="land">'+layer(floor,1-explain)+layer(top.land,explain)+'</g>'+links+solids
    ;({bodies,labels,curves,camera,zoom,panX,panY}=to)
    requestAnimationFrame(show)
  }
  show(started)
}
function clear() {
  over=null
  if(selected){selected=null}
  else {
    pinned=[];subject=null
    if(mode==='near')mode='table'
    clearCamera()
  }
  draw('pin');record()
}
function target(e) {
  const el=e.target.closest('[data-mode],[data-pick],[data-route],[data-part],button')
  if(!el)return
  clearTimeout(delayed)
  over=null
  const t=el.dataset
  if(t.mode)return showMode(t.mode)
  if(t.pick)return pick(t.pick)
  if(t.route)return choose(groups[Number(t.route)])
  if(t.part)return choose(groups.find(g=>g.key===pair(selected)),Number(t.part))
  if(el.id==='scale'){exact=!exact;fixed=false}
  else if(el.id==='verbs')words=!words
  else if(el.id==='theme')ink=1-ink
  else if(el.id==='all')all=!all
  else if(el.id==='clear')return clear()
  else if(el.id==='turn'){angle=(angle+(portrait?2:1))%4;clearCamera()}
  else return
  draw(el.id);record()
}
document.addEventListener('click',target)
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')clear()
  if(e.target.closest('svg [tabindex]')&&(e.key==='Enter'||e.key===' ')){e.preventDefault();target(e)}
})
$('#board').addEventListener('change',e=>{
  restore(new URLSearchParams({b:e.target.value,m:mode,theme:ink?'dark':'light'}))
  draw();record()
})
let origin=null
scene.addEventListener('pointerdown',e=>{
  if(mode!=='table'||e.button||e.target.closest('.piece,.wire'))return
  origin={x:e.clientX-panX,y:e.clientY-panY,id:e.pointerId}
  scene.setPointerCapture(e.pointerId)
})
scene.addEventListener('pointermove',e=>{
  if(origin&&origin.id===e.pointerId){
    panX=e.clientX-origin.x;panY=e.clientY-origin.y
    draw('camera')
    return
  }
  if(subject||mode==='near'||e.pointerType!=='mouse')return
  const name=e.target.closest('.piece')?.dataset.pick
  if(name===over) {clearTimeout(delayed);return}
  clearTimeout(delayed)
  if(over) {over=null;draw('hover')}
  if(name)delayed=setTimeout(()=>{over=name;draw('hover')},350)
})
scene.addEventListener('pointerleave',()=>{clearTimeout(delayed);if(over){over=null;draw('hover')}})
for(const type of ['pointerup','pointercancel'])scene.addEventListener(type,()=>{origin=null})
scene.addEventListener('wheel',e=>{
  if(mode!=='table')return
  e.preventDefault()
  const b=scene.getBoundingClientRect()
  const z=clamp(zoom*Math.exp(-e.deltaY*.0016),.7,4)
  const f=z/zoom
  panX=f*panX+(e.clientX-b.x-W/2)*(1-f)
  panY=f*panY+(e.clientY-b.y-H/2)*(1-f)
  zoom=z
  draw('camera')
},{passive:false})
addEventListener('resize',()=>{clearCamera();draw('resize')})
addEventListener('popstate',()=>{restore(new URLSearchParams(location.hash.slice(1)));draw('mode')})
restore(start);draw()
window.study = {get state(){return {subject,pinned,mode,boardName,zoom,all,selected,center:[...bodies],visible:things.map(g=>g.key),active:active.map(g=>g.key)}},showMode,pick,restore:(b,m,who='',show=m==='plan',scale='')=>{restore(new URLSearchParams({b,m,pins:who,scale,all:show?'1':'0'}));draw()}}
})()
