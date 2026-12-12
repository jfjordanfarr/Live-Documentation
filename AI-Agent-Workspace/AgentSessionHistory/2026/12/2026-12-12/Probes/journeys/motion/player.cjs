// Check frame stepping and synchronized switches on the standalone recording with no network.
const {chromium}=require('playwright')
const {browserLaunchOptions}=require(require('node:path').resolve('tests/e2e/browser-launch.ts'))
const {pathToFileURL}=require('node:url')
const {resolve,join}=require('node:path')
const assert=require('node:assert/strict')
const [file,dir]=process.argv.slice(2)
const errors=[]
async function run(){
  const browser=await chromium.launch(browserLaunchOptions())
  try{
    for(const [width,height] of [[1280,800],[390,844],[320,640],[844,390]]){
      const p=await browser.newPage({offline:true,viewport:{width,height},hasTouch:width<1000})
      p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
      p.on('pageerror',e=>errors.push(e.message))
      p.setDefaultTimeout(6500)
      await p.goto(pathToFileURL(resolve(file)).href)
      const frame=p.locator('#frame'), clip=p.locator('#clip')
      const visible=()=>p.locator('main img').evaluate(img=>img.decode())
      await visible()
      const size=await p.evaluate(()=>[document.body.scrollWidth,document.body.scrollHeight])
      assert(size[0]<=width&&size[1]<=height,size.toString())
      await p.screenshot({path:join(dir,width+'-player.png')})
      await frame.focus()
      await p.keyboard.press('Home')
      await p.keyboard.press('ArrowRight')
      assert.equal(await frame.inputValue(),'1')
      for(let i=0;i<4;i++){
        await clip.selectOption({index:i})
        await frame.focus()
        await frame.fill(String(10+i))
        for(let j=0;j<3;j++){
          if(width===1280)await p.keyboard.press(String(j+1))
          else await p.locator('nav button').nth(j).tap()
          await visible()
          assert.equal(await frame.inputValue(),String(10+i))
          const info=await p.evaluate(()=>[version,clip.selectedIndex,document.querySelector('output').value])
          assert.deepEqual(info,[j,i,32*(10+i)+' ms'])
        }
      }
      const r=await p.locator('main').boundingBox()
      await p.mouse.move(r.x+2,r.y+2)
      await p.mouse.down()
      await p.mouse.move(r.x+r.width-2,r.y+2,{steps:6})
      await p.mouse.up()
      assert.equal(await frame.inputValue(),'31')
      await p.locator('#play').click()
      await p.waitForFunction(()=>document.querySelector('#frame').valueAsNumber<30)
      await p.locator('#play').click()
      const paused=await frame.inputValue()
      await p.waitForTimeout(260)
      assert.equal(await frame.inputValue(),paused)
      if(width===1280)assert.equal(await p.evaluate(async()=>{
        let count=0
        for(let part=0;part<4;part++){
          clip.selectedIndex=part
          for(let v=0;v<3;v++){
            choose(v)
            for(let i=0;i<32;i++){
              frame.value=i
              paint()
              const img=document.querySelector('main img')
              try { await img.decode() } catch(error) {
                throw Error([String(error),part,v,i,img.complete,img.naturalWidth].join(' '))
              }
              if(img.naturalWidth!==1100||img.naturalHeight!==800)throw Error('Mismatched screenshot')
              count++
            }
          }
        }
        return count
      }),384)
      await p.close()
      console.log(width,height,'OK')
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
