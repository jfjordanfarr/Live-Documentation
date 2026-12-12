// Give a reader the local view with only a mouse and the page's own address.
const fs=require('node:fs'),{resolve,join}=require('node:path'),{pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
const {browserLaunchOptions}=require(resolve('tests/e2e/browser-launch.ts'))

async function visit(){
  const b=await chromium.launch(browserLaunchOptions())
  const dir=resolve(process.argv[3] || 'AI-Agent-Workspace/tmp/payment-reader')
  fs.mkdirSync(dir,{recursive:true})
  try{
    const p=await b.newPage({viewport:{width:1280,height:800},offline:true})
    await p.goto(pathToFileURL(resolve(process.argv[2] || 'dist/Journeys/Start.html')).href)
    await p.waitForSelector('#brief[open]')
    let count=0
    const capture=async a=>{
      await p.waitForTimeout(700)
      await p.waitForFunction(()=>!document.body.dataset.journey)
      await p.waitForTimeout(360)
      const name=String(++count).padStart(3,'0')+'.png'
      await p.screenshot({path:join(dir,name)})
      const record={n:count,a,file:name,address:'Start.html'+new URL(p.url()).search}
      fs.appendFileSync(join(dir,'actions.jsonl'),JSON.stringify(record)+'\n')
      console.log(join(dir,name))
    }
    await capture('open')
    const input=require('node:readline').createInterface({input:process.stdin,terminal:false})
    for await (const line of input){
      const [cmd,x,y,z,v]=line.trim().split(/ +/)
      if(cmd==='quit')break
      if(cmd==='address'){console.log('Start.html'+new URL(p.url()).search);continue}
      if(cmd==='click')await p.mouse.click(+x,+y)
      if(cmd==='hover')await p.mouse.move(+x,+y)
      if(cmd==='wheel'){await p.mouse.move(+x,+y);await p.mouse.wheel(0,+z)}
      if(cmd==='drag'){await p.mouse.move(+x,+y);await p.mouse.down();await p.mouse.move(+z,+v,{steps:10});await p.mouse.up()}
      if(cmd==='back')await p.goBack()
      await capture(line.trim())
    }
    input.close()
  }finally{await b.close()}
}
visit()
