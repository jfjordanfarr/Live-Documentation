/** Replay the candidate's mouse trip. Track file locations independently of what text a visitor could read. */
const fs=require('node:fs'), {join}=require('node:path');
const {readInk}=require('./ink.cjs');
const assert=require('node:assert/strict');
const dir='packages/explorer/src/client/';
const steps=[
  ['fit',470,728],['hover',560,336,'move'],['hold',568,370],['away',100,373,'move'],
  ['closer',577,360,-436],['palette',650,294],['dom',733,75],['clear',266,353],
  ['together',470,728],['tray',1315,726],['releaseDom',1326,557],
  ['releasePalette',1325,607],['close',1300,726],['home',113,448,'move']
];
function locations() {
  const k=new DOMMatrix(getComputedStyle(document.querySelector('#map-viewport')).transform).a;
  const map=document.querySelector('#view-map').getBoundingClientRect();
  const cards=Object.fromEntries(Array.from(document.querySelectorAll('.node-card'),card=>{
    const file=card.querySelector('.local-file-name').getAttribute('aria-label');
    const {left,top,right,bottom}=card.getBoundingClientRect();
    return [file,{x:left,y:top,inMap:right>map.left && left<map.right && bottom>map.top && top<map.bottom}];
  }));
  return {k,cards};
}
function shift(before,after,anchor) {
  const common=Object.keys(before.cards).filter(id=>after.cards[id]);
  const onScreen=common.filter(id=>before.cards[id].inMap);
  const offset=(view,id,axis)=>view.cards[id][axis]-view.cards[dir+anchor][axis];
  function median(ids) {
    const shifts=ids.map(id=>Math.hypot(...['x','y'].map(axis=>
      offset(after,id,axis)-offset(before,id,axis)*after.k/before.k))).sort((a,b)=>a-b);
    const mid=Math.floor(shifts.length/2);
    return Math.round((shifts[mid]+shifts[shifts.length-mid-1])/2);
  }
  return {anchor,common:common.length,onScreenBefore:onScreen.length,
    lostFromView:onScreen.filter(id=>!after.cards[id].inMap).length,
    medianWithoutCamera:median(common),medianForPreviouslyInView:median(onScreen)};
}
async function trip(page,out){
  const counts={fit:27,closer:27,palette:46,dom:54,together:54,releaseDom:46,home:27};
  const frames={};
  for(const [name,x,y,op] of steps) {
    console.log('Target',name,x,y);
    await page.mouse.move(x,y,{steps:16});
    await page.waitForTimeout(420);
    if(typeof op==='number') await page.mouse.wheel(0,op);
    else if(!op) await page.mouse.click(x,y,{delay:95});
    await page.waitForTimeout(850);
    if(!(name in counts)) continue;
    const state=frames[name]=await page.evaluate(locations);
    assert.equal(Object.keys(state.cards).length,counts[name],name);
    if(name==='together'||name==='home'){
      const file=name==='home'?'home':'walk';
      const result=await readInk(page,join(out,file));
      fs.writeFileSync(join(out,file+'.json'),JSON.stringify(result,null,2)+'\n');
    } else await page.screenshot({path:join(out,name+'.png')});
  }
  const summaries={};
  let last;
  for(const [name,state] of Object.entries(frames)){
    const anchor=['dom','together'].includes(name)?'dom.ts':'palette.ts';
    const target=key=>{
      const {x,y,inMap}=state.cards[dir+key+'.ts'];
      return {x:Math.round(x),y:Math.round(y),inMap};
    };
    summaries[name]={k:state.k,palette:target('palette'),dom:target('dom'),graph:target('graph-helpers'),
      ...(last?shift(last,state,anchor):{})};
    last=state;
  }
  assert.equal(summaries.closer.medianWithoutCamera,0);
  assert.equal(summaries.together.medianWithoutCamera,0);
  fs.writeFileSync(join(out,'trip.json'), JSON.stringify(summaries,null,2)+'\n');
  console.log(summaries);
}
module.exports={trip};
