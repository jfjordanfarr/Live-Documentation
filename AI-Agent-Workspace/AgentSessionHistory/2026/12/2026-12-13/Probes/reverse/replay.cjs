/** Record the two turns from the offline page and check the colours actually visible at the owner's size. */
const {chromium}=require("playwright");
const {resolve,join}=require("node:path");
const {pathToFileURL}=require("node:url");
const {mkdirSync,writeFileSync}=require("node:fs");
const {createHash}=require("node:crypto");
const assert=require("node:assert/strict");
const {jpegjs}=require(resolve("node_modules/playwright-core/lib/utilsBundle.js"));
const dest=resolve(process.argv[2]||__dirname);
const shots=join(dest,"movie");
const file=pathToFileURL(resolve("dist/Reverse/Start.html")).href;
const errors=[];
mkdirSync(shots,{recursive:true});

function visible(jpg) {
  const {data,width,height}=jpegjs.decode(jpg,{useTArray:true});
  assert.deepEqual([width,height],[868,901]);
  const columns=new Set(),right=createHash("sha256"),ink=new Set();
  for(let y=245;y<595;y++){
    // This rectangle on the neighbour includes its header and both names, beyond the moving leads.
    if(y>355 && y<520)right.update(data.subarray(4*(y*width+570),4*(y*width+790)));
    for(let x=28;x<=550;x++){
      const i=(y*width+x)*4;
      if(data[i+1]>78 && data[i+1]-data[i]>22 && data[i+2]-data[i]>16) {
        columns.add(x);
        if(x>=397 && y>=396 && y<=470)ink.add(x+y*1000);
      }
    }
  }
  const visibleColumns=(from,to)=>[...columns].filter(x=>x>=from && x<=to).length;
  // A coloured column count can pass a disconnected lead. Also walk touching pixels
  // from the neighbour's top pin towards the rotating contact, including diagonals.
  const path=new Set([...ink].filter(n=>n%1000>533));
  for (const n of path)for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
    const next=n+dx+dy*1000;
    if(ink.has(next))path.add(next);
  }
  return [Math.min(...columns),visibleColumns(145,362),visibleColumns(439,518),
    right.digest("hex").slice(0,12),Math.min(...[...path].map(n=>n%1000))];
}
async function replay() {
  const browser=await chromium.launch({args:["--enable-unsafe-swiftshader"]});
  try {
    const open=async(width,height,hasTouch=false)=>{
      const p=await browser.newPage({offline:true,viewport:{width,height},hasTouch,reducedMotion:hasTouch?"reduce":"no-preference"});
      p.setDefaultTimeout(5000);
      p.on("pageerror",e=>errors.push(e.message));
      p.on("request",r=>{if(r.url()!==file)errors.push(r.url())});
      return p;
    };
    const p=await open(868,901);
    await p.clock.install();
    await p.goto(file);
    await p.clock.pauseAt((await p.evaluate(()=>Date.now()))+1000);
    const rows=[];
    let index=0;
    async function frame(mode,elapsed,name,hold=0) {
      const position=+(await p.locator("input").inputValue());
      const jpg=await p.screenshot({type:"jpeg",quality:95});
      if(name)writeFileSync(join(dest,name+".jpg"),jpg);
      rows.push([index,mode,elapsed,position,...visible(jpg)]);
      for(let n=0;n<=hold;n++)writeFileSync(join(shots,String(index++).padStart(4,"0")+".jpg"),jpg);
    }
    await frame("front",0,"front",22);
    for(const [mode,duration,hold] of [["turn",1650,40],["front",1650,18],["lift",1200,48],["front",1200,17]]) {
      await p.evaluate(id=>document.getElementById(id).click(),mode);
      await p.clock.fastForward(16);
      for(let elapsed=40;elapsed<duration+80;elapsed+=40){
        await p.clock.fastForward(40);
        const last=elapsed>=duration+40;
        const name=last && mode!=="front"?mode:mode==="turn" && elapsed===880?"edge":mode==="turn" && elapsed===1120?"reverse":mode==="lift" && elapsed===720?"opening":undefined;
        await frame(mode,elapsed,name,last?hold:0);
      }
      assert.equal(await p.locator("input").inputValue(),mode==="front"?"0":"100");
      console.log(mode,rows.length,index);
    }
    const header="frame\tbutton\telapsed_ms\tslider\tleftmost_colour\tinside_columns_of_218\toutside_columns_of_80\tneighbour\tright_lead_leftmost";
    writeFileSync(join(dest,"visible.tsv"),[header,...rows.map(r=>r.join("\t"))].join("\n")+"\n");
    const tap=async(id)=>p.evaluate(id=>document.getElementById(id).click(),id);
    await tap("turn"); await p.clock.fastForward(16); await p.clock.fastForward(680);
    const mid=+(await p.locator("input").inputValue()); assert(mid>15 && mid<50);
    await p.keyboard.press("Escape"); await p.clock.fastForward(16); await p.clock.fastForward(1000);
    assert.equal(await p.locator("input").inputValue(),"0");
    await p.close();
    for(const [width,height] of [[1366,640],[390,844],[320,720]]) {
      const q=await open(width,height,true);
      await q.goto(file);
      await q.locator("#turn").focus(); await q.locator("#lift").hover();
      const value=()=>q.locator("input").inputValue();
      assert.equal(await value(),"0");
      await q.locator("#turn").press("Enter"); assert.equal(await value(),"100");
      await q.screenshot({path:join(dest,width+"-turn.jpg"),quality:95,fullPage:true});
      await q.locator("#lift").tap(); assert.equal(await value(),"100");
      await q.screenshot({path:join(dest,width+"-lift.jpg"),quality:95,fullPage:true});
      await q.locator("input").press("ArrowLeft"); assert.equal(await value(),"99");
      await q.keyboard.press("Escape"); assert.equal(await value(),"0");
      await q.close();
    }
    assert.deepEqual(errors,[]);
    assert.equal(new Set(rows.map(r=>r[7])).size,1);
    for(const row of rows){
      assert(row[4]>28 && row[6]===80 && row[8]<=415,row.join(", "));
      if(row[3]===100)assert.equal(row[5],218);
      if(row[3]===0)assert.equal(row[5],0);
    }
  } finally { await browser.close(); }
}
replay().catch(e=>{console.error(e);process.exitCode=1});
