// Link to the actual saved views so a recipient can compare what one shared pin means on each copy.
const {readFileSync,writeFileSync,mkdirSync,copyFileSync} = require('node:fs')
const {join} = require('node:path')
const [old, repaired, out] = process.argv.slice(2)
mkdirSync(out,{recursive:true})
for(const name of ['Parallel','Reversed','Choices']){
  for (const ext of ['html','md']) copyFileSync(join(repaired,name+'.'+ext),join(out,name+'.'+ext))
}
const pin = (name,target,label) => {
  const query = readFileSync(join(repaired,name+'.link'),'utf8').trim()
  if (!/^\?s=[A-Za-z0-9+_-]+$/.test(query)) throw Error(name)
  return '<a href="'+target+'.html'+query+'" aria-label="'+label+' · '+name+' · '+target+'">'+label+'</a>'
}
const row = (name,label) => '<tr><th scope="row">'+label+'</th><td>'+pin(name,'Parallel','Open')+'</td><td>'+pin(name,'Reversed','Open')+'</td></tr>'
const before=readFileSync(join(old,'Parallel.jpg')).toString('base64')
const after=readFileSync(join(repaired,'portal-1366.jpg')).toString('base64')
writeFileSync(join(out,'Start.html'),`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Client to Portal · Payments</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#17181a;color:#e9ebee;font:16px/1.45 system-ui}
main{max-width:48rem;width:92%;margin:clamp(1rem,5vh,4rem) auto 2rem}
h1{font-size:1.5rem;margin:0}
p{color:#bcc3cd;margin:.5rem 0 1.1rem}
h2{font-size:1.12rem;margin:1.5rem 0 .5rem}
section{display:flex;gap:1rem;flex-wrap:wrap}
figure{margin:0;flex:1;min-width:min(16rem,100%)}
figcaption{margin-top:.4rem;font-weight:600}
.crop{position:relative;overflow:hidden;aspect-ratio:2.16;border-radius:5px}
img{width:337%;display:block;position:absolute;bottom:-74%;left:-65%}
figure:first-child .crop{clip-path:inset(0 0 14% round 5px)}
table{width:100%;border-collapse:collapse}
th{text-align:left;font-weight:500}
thead{color:#b0b9c2;font-size:.94rem}
td,th{padding:.35rem .5rem .35rem 0;border-bottom:1px solid #363c43}
a{color:#9ed5ff;text-underline-offset:3px}
a:hover,a:focus-visible{color:white}
td a{display:inline-block;min-height:36px;padding:6px 0}
@media(max-width:600px){main{max-width:25rem}h1{font-size:1.25rem}thead{font-size:14px}section{gap:.7rem}}
</style>
<main><h1>Client to Portal</h1>
<p>The author named two ways to reach Portal. Both use the same spot on the wall.</p>
<section><figure><div class="crop"><img src="data:image/jpeg;base64,${before}" alt="Only SFTP survived."></div><figcaption>Before</figcaption></figure><figure><div class="crop"><img src="data:image/jpeg;base64,${after}" alt="HTTPS and SFTP both appear."></div><figcaption>After</figcaption></figure></section>
<h2>Open the same pin on two boards</h2>
<p>Only the order of the two declarations changes. The selected connection should stay the same.</p>
<table><thead><tr><th scope="col">Pin</th><th scope="col">HTTPS first</th><th scope="col">SFTP first</th></tr></thead><tbody>
${row('client','Client')}${row('HTTPS','HTTPS')}${row('SFTP','SFTP')}
</tbody></table>
<h2>More than one kind of connection</h2>
<p>${pin('choices','Choices','Compare seven declarations')} or ${pin('boundary','Choices','inspect a regional crossing')} on the same payment map.</p>
</main></html>`)
