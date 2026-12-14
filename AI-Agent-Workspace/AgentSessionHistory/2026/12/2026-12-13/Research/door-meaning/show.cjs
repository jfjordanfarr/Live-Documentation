// Put the real Portal captures in register. Only the reader's explicit choice changes the picture.
const {readFileSync,writeFileSync,mkdirSync} = require('node:fs')
const {join} = require('node:path')
const out = process.argv[2]
mkdirSync(out,{recursive:true})
const choices = [
  ['Declared','Author','No folder attached. Portal lists two routes. Both appear on the wall.'],
  ['Both','Add source','Same two declarations. The panel now names their methods. Both squares disappear.'],
  ['Scanned','Scan alone','Same two routes with no declarations. The panel still lists both.'],
  ['General','HTTPS','The client names Portal as a whole. The square says “from client”.'],
  ['One','GET','The client names the lookup route. The square now belongs to GET.'],
  ['Two','GET + POST','Two named destinations on Portal share one departure on the client.']
]
const options = choices.map(([id,title,caption],i) =>
  `<input type="radio" name="mode" id="${id}" ${i===0?'checked':''}><label for="${id}">${title}</label>` +
  `<figure><a href="${id}.html?view=world"><img src="data:image/jpeg;base64,${readFileSync(join(__dirname,id+'.jpg')).toString('base64')}" width="1366" height="768" alt="${caption}"></a>` +
  `<figcaption>${caption} <a href="${id}.html?view=world">Open board ↗</a></figcaption></figure>`).join('\n')
writeFileSync(join(out,'Start.html'),`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>What counts as a door? · Payments</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#161719;color:#e9edf0;font:16px/1.4 system-ui}
main{width:min(96%,1366px,calc((100dvh - 172px)*1.778));min-width:min(96%,620px);margin:1rem auto}
h1{margin:0 0 .7rem;font-size:1.18rem;font-weight:600}
section{display:flex;gap:.4rem;align-items:center;flex-wrap:wrap}
input{position:absolute;width:1px;height:1px;opacity:0}
label{cursor:pointer;padding:8px 12px;background:#282b30;border-radius:6px}
label:hover{background:#343941}input:checked+label{background:#d7e3ec;color:#19252e}
input:focus-visible+label{outline:2px solid #8ad5fa;outline-offset:2px}
figure{display:none;order:2;width:100%;margin:4px 0 0}
input:checked+label+figure{display:flex;flex-direction:column-reverse}
img{display:block;width:100%;height:auto;border-radius:5px}
figcaption{display:flex;min-height:3.5rem;gap:1rem;justify-content:space-between;align-items:center}
a{color:#97d9fc;white-space:nowrap}
@media(max-width:850px){
figure>a{display:block;overflow:hidden;aspect-ratio:1.55;border-radius:5px}
img{width:351%;transform:translate(-29.65%,-10.1%)}
}
@media(max-width:640px){label{font-size:14px;padding:8px}figcaption{display:block;min-height:6rem;font-size:15px}figcaption a{display:block;margin:.3rem 0}}
</style>
<main><h1>Portal · Two routes</h1><section aria-label="Board evidence">${options}</section></main></html>`)
for (const [name] of choices) {
  for (const ext of ['html','md']) {
    const base = name + '.' + ext
    writeFileSync(join(out,base),readFileSync(join(process.argv[3],base)))
  }
}
