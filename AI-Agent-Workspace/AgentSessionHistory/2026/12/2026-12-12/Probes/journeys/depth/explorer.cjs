// Put the native switch and the guided lighting trials on the same Payments scan, all usable from disk.
const {resolve, join}=require("node:path"), fs=require("node:fs")
const {pathAddress}=require(resolve("tests/e2e/search-bar.ts"))
const {buildScannerHtml}=require(resolve("packages/explorer/src/shared/scannerBuilder.ts"))
const earlier="dist/Branches/Estate.html"
const folder=resolve(process.argv[2]||"dist/Sky")
const a="Portal/Controllers/PaymentsController.cs", b="Portal/Services/GatewayClient.cs", c="Gateway/Controllers/PaymentsController.cs"
const pair=pathAddress("",a,{kind:"file",nodeId:c},a,{pathStep:{index:1,nodeId:b}})
const gateway=pathAddress("",c,{kind:"file",nodeId:"Gateway/Wcf/HubProxy.cs"})
async function build(){
  fs.mkdirSync(folder,{recursive:true})
  fs.copyFileSync(earlier,join(folder,"Earlier.html"))
  const {savedScan}=require('../build.cjs')
  await buildScannerHtml({outputFile:join(folder,"Explorer.html"),readOnly:true,embedScan:savedScan(earlier)})
  if(process.argv[3])await buildScannerHtml({outputFile:resolve(process.argv[3]),readOnly:true,embedScan:savedScan("dist/Branches/Repository.html")})
  fs.writeFileSync(join(folder,"Start.html"),`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>Live Documentation · Payments</title>
<style>
:root{color-scheme:light dark;font:16px/1.5 system-ui}body{max-width:35rem;margin:6vh auto;padding:0 1rem}
h1,h2{margin:2em 0 .5em;font-size:1.22rem;font-weight:600}p{margin:.4rem 0 1rem}
nav{display:flex;gap:.5rem;flex-wrap:wrap}
a{padding:.65em .9em;border:1px solid color-mix(in srgb,currentColor 30%,transparent);border-radius:.45em;color:inherit;text-underline-offset:.22em}
a:hover,a:focus-visible{background:color-mix(in srgb,currentColor 9%,transparent)}
</style>
<main>
<h1>Who receives the payment next?</h1>
<p>In this experiment choose <b>Where does a payment go?</b> Advance from <b>3 / 23</b> and watch the light on the two controllers. At <b>20 / 23</b> follow the reply.</p>
<nav aria-label="Guided experiment"><a href="Sun.html">Sunlight</a><a href="Moon.html">Moonlight</a><a href="Light.webm">Watch both</a></nav>
<h2>Which files stay together?</h2>
<p>In the Explorer, switch to <b>3D</b> and back to <b>2D</b>. Follow the two wires on either side of <b>GatewayClient.cs</b>.</p>
<nav aria-label="Compare the same three files"><a href="Explorer.html${pair}">Explorer</a><a href="Earlier.html${pair}">Earlier transition</a></nav>
<h2>What does Gateway use next?</h2>
<p><a style="display:inline-block" href="Explorer.html${gateway}">Follow the controller to HubProxy.cs</a></p>
</main></html>\n`)
}
build().catch(e=>{console.error(e);process.exitCode=1})
