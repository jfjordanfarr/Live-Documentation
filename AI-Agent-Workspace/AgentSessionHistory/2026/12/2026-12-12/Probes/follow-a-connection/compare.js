// Compare the largest uniform card size that fits each drawing. Run with Node to print the scores.
const W = 1178, H = 780
function pairs(items, visit) {
  for (let i=0;i<items.length;i++) for (let j=0;j<i;j++) visit(items[i],items[j])
}
function box(points, k) {
  const left = Math.min(...points.map(p=>k*p.x-p.w/2))
  const right = Math.max(...points.map(p=>k*p.x+p.w/2))
  const top = Math.min(...points.map(p=>k*p.y-p.h/2))
  const bottom = Math.max(...points.map(p=>k*p.y+p.h/2))
  const fit = Math.min(W/(right-left),H/(bottom-top))
  return {fit, points:points.map(p=>({
    x:W/2 + (k*p.x-(left+right)/2)*fit, y:H/2 + (k*p.y-(top+bottom)/2)*fit,
    w:p.w*fit,h:p.h*fit
  }))}
}
function project(files, mode, angle) {
  const sin = Math.sin(angle*Math.PI/180), cos = Math.cos(angle*Math.PI/180)
  const points = files.map(([, , w,h, cx,cy, x,y,z])=>{
    const across = x*cos+z*sin
    if (mode === "cards") return {w,h,x:cx,y:cy}
    if (mode === "overhead") return {w,h,x:across,y:z*cos-x*sin}
    if (mode === "side") return {w,h,x:across,y:-y}
    return {w,h,x:y,y:across}
  })
  // At unit card size each pair must clear on at least one axis. The tightest pair sets
  // the minimum centre spacing. Increasing it further can only grow the enclosing box.
  let k = 0
  pairs(points,(a,b)=>{k = Math.max(k,Math.min((a.w+b.w)/(2*Math.abs(a.x-b.x)),(a.h+b.h)/(2*Math.abs(a.y-b.y))))})
  if (!Number.isFinite(k)) return {fit:0,points:[],angle}
  return {...box(points,mode==='cards'?1:k),angle}
}
function best(files,mode){
  let winner = project(files,mode,0)
  for(let n=1;n<180;n++) {
    const p = project(files,mode,n)
    if (p.fit>winner.fit) winner=p
  }
  // Looking from the opposite bearing gives the same fit. Break that tie in favour of the 2D convention.
  const other=project(files,mode,winner.angle+180)
  const count=p=>oriented({files,subject:files.find(f=>!f[12])[0]},p.points).correct
  return count(other)>count(winner)?other:winner
}
// Keep both screen orders. For every pair, demand room on the axis on which
// their centres are already farthest apart relative to their card sizes.
function spread(files,byRole=false) {
  const points = files.map(([, ,w,h,,,,,,x,y])=>({x,y,w,h}))
  const subject = files.findIndex(f=>f[12]===0)
  const rank = i => i===subject ? 0 : files[i][12]===3 ? Math.sign(points[i].x-points[subject].x) : files[i][12]===1 ? -1 : 1
  const axes = ['x','y']
  const edges = {x:[],y:[]}
  pairs(points,(a,b)=>{
    const dx=(a.w+b.w)/2+16, dy=(a.h+b.h)/2+16
    const crosses = byRole && rank(points.indexOf(a))!==rank(points.indexOf(b))
    const axis=crosses || Math.abs(a.x-b.x)/dx>=Math.abs(a.y-b.y)/dy?'x':'y'
    edges[axis].push({a,b,space:axis==='x'?dx:dy})
  })
  const result=points.map(p=>({...p}))
  for (const axis of axes){
    const group = p => byRole && axis==='x' ? rank(points.indexOf(p)) : 0
    const sorted=[...points].sort((a,b)=>group(a)-group(b) || a[axis]-b[axis])
    const extent=p=>axis==='x'?p.w:p.h
    // The two passes measure from opposite borders. Their midpoint satisfies
    // the same pairwise constraints, with spare room shared on either side.
    const pass = order => {
      const at=new Map()
      let last=-Infinity
      for (const p of order) {
        let d=Math.max(last+1,extent(p)/2)
        for(const {a,b,space} of edges[axis]){
          const q=p===a?b:p===b?a:null
          if(at.has(q)) d=Math.max(d,at.get(q)+space)
        }
        at.set(p,d)
        last=d
      }
      return at
    }
    const low=pass(sorted), high=pass([...sorted].reverse())
    for(const [i,p] of points.entries()) result[i][axis]=(low.get(p)-high.get(p))/2
  }
  return box(result,1)
}
// Change only the vertical offset of each existing column. Keep the pin still and
// use the spare space in the same fitted frame. No resorting or shrinking.
function slide(files,cards) {
  const points=cards.points.map(p=>({...p}))
  const pin=files.findIndex(f=>!f[12])
  const columns=Object.groupBy(files.map((f,i)=>i),i=>files[i][1])
  for (const column of Object.values(columns)) {
    if (column.includes(pin)) continue
    const gaps=column.map(i=>(files[i][10]-files[pin][10])-(points[i].y-points[pin].y))
    const low=Math.max(...column.map(i=>points[i].h/2-points[i].y))
    const high=Math.min(...column.map(i=>H-points[i].h/2-points[i].y))
    const shift=Math.max(low,Math.min(high,gaps.reduce((a,b)=>a+b,0)/gaps.length))
    for (const i of column) points[i].y+=shift
  }
  return {points,fit:cards.fit}
}
function compare({subject,files}){
  let agree=0,disagree=0,level=0,column=0,crowded=0,hit=0
  const selected = files.find(row=>row[0]===subject)
  pairs(files,(a,b)=>{
    const dh = Math.sign(a[7]-b[7]), dc = Math.sign(a[1]-b[1])
    if (dh*dc>0) agree++
    else if (dh*dc<0) disagree++
    else if (dh) column++
    else if (dc) level++
    if (Math.hypot(a[9]-b[9],a[10]-b[10])<a[11]+b[11]) {
      crowded++
      if (a===selected || b===selected) hit++
    }
  })
  const tau = (agree-disagree)/Math.sqrt((agree+disagree+column)*(agree+disagree+level))
  const cards=project(files,'cards',0)
  return {subject,files,agree,disagree,tau,crowded,hit,role:spread(files,true),spread:spread(files),overhead:best(files,'overhead'),side:best(files,'side'),
    rotated:best(files,'rotated'),cards,slide:slide(files,cards)}
}

function oriented(data,points){
  const pivot = points[data.files.findIndex(f=>f[0]===data.subject)]
  let correct=0,total=0
  data.files.forEach((f,i)=>{
    if(f[12]&1){total++; if(points[i].x<pivot.x) correct++}
    if(f[12]&2){total++; if(points[i].x>pivot.x) correct++}
  })
  return {correct,total}
}

if (typeof window==='undefined'){
  const data = require('./measurements.js').map(compare)
  const assert = require('node:assert/strict')
  const modes=['overhead','side','rotated','spread','role','cards','slide']
  for(const d of data) {
    assert.equal(d.files.filter(f=>!f[12]).length,1)
    assert.equal(d.files.find(f=>!f[12])[0],d.subject)
    const pin=d.files.findIndex(f=>!f[12])
    assert.deepEqual(d.slide.points[pin],d.cards.points[pin])
    const offsets=new Map()
    d.slide.points.forEach(({x,y,w,h},i)=>{
      const c=d.cards.points[i], column=d.files[i][1]
      assert.ok(x===c.x && w===c.w && h===c.h)
      if(!offsets.has(column)) offsets.set(column,y-c.y)
      assert.ok(Math.abs(offsets.get(column)-(y-c.y))<1e-6)
    })
    for (const mode of modes) {
      const v=d[mode]
      const placed=v.points.map((p,i)=>({...p,original:d.files[i]}))
      assert.equal(placed.length,d.files.length)
      for (const p of placed) {
        assert.ok(p.w>0 && p.h>0 && p.x-p.w/2>=-0.01 && p.x+p.w/2<=W+.01 && p.y-p.h/2>=-.01 && p.y+p.h/2<=H+.01)
      }
      pairs(placed,(a,b)=>{
        assert.ok(Math.abs(a.x-b.x)>=(a.w+b.w)/2-.01 || Math.abs(a.y-b.y)>=(a.h+b.h)/2-.01)
        if(mode==='role'|| mode==='spread') assert.ok((a.y-b.y)*(a.original[10]-b.original[10])>=0)
        if(mode==='spread') assert.ok((a.x-b.x)*(a.original[9]-b.original[9])>=0)
      })
    }
  }
  const values = data.map(({subject, files, agree,disagree,tau, crowded, hit, overhead,side,rotated,spread,role,cards})=>({
    subject:subject.split('/').at(-1),n:files.length,agree,disagree,tau:+tau.toFixed(2),crowded,hit,
    ...Object.fromEntries(Object.entries({overhead,side,rotated,spread,role,cards}).map(([key,v])=>[key, Math.round(100*v.fit)]))
  }))
  console.table(values)
  console.log('Occurrences',data.reduce((n,d)=>n+d.files.length,0),'Distinct paths',new Set(data.flatMap(d=>d.files.map(f=>f[0]))).size)
  console.log('Median height versus column, Kendall tau-b',data.map(d=>d.tau).sort((a,b)=>a-b).slice(5,7).reduce((a,b)=>(a+b)/2))
  function reversals(d,k){
    let all=0, across=0, pin=0
    pairs(d[k].points.map((p,i)=>[p.y,d.files[i]]),([y,f],[z,g])=>{
      if ((y-z)*(f[10]-g[10])>=0) return
      all++
      if(f[1]!==g[1]) across++
      if(!f[12]||!g[12]) pin++
    })
    return {all,across,pin}
  }
  console.table(data.map(d=>({subject:d.subject.split('/').at(-1),cards:reversals(d,'cards').all,slide:reversals(d,'slide').all,
    cardsVsPin:reversals(d,'cards').pin,slideVsPin:reversals(d,'slide').pin})))
  for (const k of modes){
    const q=data.map(d=>d[k].fit).sort((a,b)=>a-b)
    const results=data.map(d=>reversals(d,k))
    const sum=key=>results.reduce((s,r)=>s+r[key],0)
    const n=data.reduce((s,d)=>s+d.files.length*(d.files.length-1)/2,0)
    const metric = data.map(d=>oriented(d,d[k].points))
    console.log(k,'median',(q[5]+q[6])/2,'direction',metric.reduce((s,m)=>s+m.correct,0),metric.reduce((s,m)=>s+m.total,0),
      'vertical reversals',sum('all'),n,'across columns',sum('across'),'relative to pin',sum('pin'))
  }
}
