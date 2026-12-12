// Count one-file ways around a step, including multiple ways through the very same file.
import { readFileSync } from 'node:fs'
import { routeBetween } from '../../../../../../../packages/engine/src/live-docs/pathfind.ts'

const { graph } = JSON.parse(readFileSync(process.argv[2] || 'dist/explorer/explorer-data.json', 'utf8'))
const { files } = graph
const start = 'packages/explorer/src/client/index.ts'
let reachable = 0, withChoice = 0, single = 0, ambiguous = 0
let example
for (const to of Object.keys(files)) {
  if (to === start) continue
  const { steps } = routeBetween(graph, { codePath: start }, { codePath: to }, 'outbound')
  if (!steps.length) continue
  ++reachable
  const path = steps.map(step => step.codePath)
  const choices = []
  for (let i = 0; i < path.length - 1; i++) {
    for (const via of files[path[i]].outbound) {
      if (path.includes(via)) continue
      for (const end of path.slice(i + 1, i + 3)) {
        if (files[via]?.outbound.includes(end)) choices.push([path[i], via, end])
      }
    }
  }
  if (!choices.length) continue
  ++withChoice
  if (choices.length === 1) ++single
  const byFile = Object.groupBy(choices, choice => choice[1])
  if (Object.values(byFile).some(group => group.length > 1)) ++ambiguous
  if (to === 'packages/engine/src/config/liveDocumentationConfig.ts') {
    example = {path, alternatives: byFile['packages/explorer/src/client/reference.ts']}
  }
}
console.log(JSON.stringify({files: Object.keys(files).length, start, reachable, withChoice, single, ambiguous, example}, null, 2))
