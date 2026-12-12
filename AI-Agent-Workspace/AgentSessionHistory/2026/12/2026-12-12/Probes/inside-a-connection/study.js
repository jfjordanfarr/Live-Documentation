// Three ways of choosing among the same references. The pictures use a December 12 capture.
const $ = selector => document.querySelector(selector)
const el = (tag,parent,cls,text) => {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  if (text != null) node.textContent = text
  parent.append(node)
  return node
}
function act(p, label, run, cls, pressed) {
  const b = el('button', p, cls, label)
  b.onclick = run
  if (pressed !== undefined) b.setAttribute("aria-pressed",String(pressed))
  return b
}
const [n,v] = location.hash.slice(1).split('-').map(Number)
let view = [1,2,3].includes(v)?v:0, demo = examples[n]?n:0, mirror=false
const cases = $('#example')
examples.forEach((e,i)=>el('option',cases,'',e.from+' uses '+e.to).value=i)
cases.value = demo
cases.onchange = ()=>{demo = +cases.value; reset()}
const tabs = [...$('#tabs').children]
tabs.forEach((t,i)=>t.onclick=()=>{view=i;draw()})
$('#swap').onclick=()=>{mirror=!mirror;draw()}
let path=[], focus
const base = p=>p.split('/').pop()
const parent = p=>p.slice(0,p.lastIndexOf('/')+1)
const short = p=>p.replace(/^src\//,'').replace(/\/$/,'')
const files = (lines,i)=>new Set(lines.map(l=>l[i])).size
function reset(){path=[];draw()}
function push(label,lines){
  path.push({label, lines})
  draw()
  window.scrollTo(0,0)
}
function groups(lines,i) {
  const fold = files(lines,i)>10 && new Set(lines.map(l=>parent(l[i]))).size>1
  const entries = Object.entries(Object.groupBy(lines,l=>fold?parent(l[i]):l[i]))
  return entries.map(([key,rows])=>{
    const count=files(rows,i), name = count===1? rows[0][i]:key
    return {key,name,rows,count, label:count===1?base(name):short(name)}
  }).sort((a,b)=>b.rows.length-a.rows.length||a.name.localeCompare(b.name))
}
function label(g) {return g.label+(g.count>1?' · '+g.count+' files':'')}
function pick(g){push(label(g),g.rows)}
function both(pair){push(pair.a.label+' / '+pair.b.label,pair.rows)}
function unit(p,g,cls,verb){
  const b=act(p,null,verb||(()=>pick(g)),cls)
  b.disabled=g.rows.length===(path.at(-1)?.lines||examples[demo].lines).length
  b.title=g.name+' · '+g.rows.length+' references'
  const span=el('span',b,'name',g.label)
  if(g.count>1) el('span',span,'note',g.count+' files')
  else if(parent(g.name))el('span',span,'note',short(parent(g.name)))
  el('span',b,'num',g.rows.length)
  return b
}
function svgElement(p,tag,attrs){
  const s=document.createElementNS("http://www.w3.org/2000/svg",tag)
  for(const [k,v] of Object.entries(attrs))s.setAttribute(k,v)
  p.append(s)
  return s
}
function wires(map,left,right,pairs,first) {
  const bank=el('div',map,'bank')
  const svg=svgElement(bank,'svg',{'aria-hidden':true})
  const grad=svgElement(svg,'linearGradient',{id:'tones'})
  for(const i of [0,1])svgElement(grad,'stop',{offset:i,'stop-color':(i===first)?'#008e60':'#046aac'})
  const buttons=new Map()
  function light(a,b){
    const active = pairs.filter(p=>(!a||p.a===a)&&(!b||p.b===b))
    const connected = new Set(active.flatMap(p=>[p.a,p.b]))
    for(const p of pairs){
      p.edge?.classList.toggle('on',!!(a||b)&&active.includes(p))
      p.edge?.classList.toggle('dim',!active.includes(p))
    }
    for(const [g,button] of buttons){
      const across = a&&g!==a?active.find(p=>p.b===g):b&&g!==b?active.find(p=>p.a===g):null
      button.querySelector('.num').textContent=across?across.rows.length:g.rows.length
      button.classList.toggle("dim",!connected.has(g))
      button.classList.toggle("on",!!(a||b)&&connected.has(g))
    }
  }
  for(const [i,rows] of [left,right].entries()){
    const column=el('div',bank,'column role'+(i===0?first:1-first))
    for(const g of rows){
      const b=unit(column,g,'row')
      buttons.set(g,b)
      b.onpointerenter=b.onfocus=()=>light(i?null:g,i?g:null)
      b.onpointerleave=b.onblur=()=>light()
    }
  }
  const max=Math.max(...pairs.map(p=>p.rows.length))
  const weighted=p=>1.5+7*Math.sqrt(p.rows.length/max)
  for(const p of pairs){
    const w=weighted(p)
    p.edge=svgElement(svg,'path',{class:"edge","stroke-width":w})
    const hit=svgElement(svg,'path',{class:"hit","stroke-width":Math.max(11,w+4)})
    p.hit=hit
    svgElement(hit,'title',{}).textContent=p.a.label+' / '+p.b.label+' · '+p.rows.length
    hit.onpointerenter=()=>light(p.a,p.b)
    hit.onpointerleave=()=>light()
    hit.onclick=()=>both(p)
  }
  focus=()=>{
    const box=bank.getBoundingClientRect()
    grad.setAttribute('gradientUnits','userSpaceOnUse')
    grad.setAttribute('x1',buttons.get(left[0]).getBoundingClientRect().right-box.left)
    grad.setAttribute('x2',buttons.get(right[0]).getBoundingClientRect().left-box.left)
    const endpoints=new Map()
    for (const [g,b] of buttons) {
      const rect=b.getBoundingClientRect()
      const x=(left.includes(g)?rect.right:rect.left)-box.left
      const connected=pairs.filter(p=>p.a===g||p.b===g)
      const span=connected.reduce((s,p)=>s+weighted(p)+1,0)
      const y=rect.top+rect.height/2-box.top
      const unit=Math.min(1,(rect.height-16)/span)
      let at=-span/2
      for(const p of connected){
        const inc=weighted(p)+1
        const pts=endpoints.get(p)||[]
        pts.push([x,y,y+(at+inc/2)*unit])
        endpoints.set(p,pts)
        at+=inc
      }
    }
    for(const [p,[[x,y,u],[a,b,v]]] of endpoints){
      const h=(a-x)*.43
      const d='M'+x+' '+y+' C'+(x+h)+' '+(2*u-y)+' '+(a-h)+' '+(2*v-b)+' '+a+' '+b
      p.edge.setAttribute("d",d)
      p.hit.setAttribute("d",d)
    }
  }
  focus()
}
function grid(map,left,right,pairs){
  const table=el('table',map,'matrix')
  const head=el('tr',table)
  el('th',head,'note','References')
  const heads=right.map(g=>act(el('th',head),g.label,()=>pick(g)))
  for(const a of left){
    const tr=el('tr',table)
    const start=act(el('th',tr),a.label,()=>pick(a))
    for(const [i,b] of right.entries()){
      const td=el('td',tr)
      const p=pairs.find(p=>p.a===a&&p.b===b)
      if(!p)continue
      td.style.setProperty('--s', (10+40*Math.sqrt(p.rows.length/Math.max(...pairs.map(p=>p.rows.length))))+'%')
      const btn=act(td,p.rows.length,()=>both(p))
      btn.title= a.name+' / '+b.name
      btn.onpointerenter=btn.onfocus=()=>{heads[i].classList.add('on');start.classList.add('on')}
      btn.onpointerleave=btn.onblur=()=>{heads[i].classList.remove('on');start.classList.remove('on')}
    }
  }
}
function shelves(map,left,right,pairs,first){
  for(const b of left){
    const group=el('div',map,'group')
    act(group,label(b)+' · '+b.rows.length,()=>pick(b),'role'+first).title=b.name
    const rail=el('div',group,'role'+(1-first))
    for(const p of pairs.filter(p=>p.a===b).sort((a,b)=>b.rows.length-a.rows.length)){
      act(rail,p.b.label+' · '+p.rows.length,()=>both(p)).title=p.b.name
    }
  }
}
// The column names turn the corner into a stack. Route every line without crossing the next.
function corners(map,left,right,pairs,first){
  const box=el('div',map,'elbows')
  const ends = [examples[demo].from,examples[demo].to]
  const title=(p,i)=>el('h3',p,'role'+i,ends[i]+' · '+(i?'offers':'uses'))
  const list=el('div',box,'axis role'+(1-first))
  title(list,1-first)
  const arms=el('div',box,'arms role'+(1-first))
  const users=el('div',box,'axis role'+first)
  title(users,first)
  const rowHeight=36
  const matrix=el('div',box,'blocks')
  box.style.setProperty('--columns',right.length)
  box.style.setProperty('--step',rowHeight+'px')
  const marks=[]
  const tag=(row,col,node)=>marks.push({row,col,node})
  function light(row,col){
    for(const m of marks){
      const highlight = (row && row===m.row) || (col && col===m.col) || false
      m.node.classList.toggle('match',highlight)
      m.node.classList.toggle('faint',!highlight&&!!(row||col))
    }
  }
  function connect(row,col,node) {
    tag(row,col,node)
    node.onpointerenter=node.onfocus=()=>light(row,col)
    node.onpointerleave=node.onblur=()=>light(null,null)
  }
  function name(p,g){
    const b=act(p,'',()=>pick(g))
    el('span',b,'name',g.label+(g.count>1?' /':''))
    el('span',b,'num',g.rows.length)
    b.title=label(g)+' · '+g.rows.length
    b.disabled=g.rows.length===(path.at(-1)?.lines||examples[demo].lines).length
    return b
  }
  for(const [k,g] of right.entries()){
    const b=name(list,g)
    connect(null,g,b)
    const arm=el('div',arms,'arm')
    arm.style.right=(100*(k+.5)/right.length)+'%'
    arm.style.top=(k+.5)*rowHeight+'px'
    tag(null,g,arm)
  }
  const max=Math.max(...pairs.map(p=>p.rows.length))
  for(const a of left){
    const b=name(users,a)
    connect(a,null,b)
    for(const g of right.slice().reverse()){
      const p=pairs.find(p=>p.a===a&&p.b===g)
      if(!p){tag(a,g,el('div',matrix,'hole'));continue}
      const button=act(matrix,p.rows.length,()=>both(p))
      button.title=a.name+' / '+g.name
      button.style.setProperty('--s', (10+45*Math.sqrt(p.rows.length/max))+'%')
      connect(a,g,button)
    }
  }
}
function draw() {
  const {lines:all,from,to}=examples[demo]
  const lines=path.at(-1)?.lines||all
  const map=$('#map'),actions=$('#actions'),refs=$('#refs')
  for(const el of [map,actions,refs])el.replaceChildren()
  focus=null
  history.replaceState(null,'','#'+demo+'-'+view)
  $('#swap').setAttribute('aria-pressed',String(mirror))
  tabs.forEach((t,i)=>t.setAttribute('aria-pressed',String(view===i)))
  el("span",actions,"",lines.length+(path.length?' of '+all.length:'')+' reference'+(lines.length===1?'':'s')).id="count"
  if(path.length) act(actions,'All',reset)
  path.forEach(({label},idx)=>act(actions,label+' ×',()=>{path.splice(idx);draw()},'',true))
  for(const [name,test] of [['Named at both ends',l=>l[2]&&l[3]],['From tests',l=>l[6]],['Other files',l=>!l[6]]]){
    const matches=lines.filter(test)
    if(matches.length&&matches.length<lines.length)act(actions,name+' · '+matches.length,()=>push(name,matches))
  }
  const first=mirror?1:0
  const sides=el('div',map,'sides')
  sides.hidden=view===3&&!(files(lines,0)===1&&files(lines,1)===1)
  if(sides.hidden)sides.style.display="none"
  for(const i of [first,1-first]){
    const side=el('div',sides,'side role'+i)
    el("strong",side,"",i?to:from)
    const n=files(lines,i)
    el("small",side,"",(i?'Offers':'Uses')+' · '+n+' '+(n===1?'file':'files'))
  }
  const left=groups(lines,first), right=groups(lines,1-first)
  const pairs=[]
  for(const a of left)for(const b of right){
    const rows=a.rows.filter(l=>b.rows.includes(l))
    if(rows.length)pairs.push({a,b,rows})
  }
  if(left.length+right.length>2)[wires,grid,shelves,corners][view](map,left,right,pairs,first)
  for(const line of [...lines].sort((a,b)=>Number(!!b[2])-Number(!!a[2]))){
    const r=el("div",refs,"ref")
    const end=i=>{
      const s=el('div',r)
      el('b',s,'',line[i+2]||base(line[i]))
      if(line[i+2]||parent(line[i]))el('small',s,'',line[i+2]?line[i]:parent(line[i]))
    }
    end(first)
    el('small',r,'',[line[4],line[5]].filter(Boolean).join(' '))
    end(1-first)
  }
}
window.onresize=()=>focus?.()
window.onkeydown=ev=>{if(ev.key==="Escape"){path.pop();draw()}}
draw()
