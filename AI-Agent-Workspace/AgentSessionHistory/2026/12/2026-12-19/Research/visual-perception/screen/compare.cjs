/** Keep the original set of names fixed and let a reviewer inspect the exact text contributing to each count. */
const fs=require('node:fs'), assert=require('node:assert/strict'), {join}=require('node:path');
const out=process.argv[2];
const cases=['start-18','one-18','two-18','flow-18','start-19','one-19','two-19','flow-19','walk','home','gateway'];
const load=name=>JSON.parse(fs.readFileSync(join(out,name+'.json'),'utf8'));
const data=Object.fromEntries(cases.map(name=>[name,load(name)]));
const names=name=>data[name].cards.map(c=>c.path).sort();
for (const state of ['start','one','two','flow']) assert.deepEqual(names(state+'-18'),names(state+'-19'));
assert.deepEqual(names('two-19'),names('walk'));
assert.deepEqual(names('start-19'),names('home'));
const initial=names('start-19');
const columns=['full','partial','ambiguous','absent','unknown'];
const counts=cards=>columns.map(s=>cards.filter(c=>c.status===s).length);
const totals=[['view','scale','files',...columns,'any row','row boxes','Internals','uncertain rows',
  'discarded pixels',...columns.map(c=>'initial 27 '+c)]];
const titles=[['view','path','status','evidence','matches','source','title x y w h','peak RGB change','glyph heights']];
for(const [name,{k,cards,rows,rejected}] of Object.entries(data)){
  const common=cards.filter(c=>initial.includes(c.path));
  if(name!=='gateway') assert.equal(common.length,27);
  assert.equal(rows.distinct,rows.slots);
  totals.push([name,k,cards.length,...counts(cards),rows.any,rows.slots,rows.internals,rows.unknown,rejected,
    ...(common.length?counts(common):columns.map(() => '-'))]);
  if(!['walk','gateway','one-19','flow-19','two-19'].includes(name)) continue;
  for(const c of cards) titles.push([name,c.path,c.status,c.issue||c.ink,c.possible||'',c.kind,c.at?.join(' '),c.maxChange,
    c.heights?.join(' ')]);
}
for(const [name,rows] of Object.entries({totals,titles}))
  fs.writeFileSync(join(out,name+'.tsv'),rows.map(r=>r.map(value=>value??'-').join('\t')).join('\n')+'\n');
