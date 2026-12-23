/** Cases where box counts, full DOM text, or counting only visible competing names would give the wrong answer. */
const assert = require('node:assert/strict');
const {readInk} = require('./ink.cjs');
const {join} = require('node:path');
async function controls(browser,out) {
  const page=await browser.newPage({viewport:{width:400,height:565}});
  const card=(path,style='',content='',extra='')=>
    `<section class="node-card" data-id="${path}"><div class="local-file-name" aria-label="${path}"><span
      class="local-file-name-text" style="${style}">${content||path.split('/').at(-1)}</span></div>${extra}</section>`;
  await page.setContent(`<style>
    section{height:34px;position:relative}
    .local-file-name-text,.local-schematic-name,.symbol-label-text{display:block;font:600 11px sans-serif;
       width:200px;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
    .local-schematic-name::before{content:attr(data-name)}
    .local-schematic-name{position:absolute;top:0}
    .cover{position:absolute;inset:0;background:white}
    .fault::before{content:"wrong.ts"}
    </style><div id="view-map"><div id="map-viewport">
    ${card('one/main.ts')}${card('two/main.ts')}
    ${card('forceGraphReveal.ts','width:74px')}
    ${card('forceGraphRestore.ts','color:transparent')}
    ${card('alone-long-filename.ts','width:74px')}
    ${card('covered.ts','','','<div class="cover"></div>')}
    ${card('tile.ts','color:transparent','','<div class="local-schematic-name" data-name="tile.ts"></div>')}
    ${card('detached.ts','opacity:0')}
    ${card('wrap.ts','white-space:normal','wrap.<br>ts')}
    ${card('row.ts','','','<span class="symbol-label-text">Visible</span>')}
    ${card('norow.ts','','','<span class="symbol-label-text" style="opacity:0">Missing</span>')}
    ${card('fault.ts','color:transparent','','<div class="local-schematic-name" data-name="hidden.ts"></div>')}
    ${card('change.ts','color:transparent','','<div class="local-schematic-name fault" data-name="change.ts"></div>')}
    ${card('clip.ts','white-space:normal;height:17px;line-height:13px','clip.<br>ts')}
    </div><div class="local-pin-pill" data-node-id="detached.ts">
    <span class="local-pin-pill__name">detached.ts</span></div></div>`);
  const {cards,rows}=await readInk(page,join(out,'controls'));
  assert.deepEqual(cards.map(c=>c.status),['ambiguous','ambiguous','ambiguous','absent','partial','absent',
    'full','full','full','full','full','unknown','unknown','partial']);
  assert.equal(cards[2].ink,'forceGraph');
  assert.equal(cards[2].possible,2);
  assert.equal(cards[7].kind,'outside');
  assert.equal(cards[12].issue,'substitution');
  assert.equal(cards[13].ink,'clip.');
  assert.ok(cards[13].heights[5]>0);
  assert.deepEqual(rows,{slots:2,internals:0,distinct:2,any:1,full:1,unknown:0});
  await page.close();
  console.log('Controls passed');
}
module.exports={controls};
