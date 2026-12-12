/** Count lost targets and moving landmarks in the comparison. Run through the browser lane. */
import {chromium} from 'playwright'
if (!process.env.LIVE_DOCUMENTATION_BROWSER_LANE) throw Error("Use scripts/browser-lane.mjs")
const browser = await chromium.launch({args:['--enable-unsafe-swiftshader']})
try {
  const p=await browser.newPage({reducedMotion:'reduce'})
  p.on('pageerror',e=>{throw e})
  await p.goto(process.argv[2] || new URL('index.html',import.meta.url).href)
  for(const [width,height] of [[1280,800],[390,844]]) {
    await p.setViewportSize({width,height})
    for (const b of ['estate','repository']) for (const m of ['table','plan','near','exact','fixed']) {
      const score=await p.evaluate(({b,m})=>{
        const board=atlas.boards[b]
        const visit=focus=>{
          window.study.restore(b,m==='fixed'||m==='exact'?'plan':m,focus,undefined,m)
        }
        const result={names:0,clipped:0,collide:0,labels:0,bodies:0,wireAttempts:0,noReach:0,picks:0,allTargets:0,blocked:0}
        const misses=[]
        const examples=[]
        const hit=(x,y)=>document.elementFromPoint(x,y)
        const collision=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1
        for(const focus of board.pieces.map(n=>n.name)){
          visit(focus)
          const scene=document.querySelector('#scene').getBoundingClientRect()
          const s=window.study.state
          const labels=[...document.querySelectorAll('.piece text')]
          const items=labels.map(n=>({box:n.getBoundingClientRect(),p:n.closest('[data-pick]').dataset.pick,what:n.textContent,title:n.classList.contains('name')}))
          for (const item of items){
            const b=item.box
            result.labels++
            if(item.title)result.names++
            if(b.left<scene.left||b.top<scene.top||b.right>scene.right||b.bottom>scene.bottom-36) {
              result.clipped++
              if(examples.length<5)examples.push(['clip',focus,item.what])
            }
            const other=items.find(t=>t!==item&&t.p!==item.p&&collision(b,t.box))
            if(other) {
              result.collide++
              if(examples.length<5)examples.push([focus,item.what,other.what])
            }
          }
          for(const [name,q] of s.center) {
            result.bodies++
            if(hit(scene.x+q.x,scene.y+q.y)?.closest('.piece')?.dataset.pick!==name) {
              result.blocked++
              if(examples.length<5)examples.push(['body',focus,name])
            }
          }
          for(const key of s.active){
            const g=[...document.querySelectorAll('.wire')].find(g=>g.dataset.key===key)
            if(!g)throw Error('missing '+key)
            const path=g.querySelector('path.route')
            let correct=0
            for(let i=1;i<20;i++) {
              const point=path.getPointAtLength(path.getTotalLength()*i/20)
              if (hit(scene.x+point.x,scene.y+point.y)?.closest('.wire')===g)correct++
            }
            result.wireAttempts++
            result.picks+=correct
            result.allTargets+=19
            if(!correct) { result.noReach++; misses.push([focus,key]) }
          }
        }
        const points=()=> {
          const s=window.study.state
          const names=new Set(s.active.flatMap(key=>key.split(':')[0].split('>')))
          const visible=[...document.querySelectorAll('.piece')]
          return [...names].map(n=>{
            const el=visible.find(p=>p.dataset.pick===n)
            const box=el.querySelector('text.name').getBoundingClientRect()
            const body=new Map(s.center).get(n)
            return {name:n,x:body.x,y:body.y,label:[box.x+box.width/2,box.y+box.height/2]}
          })
        }
        const movement=[]
        const trip=b==='estate'?['gateway','hub','payments']:['explorer','generator','engine']
        visit(trip[0])
        for(const next of trip.slice(1)) {
          const before=points()
          window.study.pick(next)
          const now=points()
          for(const n of now) {
            const past=before.find(t=>t.name===n.name)
            if (past)movement.push([next,n.name,Math.round(Math.hypot(n.x-past.x,n.y-past.y)),Math.round(Math.hypot(n.label[0]-past.label[0],n.label[1]-past.label[1]))])
          }
        }
        return {result,movement,examples,misses}
      },{b,m})
      console.log(width,b,m,JSON.stringify(score))
    }
  }
} finally {
  await browser.close()
}
