// Recreate the offline trials and the reply, leaving the checkout and the six original examples alone.
const fs = require('node:fs')
const { execFileSync } = require('node:child_process')
const { join, resolve } = require('node:path')
const assert = require('node:assert/strict')
const opening = require('./opening.json')

async function build() {
  const input = resolve(process.argv[2] || 'dist')
  const output = resolve(process.argv[3] || join(input, 'Branches'))
  assert.notEqual(input, output)
  const revision = '3c1d3492ba3e1ffc805783f40f8866effc5f88d7'
  fs.mkdirSync('AI-Agent-Workspace/tmp', {recursive: true})
  const scratch = fs.mkdtempSync(resolve('AI-Agent-Workspace/tmp/branches-'))
  try {
    const archive = execFileSync('git', ['archive', revision, 'tsconfig.base.json',
      ...['engine', 'explorer', 'stored-form'].flatMap(package => ['src', 'package.json'].map(file => join('packages', package, file)))],
      { maxBuffer: 32 * 1024 * 1024 })
    execFileSync('tar', ['-xf', '-'], { cwd: scratch, input: archive })
    execFileSync('patch', ['-p1', '-i', join(__dirname, 'study.patch')], { cwd: scratch })
    const { buildScannerHtml } = require(join(scratch, 'packages/explorer/src/shared/scannerBuilder.ts'))
    fs.mkdirSync(output, { recursive: true })
    for (const [name, original] of [['Payments', 'Payments'], ['Worker', 'Live-Documentation']]) {
      const source = fs.readFileSync(join(input, original + '.html'), 'utf8')
      const block = id => source.match(new RegExp('id="live-docs-' + id + '"[^>]*>([^<]+)'))[1]
      const meta = JSON.parse(block('scan-meta'))
      delete meta.source
      const bytes = Buffer.from(block('stored-scan'), 'base64')
      const outputFile = join(output, name + '.html')
      await buildScannerHtml({outputFile, readOnly: true, embedScan: {bytes, meta}})
      const html = fs.readFileSync(outputFile, 'utf8')
      const at = code => {
        assert.match(code, /^[a-zA-Z0-9$+-]+$/)
        return html.replace('</head>', () => '<meta name="opening" content="' + code + '"></head>')
      }
      fs.writeFileSync(outputFile, at(opening[name]))
      if (name === 'Payments') {
        const together = at(opening[name]).replace('</head>', '<meta name="together"></head>')
        fs.writeFileSync(join(output, 'Together.html'), together)
        fs.writeFileSync(join(output, 'Balance.html'), at(opening.Balance).replace('</head>', '<meta name="together"></head>'))
      } else {
        const reply = JSON.parse(fs.readFileSync(join(__dirname, 'second-reader.jsonl'), 'utf8').split('\n')[6])
        fs.writeFileSync(join(output, 'Reply.html'), at(new URLSearchParams(reply.address.split('?')[1]).get('s')))
      }
    }
  } finally {
    fs.rmSync(scratch, {recursive: true})
  }
}
build().catch(e => { console.error(e); process.exitCode = 1 })
