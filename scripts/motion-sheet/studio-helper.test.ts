import * as fs from "node:fs";
import * as http from "node:http";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
  assertVp8AndDecodable,
  buildPointerCueScript,
  classifyDragMode,
  createFixedPixelMouse,
  inspectWebmCodec,
  installPointerCue,
  serveStatic,
  verifyHtmlLinks,
  type FixedPixelMousePage,
  type PointerCuePage
} from "./studio-helper";

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

function makeTempDir(prefix = "studio-helper-"): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

describe("serveStatic", () => {
  it("serves HTML, JS, CSS, WASM, JSON, SVG, and FPK on 127.0.0.1:0 with MIME types and blocks traversal", async () => {
    const dir = makeTempDir();
    fs.writeFileSync(path.join(dir, "index.html"), "<!doctype html><title>Studio</title>");
    fs.writeFileSync(path.join(dir, "app.js"), "export const ok = 1;");
    fs.writeFileSync(path.join(dir, "site.css"), "body {}");
    fs.writeFileSync(path.join(dir, "grammar.wasm"), Buffer.from([0x00, 0x61, 0x73, 0x6d]));
    fs.writeFileSync(path.join(dir, "data.json"), '{"ok":true}');
    fs.writeFileSync(path.join(dir, "icon.svg"), "<svg/>");
    fs.writeFileSync(path.join(dir, "scan.fpk"), Buffer.from([1, 2, 3]));
    fs.mkdirSync(path.join(dir, "nested"));
    fs.writeFileSync(path.join(dir, "nested", "index.html"), "nested-index");

    const server = await serveStatic(dir);
    try {
      expect(server.origin).toBe(`http://127.0.0.1:${server.port}`);
      const checks: Array<[string, string]> = [
        ["/", "text/html"],
        ["/app.js", "application/javascript"],
        ["/site.css", "text/css"],
        ["/grammar.wasm", "application/wasm"],
        ["/data.json", "application/json"],
        ["/icon.svg", "image/svg+xml"],
        ["/scan.fpk", "application/octet-stream"],
        ["/nested/", "text/html"]
      ];
      for (const [urlPath, expectedMime] of checks) {
        const res = await fetch(`${server.origin}${urlPath}`);
        expect(res.status, urlPath).toBe(200);
        expect(res.headers.get("content-type"), urlPath).toContain(expectedMime);
        expect(res.headers.get("cache-control"), urlPath).toBe("no-store");
      }

      const head = await fetch(`${server.origin}/scan.fpk`, { method: "HEAD" });
      expect(head.status).toBe(200);
      expect(head.headers.get("content-length")).toBe("3");

      const rawStatus = (rawPath: string): Promise<number> => new Promise((resolve, reject) => {
        const req = http.get({ host: "127.0.0.1", port: server.port, path: rawPath }, res => {
          res.resume();
          resolve(res.statusCode ?? 0);
        });
        req.once("error", reject);
      });
      expect((await fetch(`${server.origin}/missing.txt`)).status).toBe(404);
      expect(await rawStatus("/%2e%2e/package.json")).toBe(403);
      expect(await rawStatus("/../package.json")).toBe(403);
      expect(await rawStatus("/%E0%A4%A")).toBe(400);
      expect((await fetch(`${server.origin}/`, { method: "POST" })).status).toBe(405);
    } finally {
      await server.close();
    }
  });
});

describe("inspectWebmCodec and assertVp8AndDecodable", () => {
  const write = (dir: string, name: string, payload: Buffer): string => {
    const file = path.join(dir, name);
    fs.writeFileSync(file, payload);
    return file;
  };

  it("detects V_VP8, V_VP9, V_AV1, and unknown within the first 8 KB and prefers the EBML CodecID tag", () => {
    const dir = makeTempDir();
    const vp8 = write(dir, "vp8.webm", Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.from("header V_VP9 note"), Buffer.from([0x86, 0x85]), Buffer.from("V_VP8")]));
    const vp9 = write(dir, "vp9.webm", Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x86, 0x85]), Buffer.from("V_VP9")]));
    const av1 = write(dir, "av1.webm", Buffer.from("...V_AV1..."));
    const unknown = write(dir, "other.webm", Buffer.from("not a webm track"));
    const tooLate = write(dir, "late.webm", Buffer.concat([Buffer.alloc(9000, 0x20), Buffer.from("V_VP8")]));

    expect(inspectWebmCodec(vp8)).toBe("V_VP8");
    expect(inspectWebmCodec(vp9)).toBe("V_VP9");
    expect(inspectWebmCodec(av1)).toBe("V_AV1");
    expect(inspectWebmCodec(unknown)).toBe("unknown");
    expect(inspectWebmCodec(tooLate)).toBe("unknown");

    expect(() => assertVp8AndDecodable(vp8)).not.toThrow();
    expect(() => assertVp8AndDecodable(vp9)).toThrow(/Expected V_VP8.*V_VP9/u);
    expect(() => assertVp8AndDecodable(unknown)).toThrow(/Expected V_VP8.*unknown/u);
  });

  it("runs the optional ffmpeg decode check without a shell and reports spawn, exit, and stderr failures", () => {
    const dir = makeTempDir();
    const vp8 = write(dir, "vp8.webm", Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x86, 0x85]), Buffer.from("V_VP8")]));
    const nodeStub = (script: string): readonly [string, ...string[]] => [process.execPath, "-e", script, "--"];

    const argsFile = path.join(dir, "args.json");
    const passFfmpeg = nodeStub(`require("node:fs").writeFileSync(${JSON.stringify(argsFile)}, JSON.stringify(process.argv.slice(1)));`);
    expect(() => assertVp8AndDecodable(vp8, passFfmpeg)).not.toThrow();
    expect(JSON.parse(fs.readFileSync(argsFile, "utf8"))).toEqual(["-v", "error", "-i", vp8, "-f", "null", "-"]);

    const failFfmpeg = nodeStub('process.stderr.write("corrupt frame\\n"); process.exit(1);');
    expect(() => assertVp8AndDecodable(vp8, failFfmpeg)).toThrow(/corrupt frame/u);

    const noisyFfmpeg = nodeStub('process.stderr.write("decoder warning\\n"); process.exit(0);');
    expect(() => assertVp8AndDecodable(vp8, noisyFfmpeg)).toThrow(/decoder warning/u);

    expect(() => assertVp8AndDecodable(vp8, path.join(dir, "no-such-ffmpeg"))).toThrow(/Failed to execute ffmpeg/u);
  });
});

describe("installPointerCue", () => {
  it("installs a strict-CSP-safe CSSOM script via addInitScript and evaluate without <style> tags or tsx __name", async () => {
    const calls: Array<{ via: string; content: string }> = [];
    const fakePage: PointerCuePage = {
      async addInitScript(script) { calls.push({ via: "addInitScript", content: script.content }); },
      async evaluate(script) { calls.push({ via: "evaluate", content: script }); }
    };
    await installPointerCue(fakePage, { id: "custom-cue", sizePx: 30 });
    expect(calls.map(c => c.via)).toEqual(["addInitScript", "evaluate"]);
    expect(calls[0].content).toBe(calls[1].content);
    expect(calls[0].content).toContain("custom-cue");
    expect(calls[0].content).toContain('pointerEvents = "none"');
    expect(calls[0].content).not.toContain("__name");
    expect(calls[0].content).not.toContain("<style");
    expect(calls[0].content).not.toContain("innerHTML");
    expect(buildPointerCueScript()).toContain("ld-studio-pointer-cue");
  });
});

describe("createFixedPixelMouse", () => {
  it("records intended coordinates before every mouse dispatch, tracks drag mode/modifiers/view, and exports JSONL", async () => {
    const order: string[] = [];
    let tick = 1000;
    const fakePage: FixedPixelMousePage = {
      mouse: {
        async move(x, y, opts) { order.push(`mouse.move:${x},${y}:${opts?.steps ?? 1}`); },
        async click(x, y, opts) { order.push(`mouse.click:${x},${y}:${opts?.button ?? "left"}`); },
        async dblclick(x, y, opts) { order.push(`mouse.dblclick:${x},${y}:${opts?.button ?? "left"}`); },
        async down(opts) { order.push(`mouse.down:${opts?.button ?? "left"}`); },
        async up(opts) { order.push(`mouse.up:${opts?.button ?? "left"}`); },
        async wheel(dx, dy) { order.push(`mouse.wheel:${dx},${dy}`); }
      },
      keyboard: {
        async down(key) { order.push(`key.down:${key}`); },
        async up(key) { order.push(`key.up:${key}`); }
      }
    };

    const mouse = createFixedPixelMouse(fakePage, {
      view: "world",
      now: () => tick,
      onEvent: event => { order.push(`record:${event.seq}:${event.action}:${event.label}`); }
    });

    await mouse.move(500, 270, "hover gateway roof");
    tick += 125;
    await mouse.drag(500, 270, 620, 250, "orbit gateway roof", { button: "right", steps: 10 });
    tick += 80;
    await mouse.drag(400, 300, 480, 320, "shift-orbit board", { modifiers: ["Shift"], steps: 4 });
    tick += 40;
    mouse.setView("3d");
    await mouse.drag(300, 300, 360, 280, "orbit 3d room");
    tick += 30;
    await mouse.wheel(784.5, 163.5, 0, -240, "cursor zoom into client");
    tick += 15;
    await mouse.click(784.5, 163.5, "click Pin at fixed target");

    expect(order.indexOf("record:1:move:hover gateway roof")).toBeLessThan(order.indexOf("mouse.move:500,270:1"));
    expect(order.indexOf("record:2:drag:orbit gateway roof")).toBeLessThan(order.indexOf("mouse.down:right"));
    expect(order.indexOf("record:3:drag:shift-orbit board")).toBeLessThan(order.indexOf("key.down:Shift"));
    expect(order.indexOf("key.down:Shift")).toBeLessThan(order.indexOf("key.up:Shift"));
    expect(order.indexOf("record:5:wheel:cursor zoom into client")).toBeLessThan(order.indexOf("mouse.wheel:0,-240"));
    expect(order.indexOf("record:6:click:click Pin at fixed target")).toBeLessThan(order.indexOf("mouse.click:784.5,163.5:left"));

    expect(classifyDragMode("world", "left")).toBe("pan");
    expect(classifyDragMode("world", "right")).toBe("orbit");
    expect(classifyDragMode("world", "middle")).toBe("orbit");
    expect(classifyDragMode("world", "left", ["Shift"])).toBe("orbit");
    expect(classifyDragMode("3d", "left")).toBe("orbit");
    expect(classifyDragMode("3d", "right")).toBe("pan");
    expect(classifyDragMode("3d", "left", ["Control"])).toBe("pan");
    expect(classifyDragMode("3d", "left", ["Meta"])).toBe("pan");
    expect(classifyDragMode("2d", "right")).toBe("pan");

    const parsed = mouse.toJsonl().trim().split("\n").map(line => JSON.parse(line) as Record<string, unknown>);
    expect(parsed).toHaveLength(6);
    expect(parsed[0]).toMatchObject({ seq: 1, action: "move", intendedX: 500, intendedY: 270, atMs: 0, view: "world" });
    expect(parsed[1]).toMatchObject({ seq: 2, action: "drag", button: "right", mode: "orbit", atMs: 125, view: "world", toX: 620, toY: 250 });
    expect(parsed[2]).toMatchObject({ seq: 3, action: "drag", button: "left", modifiers: ["Shift"], mode: "orbit" });
    expect(parsed[3]).toMatchObject({ seq: 4, action: "drag", button: "left", mode: "orbit", view: "3d" });
    expect(parsed[4]).toMatchObject({ seq: 5, action: "wheel", intendedX: 784.5, intendedY: 163.5, deltaY: -240, view: "3d" });
    expect(parsed[5]).toMatchObject({ seq: 6, action: "click", intendedX: 784.5, intendedY: 163.5, button: "left" });

    const outFile = path.join(makeTempDir(), "nested", "mouse.jsonl");
    mouse.writeJsonl(outFile);
    expect(fs.readFileSync(outFile, "utf8")).toBe(mouse.toJsonl());

    await expect(mouse.click(Number.NaN, 10, "bad")).rejects.toThrow(/finite coordinates/u);
    await expect(mouse.click(10, 10, "   ")).rejects.toThrow(/non-empty label/u);
  });
});

describe("verifyHtmlLinks", () => {
  it("checks relative href/src targets, ignores comments/scripts/external schemes, and reports missing files", () => {
    const dir = makeTempDir();
    fs.writeFileSync(path.join(dir, "film.webm"), "ok");
    fs.writeFileSync(path.join(dir, "app.js"), "console.log(1);");
    fs.mkdirSync(path.join(dir, "assets"));
    fs.writeFileSync(path.join(dir, "assets", "cover image.png"), "ok");
    const html = path.join(dir, "Start.html");
    fs.writeFileSync(
      html,
      `<!doctype html>
      <!-- <a href="commented-out-missing.html">skip</a> -->
      <script>const s = '<img src="inline-script-missing.png">';</script>
      <script src="app.js"></script>
      <a href="./film.webm?v=1#t=2">Film</a>
      <img src="assets/cover%20image.png">
      <a href="#top">Top</a>
      <a href="https://example.com/ok">External</a>
      <img src="data:image/png;base64,AAAA">
      <a href="missing-page.html">Broken</a>
      <video src="assets/missing-video.webm"></video>`
    );

    const result = verifyHtmlLinks(html);
    expect(result.ok).toBe(false);
    expect(result.checked).toBe(5);
    expect(result.skipped).toBe(3);
    expect(result.missing).toEqual([
      { raw: "missing-page.html", attribute: "href", resolvedPath: path.join(dir, "missing-page.html") },
      { raw: "assets/missing-video.webm", attribute: "src", resolvedPath: path.join(dir, "assets", "missing-video.webm") }
    ]);

    fs.writeFileSync(path.join(dir, "missing-page.html"), "ok");
    fs.writeFileSync(path.join(dir, "assets", "missing-video.webm"), "ok");
    expect(verifyHtmlLinks(html).ok).toBe(true);
  });
});
