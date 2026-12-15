/** Rebuild the Explorer around the same read-only scan and replace only the study's shaders in memory. */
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
    loader.onLoad({ filter: /\/forceGraph(Lighting|Renderer|View|Chamber)\.ts$/ }, ({ path }: any) => {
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
      } else if (path.endsWith("Renderer.ts")) {
        const draw = "this.gpu.render(this.world, this.eye);";
        splice(draw, "window.day.render(this); " + draw);
      } else {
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
const result = await build({
  stdin: { contents: study("study.ts"), loader: "ts", resolveDir: client },
  format: "iife",
  platform: "browser",
  target: "es2022",
  write: false,
  bundle: true,
  minify: true,
  tsconfig: client + "/tsconfig.json",
  plugins: [plugin],
  define: { DAYLIGHT_IN_EXPLORER: String(full), SCAN_BLOCK_HASHES: "{}", LAYOUT_WORKER_SCRIPT: JSON.stringify(await bundleLayoutWorkerScript()) },
});
const script = result.outputFiles[0].text.replace(/<\/(script)/giu, "<\\/$1");
if (hasHtmlScriptEscapeHazard(script)) throw Error("Unsafe script");
const hash = createHash("sha256").update(script).digest("base64");
const prefix = html
  .slice(0, start)
  .replace(/'sha256-[^']+'/, "'sha256-" + hash + "'")
  .replace("</head>", "<style>" + study("study.css") + "</style></head>");
mkdirSync(out, { recursive: true });
writeFileSync(out + (full ? "Map.html" : "Start.html"), prefix + script + html.slice(end));
