// Publish three Explorer questions and a colleague's reply beside the five frozen comparisons.
const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const { join, resolve } = require('node:path')
const { tmpdir } = require('node:os')
const { copyFixture } = require(resolve('scripts/oracle/fixture.ts'))
const out = resolve(process.argv[2] || 'dist/Branches')
const trials = [
  ['Balance', 'Which route returns the balance?'],
  ['Together', 'What does each file need from Web.config?'],
  ['Payments', 'What disappears when you follow one branch at a time?'],
  ['Worker', 'What happens if a browser can’t start a worker?'],
  ['Reply', 'What did the second reader send back?']
]
for (const [file] of trials) fs.accessSync(join(out, file + '.html'))
const run = (command, ...args) => execFileSync(process.execPath, [
  '--import', 'tsx', 'scripts/live-documentation/' + command + '.ts', ...args
], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim()
const estate = copyFixture('tests/integration/programs/csharp/estate', 'payment-files-')
const work = fs.mkdtempSync(join(tmpdir(), 'share-views-'))
const entries = []
try {
  const example = join(work, 'payments.fpk')
  run('generate', '--workspace', estate, '--stored-form', example, '--no-cache')
  function snapshot(name, workspace, scan) {
    const project = ['--workspace', workspace, '--from-stored-form', scan]
    run('visualize-static', ...project, '--read-only', '--single-file', join(out, name + '.html'),
      '--history', 'none', '--board', 'board.md')
    return (title, ...args) => {
      const { address, state } = JSON.parse(run('link', ...project, '--json', ...args))
      console.log(title, JSON.stringify(state))
      // URLSearchParams on the receiving side must see a literal plus, never a space.
      entries.push([name + '.html?' + new URLSearchParams({ s: address.split('?s=')[1] }), title])
    }
  }
  const payments = snapshot('Estate', estate, example)
  payments('Is the balance saved with the payment?', '--open', 'PaymentService/Data', '--layout', 'flow',
    '--show-symbols', 'all', 'PaymentService/Data/PostPaymentRow.cs',
    '--show-symbols', 'all', 'PaymentService/Data/Payment.cs')
  payments('Why are there two App.config files in a row?', '--pin', 'Portal/Scripts/portal.js',
    '--to', 'Database/Oracle/CENTRAL.ACCOUNT.sql', '--step', '8', '--show-symbols', 'all', 'Hub/App.config')
  const code = snapshot('Repository', '.', resolve('.live-documentation/scan.fpk'))
  code('Which reader does the timeline depend on?', '--pin', 'packages/explorer/src/client/history/history-control.ts',
    '--to', 'packages/stored-form/src/historyPack.ts#HistoryPackReader', '--without-tuning')
  const { address } = JSON.parse(fs.readFileSync(join(__dirname, 'support.jsonl'), 'utf8').split('\n')[2])
  if (!/^Estate\.html\?s=[a-zA-Z0-9%$+-]+$/.test(address)) throw Error('Expected a local estate view')
  entries.push([address, 'Do Production and Staging point to the same place?'])
} finally {
  fs.rmSync(work, { recursive: true })
  fs.rmSync(estate, { recursive: true })
}
const links = list => list.map(([url, text]) => '<a href="' + url + '">' + text + '</a>').join('\n')
fs.writeFileSync(join(out, 'Start.html'), `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>Live Documentation · Follow a connection</title>
<style>
:root{color-scheme:light dark;font:16px/1.45 system-ui}body{max-width:34rem;margin:6vh auto;padding:0 1rem}
h1,h2{margin:1.85em .45em .45em;font-size:1rem;font-weight:600}
a{display:block;padding:.7em .4em;border-bottom:1px solid color-mix(in srgb,currentColor 20%,transparent);color:inherit;font-size:1.14rem;text-decoration:none}
a:hover,a:focus-visible{background:color-mix(in srgb,currentColor 8%,transparent);text-decoration:underline}
</style>
<main><h1>Explorer</h1>
${links(entries)}
<h2>Experiments with branching paths</h2>
${links(trials.map(([file, text]) => [file + '.html', text]))}</main></html>
`)
