/** Compare four finishes at identical bearings over a full turn, even on machines that drop live frames. */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { strict as assert } from "node:assert";
const { browserLaunchOptions } = await import(pathToFileURL(resolve("tests/e2e/browser-launch.ts")).href);
const b = await chromium.launch(browserLaunchOptions());
const out = process.argv[2] ?? "dist/Daylight/frames";
mkdirSync(out, { recursive: true });
const page = await b.newPage({ viewport: { width: 1100, height: 810 } });
const errors: string[] = [],
  poses = [];
page.on("pageerror", (err) => errors.push(String(err)));
page.on("console", (message) => {
  if (message.type() === "error") errors.push(message.text());
});
page.on("request", (req) => {
  if (/^https?:/.test(req.url())) errors.push(req.url());
});
try {
  await page.addInitScript("window.__name = f => f");
  await page.goto(pathToFileURL(resolve("dist/Daylight/Start.html")).href + "?long=1");
  await page.waitForFunction(() => window.day?.ready);
  await page.evaluate(() => {
    const day = window.day;
    day.change("names", false);
    const w = 550,
      h = 370;
    const output = document.createElement("canvas");
    output.width = w * 2;
    output.height = h * 2;
    const ctx = output.getContext("2d", { alpha: false })!;
    const canvas = day.graph.gpu.domElement;
    window.take = (angle: number) => {
      day.frame("Glint", angle, 36);
      const state = day.state(),
        f = state.rows.find((r) => r.id === state.selected);
      const { x, y, slot, rpx } = f;
      const [vw, vh] = state.size;
      const dest = [];
      for (const [i, mode] of [0, 2, 3, 4].entries()) {
        day.change("m", mode);
        const source = day.state().rows.find((r) => r.id === f.id);
        if (source.x !== x || source.y !== y || source.rpx !== rpx || source.slot !== slot) throw Error("Moved");
        const u = w * (i % 2),
          v = h * Math.floor(i / 2);
        ctx.drawImage(
          canvas,
          ((x - w / 2) * canvas.width) / vw,
          ((y - h / 2) * canvas.height) / vh,
          (w * canvas.width) / vw,
          (h * canvas.height) / vh,
          u,
          v,
          w,
          h,
        );
        ctx.strokeStyle = "#3d4248";
        ctx.strokeRect(u + 0.5, v + 0.5, w - 1, h - 1);
        ctx.font = "500 17px system-ui, sans-serif";
        ctx.fillStyle = "rgba(14,16,19,.90)";
        ctx.fillRect(u + 9, v + 10, 135, 34);
        ctx.fillStyle = "#f5f6f8";
        ctx.fillText(["Current", "Metal", "Fluorescent", "Glaze"][i], u + 20, v + 33);
        dest.push(...ctx.getImageData(u + w / 2, v + h / 2, 1, 1).data.slice(0, 3));
      }
      return {
        jpeg: output.toDataURL("image/jpeg", 0.96).split(",")[1],
        angle,
        slot,
        x,
        y,
        rpx,
        id: f.id,
        eye: state.eye,
        rgb: dest,
      };
    };
  });
  for (let frame = 0; frame < 360; frame++) {
    const { jpeg, ...pose } = await page.evaluate((a) => window.take(a), (108 + frame) % 360);
    assert.equal(pose.id, "Gateway/Controllers/PaymentsController.cs");
    assert.ok(pose.slot > 0 && pose.rgb.some((x) => x > 0));
    writeFileSync(out + "/" + String(frame).padStart(3, "0") + ".jpg", Buffer.from(jpeg, "base64"));
    poses.push(pose);
    if (frame % 45 === 0) console.log(frame, pose.angle, pose.rpx, pose.rgb);
  }
  assert.deepEqual(errors, []);
  writeFileSync(
    out + "/turn.json",
    JSON.stringify({ poses, errors }, (_, x) => (typeof x === "number" ? Number(x.toFixed(4)) : x)) + "\n",
  );
} finally {
  await b.close();
}
