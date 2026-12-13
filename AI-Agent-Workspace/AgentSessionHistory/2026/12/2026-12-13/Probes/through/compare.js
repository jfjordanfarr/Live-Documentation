// The new crossing spends sixteen more frames between rooms. Match the departures
// and arrivals exactly, and stretch only that middle interval on the previous film.
const [previous, current] = document.querySelectorAll("video");
const slider = document.querySelector("input");
const output = document.querySelector("output");
const byId = id => document.getElementById(id);
const play = byId("play");
const speed = byId("speed");
const seconds = .032;
const matched = frame => frame < 110 ? frame : frame < 165 ? 110 + (frame - 110) * 39 / 55 : frame - 16;
function display(frame) {
  slider.value = Math.round(frame);
  output.value = (seconds * frame).toFixed(2) + " s";
  slider.setAttribute("aria-valuetext", output.value);
}
function pause() {
  current.pause();
  previous.pause();
  play.textContent = "Play";
}
function seek(frame) {
  pause();
  display(frame);
  current.currentTime = seconds * frame + .005;
  previous.currentTime = seconds * Math.round(matched(frame)) + .005;
}
function direction(name) {
  pause();
  const reply = name === "Reply";
  byId("request").setAttribute("aria-pressed", String(!reply));
  byId("reply").setAttribute("aria-pressed", String(reply));
  byId("route").textContent = reply ? "Gateway to Portal" : "Portal to Gateway";
  for (const video of [previous, current]) {
    video.onloadedmetadata = () => {
      const frame = Number(slider.value);
      video.currentTime = seconds * (video === current ? frame : Math.round(matched(frame))) + .005;
    };
    video.onerror = () => { byId("problem").hidden = false; };
    video.src = (video === current ? "" : "Previous/") + name + ".webm";
  }
}
function follow() {
  if (current.paused) return;
  const frame = current.currentTime / seconds;
  display(Math.min(273, frame));
  current.playbackRate = Number(speed.value);
  previous.playbackRate = current.playbackRate * (frame >= 110 && frame < 165 ? 39 / 55 : 1);
  if (Math.abs(previous.currentTime - matched(frame) * seconds) > .075) previous.currentTime = matched(frame) * seconds;
  requestAnimationFrame(follow);
}
play.addEventListener("click", async () => {
  if (!current.paused) return pause();
  if (current.ended || Number(slider.value) === 273) seek(0);
  play.textContent = "Pause";
  try {
    await Promise.all([current.play(), previous.play()]);
    follow();
  } catch (error) {
    if (error.name !== "AbortError") { pause(); byId("problem").hidden = false; }
  }
});
current.addEventListener("ended", () => { pause(); display(273); });
slider.addEventListener("input", () => seek(Number(slider.value)));
for (const button of document.querySelectorAll("[data-frame]")) {
  button.addEventListener("click", () => seek(Number(button.dataset.frame)));
}
byId("request").addEventListener("click", () => direction("Request"));
byId("reply").addEventListener("click", () => direction("Reply"));
direction("Reply");
