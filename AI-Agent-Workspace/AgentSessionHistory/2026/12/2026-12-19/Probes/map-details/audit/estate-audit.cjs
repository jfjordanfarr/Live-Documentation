// Exercise the same closing-link oracles on an estate sample. Only the link's three files and folder selectors change.
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const root = process.cwd();
const { chromium } = require(path.join(root, "node_modules/playwright"));
const { serve } = require(path.join(root, "scripts/motion-sheet/browser.ts"));
const { browserLaunchOptions } = require(path.join(root, "tests/e2e/browser-launch.ts"));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "estate-closing-"));
const source = path.resolve("scripts/motion-sheet");
const out = path.resolve(process.argv[2]);
const substitutions = [
  ["packages/stored-form/src/storedForm.ts", "Contracts/IPaymentService.cs"],
  ["packages/engine/src/live-docs/export.ts", "PaymentService/PaymentService.cs"],
  ["packages/generator/src/history/headCheck.ts", "Hub/PaymentHub.cs"],
  ['data-directory="packages/stored-form/src"', 'data-directory="Contracts"'],
  ['data-directory="packages/generator/src/history"', 'data-directory="Hub"']
];
async function run() {
  for (const file of ["scenarios.ts", "static-audit.ts"]) {
    let contents = fs.readFileSync(path.join(source, file), "utf8").replace(/from "(\..*?)"/g, (match, rel) =>
      rel === "./scenarios" ? match : "from " + JSON.stringify(path.resolve(source, rel)));
    for (const [before, after] of substitutions) contents = contents.replaceAll(before, after);
    fs.writeFileSync(path.join(tmp, file), contents);
  }
  const { runStaticClosingLinkAudit } = require(path.join(tmp, "static-audit.ts"));
  const browser = await chromium.launch(browserLaunchOptions());
  const site = await serve(path.resolve(process.argv[3] ?? "dist/explorer/samples/estate"));
  try {
    const result = await runStaticClosingLinkAudit(browser, site.origin, out);
    for (const state of result.states) console.log(state.state, state.cameraScale, state.report.summaryLine);
    console.log("Estate", result.totalVerdicts, "checks,", result.failedVerdicts, "failed", result.errors);
    if (!result.passed) process.exitCode = 1;
  } finally {
    site.stop();
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => fs.rmSync(tmp, { recursive: true, force: true }));
