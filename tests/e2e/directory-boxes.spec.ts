import { expect, test, type Page } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { AT_READING_SIZE, localMapStill } from "./still-picture";

/**
 * A directory's boxes never change size with the zoom (Visual Foundations: "a box never changes size with the zoom"),
 * read in layout pixels, which no GPU compositor transform touches, across reading zoom, mid zoom (3 presses out) and
 * far zoom (7 presses out). For a closed directory: its box, its name's box and the room across the name keeps for its
 * text, and its More. For an opened directory's label: the label's strip, its line, its handle, and each of its
 * controls; and the room the stylesheet keeps for the controls (`--dir-controls`) is what they take, More and the
 * ancestry control with their gaps, More alone at far zoom (`data-far-handles="true"`), where the ancestry control
 * yields by design. A control that yields at far zoom is compared where it stands.
 */
test.use({ viewport: { width: 1440, height: 960 }, deviceScaleFactor: 1 });

const PICTURES = [
  { name: "this repository, the client directory opened", base: "/", open: ["packages/explorer/src/client"] },
  { name: "the estate, PaymentService opened", base: "/samples/estate/", open: ["PaymentService"] }
];

type Reading = Record<string, string>;

/** Every directory box and part as laid out, keyed by directory and part, each a "width×height" in layout pixels. */
const read = (page: Page) => page.evaluate(() => {
  const out: Record<string, string> = {};
  const size = (element: HTMLElement): string => `${element.offsetWidth}×${element.offsetHeight}`;
  const shown = (element: HTMLElement | null): element is HTMLElement => !!element && element.offsetParent !== null;
  for (const box of document.querySelectorAll<HTMLElement>("#map-container .local-directory-closed")) {
    const at = `closed ${box.dataset.directory}`;
    out[`${at}: box`] = size(box);
    const name = box.querySelector<HTMLElement>(".local-directory-closed__name");
    if (shown(name)) {
      const style = getComputedStyle(name);
      out[`${at}: name`] = size(name);
      out[`${at}: name's room across`] = (name.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)).toFixed(1);
    }
    const more = box.querySelector<HTMLElement>(".local-directory-actions");
    if (shown(more)) out[`${at}: More`] = size(more);
  }
  for (const label of document.querySelectorAll<HTMLElement>("#map-container .local-directory-label")) {
    const at = `label ${label.dataset.directory}`;
    out[`${at}: strip`] = size(label);
    const row = label.querySelector<HTMLElement>(".local-directory-row"), handle = label.querySelector<HTMLElement>(".local-directory-row > .local-directory-handle");
    if (shown(row)) out[`${at}: line's height`] = String(row.offsetHeight);
    if (shown(handle)) out[`${at}: handle's height`] = String(handle.offsetHeight);
    const controls = label.querySelector<HTMLElement>(".local-directory-controls");
    if (!shown(controls)) continue;
    for (const button of controls.querySelectorAll<HTMLElement>(":scope > button")) if (shown(button)) out[`${at}: ${button.className}`] = size(button);
    // The room kept against what the controls take: their box and the line's gap before them.
    const kept = parseFloat(getComputedStyle(label).getPropertyValue("--dir-controls"));
    const taken = controls.offsetWidth + (parseFloat(getComputedStyle(row!).columnGap) || 0);
    if (Math.abs(kept - taken) > 0.5) out[`${at}: controls' room ${kept} against ${taken} taken`] = "differs";
  }
  const viewport = document.getElementById("map-viewport");
  const k = viewport ? new DOMMatrix(getComputedStyle(viewport).transform).a : 1;
  return { k, out };
});

const ZOOM_STEPS: ReadonlyArray<{ press: number; name: "reading" | "mid" | "far" }> = [
  { press: 0, name: "reading" },
  { press: 3, name: "mid" },
  { press: 7, name: "far" }
];

for (const picture of PICTURES) {
  test(`${picture.name}: at every zoom scale each directory's box, label and controls keep their layout size`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
      key: PERSISTED_UI_KEY,
      value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, searchStarts: 0 } } })
    });
    await page.goto(`${picture.base}?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "map", perspective: "2d", openDirectories: new Set(picture.open) })}`);
    await page.waitForSelector("#map-container .local-directory-label");
    await localMapStill(page);
    const readings: Record<string, Reading> = {};
    const scales: Record<string, number> = {};
    for (let press = 0; press <= 7; press++) {
      if (press) {
        await page.getByRole("button", { name: "Zoom Out", exact: true }).click();
        await localMapStill(page);
      }
      const step = ZOOM_STEPS.find(candidate => candidate.press === press);
      if (!step) continue;
      const { k, out } = await read(page);
      readings[step.name] = out;
      scales[step.name] = k;
    }
    expect(scales.reading, "Zoom Out shrinks scale from reading to mid").toBeGreaterThan(scales.mid);
    expect(scales.mid, "Zoom Out shrinks scale from mid to far").toBeGreaterThan(scales.far);
    await test.info().attach("directory boxes", { body: JSON.stringify({ scales, readings }, null, 2), contentType: "application/json" });
    const reading = readings.reading;
    expect(Object.keys(reading).some(key => key.startsWith("closed ")), "closed directories were read").toBe(true);
    expect(Object.keys(reading).some(key => key.startsWith("label ")), "opened directories' labels were read").toBe(true);
    for (const step of ["mid", "far"] as const) {
      const changed = Object.entries(readings[step])
        .filter(([key, value]) => value === "differs" || (key in reading && reading[key] !== value))
        .map(([key, value]) => `${key}: ${reading[key] ?? "-"} at reading, ${value} at ${step}`);
      const readingOwn = step === "mid" ? Object.entries(reading).filter(([, value]) => value === "differs").map(([key]) => `${key} at reading`) : [];
      expect.soft([...readingOwn, ...changed], step).toEqual([]);
    }
  });
}
