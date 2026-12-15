/** Rebuild the read-only estate with experimental lighting and a line to the chosen opening. */
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
const require = createRequire(resolve("package.json"));
const { build } = require("esbuild");
const src = resolve("packages/explorer/src"),
  client = src + "/client",
  out = "dist/Daylight/";
const { hasHtmlScriptEscapeHazard } = await import(pathToFileURL(src + "/shared/scannerBuilder.ts").href);
const { bundleLayoutWorkerScript } = await import(pathToFileURL(src + "/shared/buildAssets.ts").href);
const study = (file: string) => readFileSync(new URL(file, import.meta.url), "utf8");
const html = readFileSync(process.argv[2] ?? "dist/Print/Estate.html", "utf8");
const start = html.lastIndexOf("<script>") + 8,
  end = html.lastIndexOf("</script>");
if (start < 8 || end < start) throw Error("Provide a read-only offline copy of the estate");
const plugin = {
  name: "aperture",
  setup(loader: any) {
    // Ask the same question the real exit asks, before its alphabetical fallback. A matching
    // filename alone is insufficient. Keep this hook in memory in the offline copy only.
    loader.onLoad({ filter: /\/client\/index\.ts$/ }, ({ path }: any) => {
      const text = readFileSync(path, "utf8");
      const assignment = "  resolveWorldDoorExitFn = (fileIds:";
      const choice = text.match(
        /      const row = pathReference[\s\S]*?const selected = shownMoment \? undefined : selectedWindowDoor\(matchedDoors, files, row\);/g,
      );
      if (choice?.length !== 1 || text.split(assignment).length !== 2) throw Error("Review window selection");
      const lookup = choice[0].replace("const selected =", "return");
      const hook =
        "  const chooseWindow = (matchedDoors) => {\n" +
        lookup +
        "\n  };\n  window.day.chosen = () => chooseWindow(worldMapView.doors);\n";
      let contents = text
        .replace(choice[0], "      const selected = chooseWindow(matchedDoors);")
        .replace(assignment, hook + study("openings.ts") + "\n" + assignment);
      if (preferred) {
        const first = "const first = selected ?? doorsOnPiece[0];";
        const menu = "...wrapGroupCommand(node),";
        if ([menu, first].some((v) => contents.split(v).length !== 2)) throw Error("Review exits");
        contents = contents.replace(menu, "...openingsFor(node, symbol, anchor), " + menu).replace(
          first,
          `
            const choices = outside(matchedDoors);
            if (!selected && choices.length > 1) return { choices, label: choices.length + " openings" };
            ` + first,
        );
      }
      return { loader: "ts", contents: outward ? outward.transformIndex(contents) : contents };
    });
    loader.onLoad({ filter: /\/forceGraph(Lighting|Renderer|View|Chamber|Labels)\.ts$/ }, ({ path }: any) => {
      let contents = readFileSync(path, "utf8");
      function splice(before: string, after: string) {
        if (contents.split(before).length !== 2) throw Error("Check " + path + " near " + before);
        contents = contents.replace(before, () => after);
      }
      if (path.endsWith("Lighting.ts")) {
        const stem = "uGroundLight: { value: 0 },";
        splice(stem, stem + " ...window.day.uniforms,");
        const uniform = "uniform vec3 uDoorwayWash;";
        splice(
          uniform,
          uniform +
            "\nuniform float uFinish;\nuniform int uWindows;\nuniform vec4 uMouth[12], uFacing[12], uFar[12];",
        );
        const bright = "if (vDoorway > 0.5 && spDimGate > 0.001) {";
        splice(
          bright,
          study("receiver.glsl") + "\nif (uFinish < 0.5 && abs(vDoorway) > 0.5 && spDimGate > 0.001) {",
        );
      } else if (path.endsWith("Chamber.ts")) {
        const shaft = "uShaftColor: { value: new Color() },";
        splice(shaft, shaft + " uLong: window.day.length,");
        splice("uniform vec3 uShaftColor;", "uniform vec3 uShaftColor; uniform float uLong;");
        const fade = "float endFade = pow(clamp(1.0 - vAlong, 0.0, 1.0), 1.40);";
        splice(
          fade,
          fade +
            "\n if (uLong > 0.5) endFade = (1.12 - 0.42*vAlong) * (1.0 - smoothstep(0.74, 1.0, vAlong));",
        );
      } else if (path.endsWith("Labels.ts")) {
        // Keep the ordinary fit tests and fallback. Prefer a clear view of the line when possible.
        const fits = "const fitsViewport = (box: LabelBox): boolean =>";
        if (preferred) splice(fits, "window.day.preferClear(label, sides, candidates); " + fits);
      } else if (path.endsWith("Renderer.ts")) {
        const draw = "this.gpu.render(this.world, this.eye);";
        splice(draw, "window.day.render(this); " + draw);
      } else {
        if (preferred) {
          const focus = "function currentPrimaryPinnedFile(): string | null {";
          splice(focus, "window.day.attention = () => [hoveredId, currentPrimaryPinnedFile()]; " + focus);
          const leave = "options.onExitToWorldMap(exitTarget);";
          splice(
            leave,
            "if (exitTarget.choices) window.day.through(exitTarget.choices, {x:event.clientX, y:event.clientY}); else " +
              leave,
          );
        }
        const hook = "interrupt = (releaseTracking = false): void => {";
        splice(
          hook,
          "window.day.place = (eye,at) => {interrupt(true); wheelTracksFocus=false; forceGraphInstance.cameraPosition(eye,at); pictureChanged();};\n" +
            hook,
        );
      }
      return { loader: "ts", contents };
    });
  },
};
const full = process.argv.includes("--explorer");
const preferred = process.argv.includes("--preferred");
const outward = full && preferred ? await import("../outside/return.mts") : undefined;
const { facts } = JSON.parse(study("../../Research/navigation/connections.json"));
const result = await build({
  stdin: { contents: study("study.ts"), loader: "ts", resolveDir: client },
  format: "iife",
  platform: "browser",
  target: "es2022",
  write: false,
  bundle: true,
  minify: true,
  tsconfig: client + "/tsconfig.json",
  plugins: outward ? [plugin, outward.returnPlugin] : [plugin],
  define: {
    DAYLIGHT_IN_EXPLORER: String(full),
    PREFERRED: String(preferred),
    PAYMENTS: JSON.stringify([facts.post, facts.get].map(({ location, ...route }) => route)),
    SCAN_BLOCK_HASHES: "{}",
    LAYOUT_WORKER_SCRIPT: JSON.stringify(await bundleLayoutWorkerScript()),
  },
});
const script = result.outputFiles[0].text.replace(/<\/(script)/giu, "<\\/$1");
if (hasHtmlScriptEscapeHazard(script)) throw Error("Unsafe script");
const hash = createHash("sha256").update(script).digest("base64");
const prefix = html
  .slice(0, start)
  .replace(/'sha256-[^']+'/, "'sha256-" + hash + "'")
  .replace("</head>", "<style>" + study("study.css") + (outward?.returnStyle || "") + "</style></head>");
mkdirSync(out, { recursive: true });
const output = preferred ? (full ? "Visit" : "Preferred") : full ? "Map" : "Start";
writeFileSync(out + output + ".html", prefix + script + html.slice(end));
if (outward) {
  const { compressSnapshot, DEFAULT_SNAPSHOT } = await import(
    pathToFileURL(client + "/persistence/compressed-url-state.ts").href
  );
  const wire = compressSnapshot({
    ...DEFAULT_SNAPSHOT,
    selectedNodeId: facts.post.file,
    localLayout: "flow",
  });
  const unpinned = compressSnapshot({
    ...DEFAULT_SNAPSHOT,
    selectedNodeId: facts.post.peer,
    perspective: "3d",
  });
  for (const [label, target] of [
    ["Look", "Visit.html?scene=Look&amp;outward=named&amp;s=" + unpinned],
    ["Wires", "Visit.html?outward=named&amp;s=" + wire],
    ["Inline", "Visit.html?s=" + wire],
  ])
    writeFileSync(
      out + label + ".html",
      '<!doctype html><html lang="en"><meta charset="utf-8"><title>Outside · Live Documentation</title><meta name="color-scheme" content="dark"><meta http-equiv="refresh" content="0;url=' +
        target +
        '"><a href="' +
        target +
        '">Open Local Map</a></html>',
    );
}
