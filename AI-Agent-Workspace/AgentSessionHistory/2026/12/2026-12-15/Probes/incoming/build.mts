/** Make two read-only Explorer comparisons, changing only the embedded renderer and trial controls. */
import { buildScannerHtml } from "@live-documentation/explorer/shared/scannerBuilder";
import { createHash } from "node:crypto";
import { transform } from "esbuild";
import { mkdirSync, readFileSync, writeFileSync, unlinkSync } from "node:fs";
import lz from "lz-string";
import { homedir } from "node:os";
import { join } from "node:path";

const destination = "dist/Density";
mkdirSync(destination, { recursive: true });
const folder = "packages/engine/src/live-docs/history";
const viewCode = (payload: object) =>
  lz.compressToEncodedURIComponent(JSON.stringify({ v: 3, q: "3d", ...payload }));
const history = viewCode({
  o: [JSON.stringify(["directory", folder])],
  d: [folder],
  k: [folder],
  f: [1, 1, 1, 0, 1],
});
const root = viewCode({ o: [], y: "structure" });
const trial = readFileSync(new URL("trial.js", import.meta.url), "utf8");
for (const [file, scan, name, view] of [
  ["Flow", process.argv[2] ?? ".live-documentation/scan.fpk", "Live Documentation", history],
  [
    "Folders",
    process.argv[3] ?? join(homedir(), ".cache/live-documentation/real-repositories/runs/dnn-platform/scan.fpk"),
    "DNN Platform",
    root,
  ],
]) {
  const outputFile = join(destination, file + ".html");
  const temp = outputFile + ".input";
  await buildScannerHtml({
    outputFile: temp,
    minify: false,
    readOnly: true,
    embedScan: { bytes: readFileSync(scan), meta: { source: "saved", folderName: name, readOnly: true } },
  });
  const html = readFileSync(temp, "utf8");
  unlinkSync(temp);
  const start = html.lastIndexOf("<script>") + 8,
    end = html.lastIndexOf("</script>");
  let js = html.slice(start, end);
  function change(key: string, replacement: string, scope = "") {
    const i = js.indexOf(key, js.indexOf(scope));
    if (i < 0 || !js.includes(scope)) throw new Error("Bundle changed near " + scope + " " + key);
    js = js.slice(0, i) + replacement + js.slice(i + key.length);
  }
  const read = "const data = spatialGraphOf(source, includeNode, shownDocLinks, state.spatialLayout);";
  change(read, read + " window.trial.read(data);");
  const paint = "this.gpu.render(this.world, this.eye);";
  change(
    paint,
    "window.trial.graph = this; window.trial.height.value=this.viewHeight; window.trial.redraw = () => { " +
      paint +
      " }; " +
      paint,
  );
  const membrane = "function createSpatialMembranes(scene)";
  change("sphereScale = spatialSizeScale(", "sphereScale = window.trial.scale.value = spatialSizeScale(");
  change(
    "uBodyColor:",
    "uMode: window.trial.mode, uLocal:window.trial.local, uUses:{value:new Color()}, uOffers:{value:new Color()}, uBodyColor:",
    membrane,
  );
  change(
    "attribute float aGroup;",
    "attribute float aGroup; attribute vec3 aField; varying vec3 vField;",
    membrane,
  );
  change("vGroupAlpha = uGroupAlpha[idx];", "vGroupAlpha = uGroupAlpha[idx]; vField=aField;", membrane);
  change(
    "uniform vec3 uBodyColor;",
    "uniform vec3 uBodyColor; uniform vec3 uOffers; uniform vec3 uUses; uniform float uLocal; uniform float uMode; varying vec3 vField;",
    membrane,
  );
  change(
    "if (outAlpha < 0.004) discard;",
    `
        float strength = uMode < 0.5 ? 0. : uMode < 1.5 ? vField.x : uMode < 2.5 ? vField.y : vField.z;
        if (uLocal < .5 && strength > 0.0) {
          col = mix(col, uMode>2.5?uUses:uOffers, smoothstep(0.,0.8,strength));
          outAlpha += strength * (0.33 + 0.06 * rim) * vGroupAlpha * sideFactor * nearFade;
        }
        if (outAlpha < 0.004) discard;`,
    membrane,
  );
  change(
    "uniforms.uBodyColor.value.set",
    "uniforms.uOffers.value.set(palette.role.offers); uniforms.uUses.value.set(palette.role.uses); uniforms.uBodyColor.value.set",
    membrane,
  );
  change(
    'mesh.name = "Spatial membranes";',
    `mesh.name = "Spatial membranes";
    const local = window.trial.halo(uniforms,{Mesh,BufferGeometry,BufferAttribute,ShaderMaterial});
    mesh.add(local);`,
    membrane,
  );
  const upload = js.slice(js.indexOf(membrane)).match(/uploadAttribute\("aGroup", (\w+)\.groups, 1\);/)!;
  change(
    upload[0],
    upload[0] + `uploadAttribute("aField",window.trial.field(input,${upload[1]},groupFieldParams,local),3);`,
    membrane,
  );
  // Chamber meshes have local radii. The transform holds the drawing scale, not the radius.
  const sizes = 'bGeo.setAttribute("aKindWeights", new BufferAttribute(kindWeights, 4));';
  change(
    sizes,
    sizes +
      `
    const sizes = window.trial.chambers(balloons, files, balloonRanges,totalVerts);
    bGeo.setAttribute("aSize",new BufferAttribute(sizes,2));`,
  );
  const chamber = "function balloonChamberShader(";
  change("uBalloonData:", "uChamber: window.trial.chamber, uBalloonData:", chamber);
  change(
    "attribute float aChamberGroup;",
    "attribute float aChamberGroup; attribute vec2 aSize; varying vec2 vSpan;",
    chamber,
  );
  change(
    "vDepthFactor = style.w;",
    `vDepthFactor = style.w;
        vSpan = vec2(aSize.x * xform.w * projectionMatrix[1][1] / max(1., -(modelViewMatrix * vec4(xform.xyz,1.)).z), aSize.y);`,
    chamber,
  );
  change("uniform float uFrost;", "uniform float uFrost; varying vec2 vSpan; uniform float uChamber;", chamber);
  const alpha =
    "alpha = clamp(mix(darkInner, paperInner, uGroundLight) * sideFactor, 0.0, mix(0.46, 0.36, uGroundLight));";
  change(
    alpha,
    alpha +
      `
          if (uChamber > 0.5 && vLit == 0.) {
            float fine = gl_FrontFacing ? (0.003 + mix(.36,.49,uGroundLight) * pow(rim,4.0)) * depthStep : 0.;
            if (uChamber < 1.5) alpha = fine;
            else if (uChamber < 2.5) {
              float legible = smoothstep(.045,.24,vSpan.x) * (1.-smoothstep(.50,.95,vSpan.x));
              alpha = mix(.18 * fine, .55 * fine + .45 * alpha, legible);
            } else {
              alpha = vSpan.y < 1.5 ? .16 * fine : .60 * fine + .40 * alpha;
            }
          }`,
    chamber,
  );
  change("paper: PAPER\n", "paper: PAPER, ...window.trial.papers(PAPER)\n");
  change(
    "activePalette = () => active;",
    "activePalette = () => active; window.trial.palettes = PALETTES; window.trial.paint = applyPalette;",
  );
  const source = `if (!location.search) location.replace("?s=${view}"); else {
    window.isFlow = ${file === "Flow"};
    ${trial}
    ${js}
  }`;
  const { code } = await transform(source, { minify: true, target: "es2022", legalComments: "inline" });
  const script = code.replace(/<\/script/gi, "<\\/script");
  const hash = createHash("sha256").update(script).digest("base64");
  const head = html.slice(0, start).replace(/'sha256-[^']+'/, "'sha256-" + hash + "'");
  writeFileSync(outputFile, head + script + html.slice(end));
  console.log(outputFile);
}
