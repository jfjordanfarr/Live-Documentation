/** Locate painted filename and row characters by suppressing selected text, without moving it. */
const { PNG } = require('playwright-core/lib/utilsBundle');

// Collect ground truth and ranges separately. A box earns no credit until a pixel changes.
function measure() {
  const $ = (selector, parent=document) => Array.from(parent.querySelectorAll(selector));
  const box = el => {
    const {x,y,width,height} = el.getBoundingClientRect();
    return [x,y,width,height].map(n => +n.toFixed(2));
  };
  const [x,y,w,h] = box(document.querySelector('#view-map'));
  const within = ([a,b,c,d]) => c>0 && d>0 && a<x+w && b<y+h && a+c>x && b+d>y;
  const {a:k,e,f} = new DOMMatrix(getComputedStyle(document.querySelector('#map-viewport')).transform);
  const cards = $('.node-card').map(el => ({
    id:el.dataset.id, path:el.querySelector('.local-file-name').getAttribute('aria-label'), rect:box(el)
  }));
  const onScreen = cards.filter(c => within(c.rect));
  const ranges = window.inkRanges = [];
  const segmenter = new Intl.Segmenter('en',{granularity:'grapheme'});
  const labels = [];
  const style = document.createElement('style');
  style.textContent = `::highlight(ink){color:transparent;background-color:transparent;text-shadow:none}
    .node-card .local-schematic-name::before{content:none!important}`;
  document.head.append(style);
  const generated = $('.node-card .local-schematic-name:not([hidden])');
  for (const el of generated) el.append(document.createTextNode(el.dataset.name));
  window.resetInk = () => {
    CSS.highlights.delete('ink');
    for (const el of generated) el.lastChild.remove();
    style.remove();
    delete window.inkRanges;
  };
  function register(el, id, kind) {
    const rect = box(el);
    if (!within(rect)) return;
    const chars = [];
    const clear = getComputedStyle(el).color==='rgba(0, 0, 0, 0)';
    const nodes = document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    for (let n=nodes.nextNode(); n; n=nodes.nextNode()) {
      for (const {segment,index} of segmenter.segment(n.data)) {
        if (/^[\s\u200b]+$/u.test(segment)) continue;
        const r = document.createRange();
        r.setStart(n,index);
        r.setEnd(n,index+segment.length);
        ranges.push({r,i:clear ? -2 : chars.length});
        chars.push({text:segment,rect:box(r)});
      }
    }
    labels.push({id,kind,rect,chars,clear,symbol:el.closest('.symbol-row')?.dataset.symbol});
  }
  for (const el of $('.node-card')) {
    if (!within(box(el))) continue;
    for (const [kind, selector] of Object.entries({title:'.local-file-name-text', tile:'.local-schematic-name', row:'.symbol-label-text'}))
      for (const label of $(selector,el)) register(label,el.dataset.id,kind);
  }
  for (const el of $('.local-pin-pill:not([hidden])')) {
    const name = el.querySelector('.local-pin-pill__name');
    if (name) register(name,el.dataset.nodeId,el.dataset.internal ? 'internal' : 'outside');
  }
  return {k,e,f,mounted:cards.length, cards:onScreen,labels,count:Math.max(0,...labels.map(l=>l.clear ? 0 : l.chars.length))};
}
const inside = ([x,y,w,h],px,py) => px>=x-1 && py>=y-1 && px<x+w+1 && py<y+h+1;
const changed = (a,b,i) => a[i]!==b[i] || a[i+1]!==b[i+1] || a[i+2]!==b[i+2];
const clean = text => text.replace(/[\s\u200b]/gu,'');

async function readInk(page, path) {
  await page.evaluate(()=>document.getAnimations().forEach(a=>a.pause()));
  const snap = async file => PNG.sync.read(await page.screenshot({path:file}));
  const {data:before,width} = await snap(path+'.png');
  const {cards,labels,k,e,f,mounted,count} = await page.evaluate(measure);
  const capture = async (index,name) => {
    await page.evaluate(position => {
      const ranges = window.inkRanges.filter(({i})=>i!==position).map(({r})=>r);
      CSS.highlights.set('ink',new Highlight(...ranges));
    },index);
    return (await snap(name)).data;
  };
  const original=(await snap()).data;
  const blank=await capture(-1,path+'-masked.png');
  const transparent=await capture(-2);
  const pixels=[];
  const intersect=(x,y) => labels.filter(l=>inside(l.rect,x,y));
  for (let i=0; i<original.length; i+=4) {
    const x=i/4%width,y=Math.floor(i/4/width);
    if (changed(before,original,i)) for(const l of intersect(x,y)) l.uncertain='substitution';
    if (changed(original,blank,i)) pixels.push({i,x,y,labels:intersect(x,y)});
  }

  // Unmask the nth grapheme in each label, requiring its original RGB exactly.
  // Ignore pixels shared by overlapping labels, and never infer letters from the browser's ellipsis.
  for (let n=0;n<count && pixels.length;n++) {
    const image=await capture(n);
    for (const p of pixels) {
      if (changed(image,original,p.i)) continue;
      const matches=p.labels.filter(l=>!l.clear && l.chars[n] && inside(l.chars[n].rect,p.x,p.y));
      if(matches.length===1) (p.matches??=[]).push([matches[0],n]);
    }
  }
  await page.evaluate(()=>window.resetInk());
  const after=(await snap()).data;
  let rejected=0;
  for(const {i,y,matches,labels} of pixels) {
    // Rerasterising can change a card's rounded corners. Require stable pixels with a
    // unique responding position and no response to already-transparent text.
    if (matches?.length!==1 || changed(before,after,i) || changed(blank,transparent,i)) {
      rejected++;
      if (!changed(before,after,i) && changed(blank,transparent,i) && !changed(original,transparent,i))
        for (const l of labels) if (l.clear) l.uncertain='transparency';
      continue;
    }
    const [[l,n]]=matches, c=l.chars[n];
    c.top=Math.min(c.top??Infinity,y);
    c.bottom=Math.max(c.bottom??0,y);
    l.maxChange=Math.max(l.maxChange||0,...[0,1,2].map(j=>Math.abs(original[i+j]-blank[i+j])));
  }
  for (const l of labels) {
    const painted=l.chars.filter(c=>{
      if(c.top==null) return false;
      const midY=c.rect[1]+c.rect[3]/2;
      return midY>=l.rect[1] && midY<=l.rect[1]+l.rect[3];
    });
    l.ink=painted.map(c=>c.text).join('');
    l.full=painted.length>0 && painted.length===l.chars.length;
    l.heights=l.chars.map(c=>c.top==null ? 0 : c.bottom-c.top+1);
    if(painted.some((c,i)=>c!==l.chars[i])) l.uncertain ||= 'gap';
  }
  const rows=labels.filter(l=>l.kind==='row'), files=labels.filter(l=>l.kind!=='row');
  const names=cards.map(c=>clean(c.path.split('/').at(-1)));
  for (const [i,card] of cards.entries()) {
    const sources=files.filter(l=>l.id===card.id);
    const best=sources.sort((a,b)=>b.ink.length-a.ink.length)[0];
    const ink=best?.ink||'';
    const whole=ink===names[i];
    const possible=names.filter(n=>whole ? n===ink : n.startsWith(ink)).length;
    card.status=sources.some(l=>l.uncertain) || !names[i].startsWith(ink) ? 'unknown'
      : !ink ? 'absent' : possible>1 ? 'ambiguous' : whole ? 'full' : 'partial';
    if (card.status==='unknown') card.issue=sources.find(l=>l.uncertain)?.uncertain||'mismatch';
    if (ink) Object.assign(card,{ink,possible,kind:best.kind,at:best.rect,heights:best.heights,maxChange:best.maxChange});
    delete card.id;
  }
  const summary=Object.fromEntries(['full','partial','ambiguous','absent','unknown'].map(s=>[s,cards.filter(c=>c.status===s).length]));
  const internals=rows.filter(l=>l.symbol==='__internals__').length;
  const distinct=new Set(rows.map(l=>JSON.stringify([l.id,l.symbol]))).size;
  return {k,e,f,mounted,summary,rows:{slots:rows.length,internals,distinct,any:rows.filter(l=>l.ink&&!l.uncertain).length,
    full:rows.filter(l=>l.full&&!l.uncertain).length,unknown:rows.filter(l=>l.uncertain).length},rejected,cards};
}
module.exports = {readInk};
