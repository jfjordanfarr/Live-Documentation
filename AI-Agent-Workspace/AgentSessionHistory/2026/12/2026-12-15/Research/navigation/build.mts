/** Replay the same saved scan before and after rebuilding its client from this checkout. */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
const src = resolve("packages/explorer/src");
const { bundleLayoutWorkerScript } = await import(pathToFileURL(src + "/shared/buildAssets.ts").href);
const { hasHtmlScriptEscapeHazard } = await import(pathToFileURL(src + "/shared/scannerBuilder.ts").href);
const out = "dist/Journey/";
mkdirSync(out, { recursive: true });
const input = readFileSync(process.argv[2] || "dist/Hybrid/Estate.html", "utf8");
const begin = input.lastIndexOf("<script>") + 8,
  end = input.lastIndexOf("</script>");
if (begin < 8 || end < begin) throw Error("Supply a read-only HTML copy of the estate");
const client = src + "/client";
const define = { SCAN_BLOCK_HASHES: "{}", LAYOUT_WORKER_SCRIPT: JSON.stringify(await bundleLayoutWorkerScript()) };
function inline(script: string) {
  const safe = script.replace(/<\/(script)/giu, "<\\/$1");
  if (hasHtmlScriptEscapeHazard(safe)) throw Error("Unsafe script");
  const hash = createHash("sha256").update(safe).digest("base64");
  return input.slice(0, begin).replace(/'sha256-[^']+'/, "'sha256-" + hash + "'") + safe + input.slice(end);
}
const held = process.argv.includes("--hold-rows");
if (!held) writeFileSync(out + "Before.html", input);
const { compressSnapshot, DEFAULT_SNAPSHOT } = await import(
  pathToFileURL(client + "/persistence/compressed-url-state.ts").href
);
const result = await build({
  entryPoints: [client + "/scanner-entry.ts"],
  format: "iife",
  tsconfig: client + "/tsconfig.json",
  platform: "browser",
  target: "es2022",
  write: false,
  bundle: true,
  minify: true,
  define,
  // A study of a single path. Retain the order already drawn by card-factory so opening a second
  // operation can keep both the lines and the layout engine, without putting the selected row first.
  plugins: held
    ? [
        {
          name: "hold-rows",
          setup(loader) {
            loader.onLoad({ filter: /\/branch-renderer\.ts$/ }, ({ path }) => {
              const code = readFileSync(path, "utf8");
              const marker = "const rowOrder = rows.get(card.dataset.id!);";
              if (code.split(marker).length !== 2) throw Error("Check row order");
              return {
                loader: "ts",
                contents: code.replace(
                  marker,
                  marker + ' if (card.querySelectorAll(".symbol-row.symbol-doorway").length > 1) continue;',
                ),
              };
            });
          },
        },
      ]
    : [],
});
if (held) {
  writeFileSync(out + "Held.html", inline(result.outputFiles[0].text));
  process.exit(0);
}
writeFileSync(out + "After.html", inline(result.outputFiles[0].text));
const rows: string[] = [];
for (const route of ["POST api/payments", "GET api/payments/{paymentId}"]) {
  for (const kind of ["road", "door"]) {
    const id = kind === "door" ? "offers:gateway:" + route : "portal>gateway:" + route + ":contract";
    const code = compressSnapshot({
      ...DEFAULT_SNAPSHOT,
      view: "world",
      spatialLayout: "flow",
      worldMap: { pinned: { kind, id } },
    });
    const links = ["Before", "After"]
      .map((name) => `<td><a href="${name}.html?s=${code}">${name}</a></td>`)
      .join("");
    rows.push(`<tr><th>${route}</th><td>${kind === "door" ? "Opening" : "Reference"}</td>${links}</tr>`);
  }
}
writeFileSync(
  out + "Start.html",
  `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="color-scheme" content="dark">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>One window, two calls · Live Documentation</title>
<style>
body {font:17px/1.5 system-ui,sans-serif;max-width:46rem;margin:5vh auto;padding:1.4rem;color:#dee5eb;background:#13191e}
table {width:100%;border-collapse:collapse}
th,td {border-top:1px solid #455662;text-align:left;padding:.7rem 0}
a {color:#90d2ff;text-underline-offset:.25rem}
strong {color:white}
li {margin:.75rem 0}
</style>
<h1>One window, two calls</h1>
<p>Portal sends two requests to the same Gateway controller. Try POST first. Which call do you return to?</p>
<table>${rows.join("")}</table>
<ol>
<li>On a <strong>reference</strong>, press the wire icon beside the two filenames, then the right arrow for <strong>Next hop</strong>. On an <strong>opening</strong>, choose <strong>open Post in Local Map</strong> or its Get counterpart.</li>
<li>Choose <strong>3D</strong>. Find the bright window behind Gateway’s PaymentsController.cs. If it’s behind you, drag in empty space to turn.</li>
<li>Hover over the glass clear of the sphere and its name. Read the call, then click. Compare the pinned opening with the call you chose. Press <strong>Back</strong> to check the return.</li>
</ol>
<p>Both copies use the same saved scan. They run locally and open in 3D Flow when you switch from the cards.</p>
</html>`,
);
