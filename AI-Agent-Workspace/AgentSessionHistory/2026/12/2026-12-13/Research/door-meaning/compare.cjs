// Hold the route names and the 38-file scan still. Vary only the board an author gives the Explorer.
const { resolve, join } = require('node:path')
const { execFileSync } = require('node:child_process')
const { readFileSync, writeFileSync, rmSync, mkdirSync } = require('node:fs')
const assert = require('node:assert/strict')
const { copyFixture } = require(resolve('scripts/oracle/fixture.ts'))
const { readStoredFormGraph } = require(resolve('scripts/live-documentation/storedFormCli.ts'))
const { parseBoard, renderBoard, lintBoard } = require(resolve('packages/engine/src/live-docs/board.ts'))
const { deriveBoardGraph } = require(resolve('packages/engine/src/live-docs/boardGraph.ts'))
const { buildWorldModel } = require(resolve('packages/explorer/src/client/views/worldMap/model.ts'))

const out = resolve(process.argv[2])
mkdirSync(out, {recursive: true})

async function compare(root) {
  const file = join(root, 'board.md')
  const pack = join(out, 'estate.fpk')
  const run = (command, ...args) => execFileSync('npm', ['run', '-s', 'live-documentation:' + command, '--', '--workspace', root, ...args], {stdio: ['ignore', 'ignore', 'inherit']})
  run('generate', '--stored-form', pack, '--no-cache')
  const {graph} = await readStoredFormGraph(pack)
  assert.equal(Object.keys(graph.files).length, 38)
  const original = parseBoard(readFileSync(file, 'utf8'))
  const routes = ['GET api/payments/{paymentId}', 'POST api/payments']
  const portal = b => b.things.find(t => t.name === 'portal')
  const access = over => ({from: 'client', to: 'portal', over})
  const variants = {
    Scanned: [],
    Declared: [],
    Both: [],
    One: [{...access('HTTPS'), door: routes[0]}],
    Two: routes.map(door => ({...access('HTTPS'), door})),
    General: [access('HTTPS')],
    Parallel: [access('HTTPS'), access('SFTP')],
    Reversed: [access('SFTP'), access('HTTPS')]
  }
  console.log('case\tportal files\tboard offers\toffers with file\tauthored client links\tjoined client links\tnamed targets\tvia\tissues')
  for (const [key, connections] of Object.entries(variants)) {
    const b = structuredClone(original)
    b.things.push({name:'client',kind:'web',holds:[],serves:[]})
    b.layout.push({name:'client',x:-3,y:1})
    if (key !== 'Scanned') portal(b).serves = routes.map(name => ({name, kind:'route'}))
    if (key === 'Declared') delete portal(b).from
    b.connections.push(...connections)
    const text = renderBoard(b)
    const board = parseBoard(text)
    assert.deepEqual(lintBoard(board), [])
    assert.deepEqual(board.connections.filter(c => c.from === 'client').map(c => c.over), connections.map(c => c.over))
    const joined = deriveBoardGraph(board, graph, 'board.md')
    const piece = joined.things.find(t => t.thing.name === 'portal')
    assert.deepEqual(piece.doors.map(d => d.name).sort(), routes)
    const model = buildWorldModel(board, joined, graph)
    const roads = model.roads.filter(r => r.from === 'client')
    console.log([key, piece.files.length, piece.doors.length, piece.doors.filter(d => d.file).length, connections.length,
      roads.length, roads.filter(r => r.door).length, roads.map(r => r.over).join(',') || '-', model.issues.length].join('\t'))
    writeFileSync(file, text)
    writeFileSync(join(out,key + '.md'),text)
    run('visualize', '--from-stored-form', pack, '--single-file', join(out, key + '.html'), '--history', 'none', '--read-only', '--board', 'board.md')
  }
}
const root = copyFixture('tests/integration/programs/csharp/estate', 'doors-')
compare(root).finally(() => rmSync(root, {recursive:true}))
