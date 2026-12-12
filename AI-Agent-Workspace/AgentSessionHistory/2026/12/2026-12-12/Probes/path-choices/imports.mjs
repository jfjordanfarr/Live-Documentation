// Compare the repository's scanned file links with TypeScript's resolution of its written package names.
// Run at the root after building dist/explorer from the same checkout. Add --details for every discrepancy.
import { readFileSync } from "node:fs"
import { dirname, relative, resolve, sep } from "node:path"
import ts from "typescript"

const { graph: { files } } = JSON.parse(readFileSync("dist/explorer/explorer-data.json", "utf8"))
const prefix = "@live-documentation/"
const projects = new Map()
const rows = []
const local = name => relative(".", name).split(sep).join("/")

for (const [source, file] of Object.entries(files)) {
  if (!/\.[mc]?tsx?$/.test(source)) continue
  const text = readFileSync(source, "utf8")
  if (!text.includes(prefix)) continue
  const filename = resolve(source)
  const config = ts.findConfigFile(dirname(filename), ts.sys.fileExists)
  if (!config) throw Error(`No tsconfig for ${source}`)
  if (!projects.has(config)) {
    const fail = diagnostic => { throw Error(`${config}: ${ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n")}`) }
    const parsed = ts.getParsedCommandLineOfConfigFile(config, {}, { ...ts.sys, onUnRecoverableConfigFileDiagnostic: fail })
    if (parsed.errors.length) fail(parsed.errors[0])
    projects.set(config, parsed.options)
  }
  const options = projects.get(config)
  const tree = ts.createSourceFile(filename, text, {
    languageVersion: ts.ScriptTarget.Latest,
    impliedNodeFormat: ts.getImpliedNodeFormatForFile(filename, undefined, ts.sys, options)
  }, true)
  const seen = new Set()
  for (const statement of tree.statements) {
    if (!ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement)) continue
    const specifier = statement.moduleSpecifier
    if (!specifier || !ts.isStringLiteral(specifier) || !specifier.text.startsWith(prefix) || seen.has(specifier.text)) continue
    const name = specifier.text
    seen.add(name)
    const mode = ts.getModeForUsageLocation(tree, specifier, options)
    const { resolvedModule } = ts.resolveModuleName(name, filename, options, ts.sys, undefined, undefined, mode)
    const target = resolvedModule && local(resolvedModule.resolvedFileName)
    const status = !target ? "unresolved by TypeScript" : !files[target] ? "target outside scan" :
      file.edges.some(edge => edge.to === target) ? "target linked" :
      file.edges.some(edge => !edge.to && edge.label === name) ? "name only" : "no matching link"
    rows.push({ source, config: local(config), name, target, status })
  }
}

const counts = (values, key) => Object.fromEntries(
  Object.entries(Object.groupBy(values, key)).map(([k, v]) => [k, v.length])
)
const missing = rows.filter(row => row.status !== "target linked")
console.log(JSON.stringify({
  typescript: ts.version, scanFiles: Object.keys(files).length, projects: new Set(rows.map(row => row.config)).size,
  distinctFileAndNamePairs: rows.length, outcomes: counts(rows, row => row.status),
  affectedFiles: new Set(missing.map(row => row.source)).size, byName: counts(missing, row => row.name),
  ...(process.argv.includes("--details") ? { missing } : {})
}, null, 2))
