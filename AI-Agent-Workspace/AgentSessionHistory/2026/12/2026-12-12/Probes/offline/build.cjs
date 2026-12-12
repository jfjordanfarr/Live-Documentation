/** Recreate the six local links on the original three projects. Needs a checkout of BugNET and a fresh repository scan. */
const fs = require("node:fs")
const path = require("node:path")
const os = require("node:os")
const { execFileSync } = require("node:child_process")
const { copyFixture } = require(process.cwd() + "/scripts/oracle/fixture.ts")
const read = file => fs.readFileSync(path.join(__dirname, file), "utf8").trim()
const q = {
  ...require("./board-views.json"),
  pin: read("../seeing-families/manifest-view.txt"),
  folders: read("../seeing-families/settling/views.txt").split(/\r?\n/).filter(row => row.startsWith("ld:"))[2],
  mute: read("../notifications/issue-view.txt")
}
const output = path.resolve(process.argv[2] || "dist")
const bugnet = path.resolve(process.argv[3] || path.join(os.homedir(), ".cache/live-documentation/real-repositories/bugnet"))
const commit = execFileSync("git", ["-C", bugnet, "rev-parse", "HEAD"], { encoding: "utf8" }).trim()
if (commit !== "cfab4aeacc7224425db86f0e1f94cf24e22acf2a") throw Error("Choose the BugNET checkout used for the December 12 visits.")
const run = (cmd, ...args) => execFileSync(process.execPath, [
  "--import", "tsx", "scripts/live-documentation/" + cmd + ".ts", ...args
], { stdio: "inherit" })
const estate = copyFixture("tests/integration/programs/csharp/estate", "payments-example-")
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "offline-views-"))
try {
  fs.mkdirSync(output, { recursive: true })
  for (const [name, folder] of [["Live-Documentation", "."], ["Payments", estate], ["BugNET", bugnet]]) {
    const scan = path.join(scratch, name + ".fpk")
    if (folder === ".") fs.copyFileSync(".live-documentation/scan.fpk", scan)
    else run("generate", "--workspace", folder, "--stored-form", scan, "--no-cache",
      // The original BugNET trial used its leave-out list even for tracked files.
      ...(folder === bugnet ? ["--leave-out", path.join(folder, ".gitignore")] : []))
    run("visualize-static", "--workspace", folder, "--from-stored-form", scan,
      "--read-only", "--single-file", path.join(output, name + ".html"), "--history", "none",
      ...(folder === bugnet ? [] : ["--board", "board.md"]))
  }
} finally {
  fs.rmSync(estate, { recursive: true })
  fs.rmSync(scratch, { recursive: true })
}
const url = (name, key) => name + ".html?" + new URLSearchParams({ s: q[key].slice(3) })
const entries=[
 ['Live-Documentation','Live-Documentation','What does the browser download?'],
 ['Payments','Payments','Which routes does Gateway offer?'],
 ['Payments','address','Where does Gateway find Hub?'],
 ['Live-Documentation','pin','Which programs connect to the manifest?'],
 ['Live-Documentation','folders','Which language has a different pattern?'],
 ['BugNET','mute','Which subscriptions feed one issue lookup?']
]
for(const [name,key] of entries)if(!q[key]?.startsWith('ld:'))throw Error(key)
const rows=entries.map(([name,key,label])=>'<a href="'+url(name,key)+'"><small>'+name.replace('-',' ')+'</small>'+label+'</a>').join('\n')
fs.writeFileSync(path.join(output, 'Start.html'),`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>Live Documentation</title>
<style>
:root{color-scheme:light dark;font:16px/1.4 system-ui}body{max-width:34rem;margin:6vh auto;padding:0 1rem}
a{display:block;padding:.86em .5em;border-bottom:1px solid color-mix(in srgb,currentColor 20%,transparent);color:inherit;font-size:1.15em;text-decoration:none}
a:hover,a:focus-visible{background:color-mix(in srgb,currentColor 8%,transparent);text-decoration:underline}
small{font-size:.75em;opacity:.8;display:block}
</style><main>${rows}</main></html>\n`)
