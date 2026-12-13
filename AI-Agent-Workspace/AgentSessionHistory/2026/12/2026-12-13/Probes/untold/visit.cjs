// Repeat the visitor’s clicks and wheel movement with search disabled.
const {chromium}=require('playwright');
const path=require('node:path');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const out=process.argv[2];
const actions=fs.readFileSync(path.join(__dirname,'actions.txt'),'utf8').trim().split('\n').slice(1);
(async()=>{
 const b=await chromium.launch({args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:1366,height:720},offline:true});
 await p.addInitScript(()=>window.addEventListener('load',()=>{const disable=()=>document.querySelectorAll('input[type=search],input[placeholder*=search i]').forEach(el=>{if(!el.disabled)el.disabled=true;});disable();new MutationObserver(disable).observe(document,{subtree:true,childList:true})}));
 await p.goto(pathToFileURL(path.resolve('dist/Through/Explore.html')).href);
 let n=0;
 const measure=async label=>{
   const rect=await p.evaluate(()=>{
     const b=document.querySelector('.node-card[data-id$="Data/Payment.cs"]')?.getBoundingClientRect();
     return b?[b.x,b.y,b.width]:[];
   });
   console.log(label,...rect)
 };
 const capture=async (act)=>{await p.waitForTimeout(n===0?2500:1000);let id=String(n++).padStart(2,'0');await p.screenshot({path:path.join(out,id+'.jpg'),type:'jpeg', quality:90});fs.appendFileSync(path.join(out,'actions.txt'),id+' '+act+'\n');console.log(id)};
 await capture('start');
 for(const step of actions){const line=step.slice(3);let [kind,...coords]=line.trim().split(' ');let [x,y,a,c]=coords.map(Number);
 if(kind==='click'){
   if(n===12){
     await p.waitForTimeout(Number(process.argv[4]??0))
     const target=await p.evaluate(([x,y])=>{
       const el=document.elementFromPoint(x,y);
       return [el?.closest('.node-card')?.dataset.id,el?.closest('.symbol-row')?.dataset.symbol,el?.className,el?.closest('button')?.ariaLabel]
     },[x,y])
     console.log("last target", JSON.stringify(target))
     await p.screenshot({path:path.join(out,"before-last.jpg"),type:"jpeg",quality:90})
   }
   await p.mouse.click(x,y)
 }
 if(kind==='wheel'){
   await measure("before")
   await p.waitForTimeout(Number(process.argv[3]??0))
   await measure("at-wheel")
   await p.screenshot({path:path.join(out,"before-wheel.jpg"),type:"jpeg",quality:90})
   await p.mouse.move(x,y);await p.mouse.wheel(a,c)}
 await capture(line); if(kind==='wheel')await measure('after')}
 }finally{await b.close();}
})()
