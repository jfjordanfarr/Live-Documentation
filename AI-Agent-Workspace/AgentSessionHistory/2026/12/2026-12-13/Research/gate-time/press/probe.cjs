// Compare the 3D picker with what the browser actually presses when a cluster label covers a file.
const { resolve,join }=require('node:path')
const { chromium }=require('playwright')
const { expect }=require('@playwright/test')
const { browserLaunchOptions }=require(resolve('tests/e2e/browser-launch.ts'))
const { observeGraph,cameToRest,renderedNodes,rayAt }=require(resolve('tests/e2e/force-graph-observation.ts'))
const { compressSnapshot,DEFAULT_SNAPSHOT,decompressSnapshot }=require(resolve('packages/explorer/src/client/persistence/compressed-url-state.ts'))
const { PERSISTED_UI_KEY,PERSISTED_UI_VERSION }=require(resolve('packages/explorer/src/client/persistence/local-storage.ts'))
const site=require('http-server').createServer({root:resolve('dist/explorer')})
const out=resolve(process.argv[2])
const inspect=async(page,points)=>page.evaluate(points=>points.map(({id,x,y,screenRadius:r})=>{
  const hit=(x,y)=>window.renderedGraph.scene.userData.spatialPick(x,y)
  const at=document.elementFromPoint(x,y)
  return {id,x,y,r,ray:hit(x,y),integer:hit(Math.floor(x),Math.floor(y)),round:hit(Math.round(x),Math.round(y)),top:at?.tagName,name:at?.closest('[data-node-id]')?.dataset.nodeId,text:at?.closest('button')?.textContent}
}),points)
const settle=async(page,label)=>{
  await expect(page.locator('#graph-svg')).toHaveAttribute('aria-busy',/true|false/,{timeout:60_000})
  await cameToRest(page,{label,substeps:6000,seconds:60})
  await expect(page.locator('#graph-svg')).not.toHaveAttribute('data-building',/./,{timeout:30_000})
  await page.mouse.move(5,5)
}
const picture=(page,key)=>page.screenshot({path:join(out,key+'.jpg'),quality:90})
;(async()=>{
  const browser=await chromium.launch(browserLaunchOptions())
  try{
    await new Promise(r=>site.listen(0,'127.0.0.1',r))
    const baseURL='http://127.0.0.1:'+site.server.address().port
    for(const run of process.argv.slice(3).length?process.argv.slice(3):['original','aside','clear']){
      const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1,storageState:{cookies:[],origins:[{origin:baseURL,localStorage:[{name:PERSISTED_UI_KEY,value:JSON.stringify({version:PERSISTED_UI_VERSION,tuning:{localMap:{searchStarts:0}}})}]}]}})
      await page.addInitScript(()=>{window.__name=fn=>fn})
      await observeGraph(page)
      await page.goto(baseURL+'/?s='+compressSnapshot({...DEFAULT_SNAPSHOT,perspective:'3d',spatialLayout:'flow'}))
      await settle(page,run)
      const seeds=(await renderedNodes(page)).filter(n=>!n.id.includes(':')&&n.depth>-1&&n.depth<1).sort((a,b)=>a.distance-b.distance)
      const details=await inspect(page,seeds)
      const raw=details.filter(n=>n.ray===n.id)
      const open=raw.filter(n=>n.top==='CANVAS')
      const seed=run==='clear'?open[0]:raw[0]
      console.log(JSON.stringify({run,counts:[seeds.length,raw.length,open.length],first:raw.slice(0,2)}))
      await page.evaluate(()=>{
        window.samples=[]
        for(const type of ['pointerdown','pointerup','click']) document.addEventListener(type,event=>{
          const {clientX:x,clientY:y,target}=event
          window.samples.push({type,x,y,ray:window.renderedGraph.scene.userData.spatialPick(x,y),top:target.tagName,name:target.closest('[data-node-id]')?.dataset.nodeId,text:target.closest('button')?.textContent})
        },true)
      })
      await picture(page,run+'-start')
      const footprint=await page.evaluate(({x,y,id})=>{
        const hit=document.elementFromPoint(x,y),rect=hit?.closest('button')?.getBoundingClientRect()
        const seen=window.renderedGraph.scene, label=rect&&[rect.x,rect.y,rect.width,rect.height]
        const wrapper=seen.getObjectByName('Spatial wrappers').userData.spatialWrappers.ranges.find(w=>w.seed===id)
        let batch
        seen.traverse(mesh=>{
          const group=mesh.userData.spatialBatch
          if(group?.kind!=='nodes')return
          const target=group.entries.find(entry=>entry.data.id===id)
          if(!target)return
          const matrix=mesh.matrixWorld.clone();mesh.getMatrixAt(target.slot,matrix)
          batch={enabled:target.enabled,slot:target.slot,count:mesh.count,opacity:mesh.geometry.getAttribute('spatialOpacity').getX(target.slot),matrixRadius:matrix.elements[0],geometryRadius:mesh.geometry.boundingSphere?.radius}
        })
        return {label,batch,wrapper}
      },seed)
      console.log('footprint',JSON.stringify(footprint))
      await page.screenshot({path:join(out,run+'-point.png'),clip:{x:Math.floor(seed.x)-160,y:Math.floor(seed.y)-110,width:320,height:220}})
      const elapsed=performance.now()
      const observed=await rayAt(page,[seed])
      console.log('rays',JSON.stringify({observed,ms:performance.now()-elapsed}))
      for(const press of run==='original'?[1]:[1,2]){
        const p=(await renderedNodes(page)).find(n=>n.id===seed.id)
        if(run==='aside'&&press===1){
          const points=await inspect(page,Array.from({length:30},(_,n)=>({...p,y:p.y-n-3})))
          const clear=points.find(each=>each.top==='CANVAS'&&each.ray===seed.id)
          if(!clear){console.log('no exposed point',JSON.stringify(points.slice(0,3)));break}
          p.y=clear.y
          console.log('aside',JSON.stringify(await rayAt(page,[p])))
        }
        console.log('before',JSON.stringify(await inspect(page,[p])))
        await page.mouse.move(p.x,p.y)
        await page.mouse.click(p.x,p.y)
        console.log('events',JSON.stringify(await page.evaluate(()=>window.samples.splice(0))))
        await settle(page,run+press)
        await picture(page,run+press)
        const state=decompressSnapshot(new URL(page.url()).searchParams.get('s'))
        const wraps=await page.getByRole('button',{name:/Wrap cluster/}).allTextContents()
        console.log('after',JSON.stringify({pins:state.pinSet.entries,wraps}))
      }
      await page.close()
    }
  }finally{await browser.close();site.close()}
})()
