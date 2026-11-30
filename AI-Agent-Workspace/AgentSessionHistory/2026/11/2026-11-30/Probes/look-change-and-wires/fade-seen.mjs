// Reads real-clock logs of the motion sheet (`npm run motion:sheet -- --clock real`, its `<scenario>.real*.json`) and
// says, for each run, what a person was shown around a landing's change of look:
//   - the stillness: the longest time between two new presented pictures from the arrival's ease on (from the act
//     where no arrival eases), the last picture before it and the first after it, which is the first of the new look;
//   - the fade's pictures: the new pictures presented from that first one until the page's frames see the class
//     `local-look-fading` gone (the frame's callbacks' time). A picture presented after that may still be a fade's
//     frame drawn before it, so the count is a floor.
//   node fade-seen.mjs <log.json>...
import fs from "node:fs";
import path from "node:path";

const at = picture => (typeof picture === "number" ? picture : picture.at);
// A number is a new picture; an object is the same picture again (`same`) or one whose change is under 0.3 % of its
// pixels (`little`, its fraction), which a loading spinner's turn is: both count as nothing new.
const isNew = picture => typeof picture === "number";
for (const file of process.argv.slice(2)) {
  const log = JSON.parse(fs.readFileSync(file, "utf8"));
  for (const build of log.builds) {
    const frames = build.frames;
    const from = frames.find(frame => frame.arrival === "easing")?.at ?? 0;
    const fresh = build.pictures.filter(isNew).map(at).filter(time => time >= from).sort((a, b) => a - b);
    let gap = { last: null, first: null, ms: 0 };
    for (let i = 1; i < fresh.length; i++) if (fresh[i] - fresh[i - 1] > gap.ms) gap = { last: fresh[i - 1], first: fresh[i], ms: fresh[i] - fresh[i - 1] };
    const looks = frames.filter(frame => frame.look);
    const change = looks.find((frame, i) => i > 0 && frame.look !== looks[i - 1].look);
    const gone = change ? frames.find(frame => frame.at >= change.at && frame.look === change.look && !frame.fading) : null;
    const fade = gap.first === null || !gone ? [] : fresh.filter(time => time >= gap.first && time <= gone.ran);
    const fadingFrames = change ? frames.filter(frame => frame.at >= change.at && frame.look === change.look && frame.fading).length : 0;
    const tasks = build.tasks.filter(([start, ms]) => gap.last !== null && start + ms > gap.last && start < gap.first).map(([s, ms]) => `${Math.round(s)}+${Math.round(ms)}`);
    console.log(`${path.basename(file)} ${build.label}: ${change ? `${looks[looks.indexOf(change) - 1].look} to ${change.look}` : "no change of look"}; `
      + `stillness ${Math.round(gap.ms)} ms (${gap.last} to ${gap.first}); new pictures while the fade ran ${fade.length} (${fade.join(", ")}); `
      + `from the last picture before the stillness to the fade's last ${fade.length && gap.last !== null ? Math.round(fade.at(-1) - gap.last) : "-"} ms; `
      + `frames given with the class on ${fadingFrames}; class seen gone at ${gone ? Math.round(gone.ran) : "-"}; long tasks in the stillness ${tasks.join(", ") || "none"}; load ${build.load.before}`);
  }
}
