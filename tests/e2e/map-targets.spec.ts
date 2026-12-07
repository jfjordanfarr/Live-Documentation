import { expect, test, type Page } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT, type UrlStateSnapshot } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { AT_READING_SIZE, localMapStill } from "./still-picture";

/**
 * Every control on the 2D map can be pressed (the owner, 2026-12-01: "Anything which can be interacted with should not
 * be so small or thin that it cannot be reasonably clicked or tapped"; the design system's Targets, 24 by 24 CSS px).
 * What a press lands on is read from the browser's own hit test, not from a control's box: a control's press area may
 * be larger than its box (an out-of-flow region laid behind it, which no layout sees) or smaller (where something lies
 * over it). From each control's centre the hit test is walked out across and down until it lands on something else;
 * a control passes when both runs are at least 24 px, or, where controls stand closer than that to each other, when a
 * 24 px circle centred on its press area meets no other control. That is the first clause of WCAG 2.2 criterion
 * 2.5.8's spacing exception; its second, that the circles of two undersized targets not meet each other, is not held
 * here: a row's Read, Pin and More stand at a pitch of 21 px and a card's controls at 22, where it asks 24. A control
 * the press lands on at its centre is the least it must be; one covered there by anything of the map fails outright.
 * A control that holds this one, or that this one is laid on (a card's controls stand on the room its name's button
 * keeps for them), is not "another control" for the circle. A press area larger than its box must also take no drag
 * that begins on words a person can select. Controls are what the page makes pressable: buttons, links, the focusable,
 * and a closed directory's box, which a press anywhere on opens (card-factory.ts's createClosedDirectory); the box's
 * name, which opens it too, is pressed through the box.
 */
test.use({ viewport: { width: 1440, height: 960 }, deviceScaleFactor: 1 });

const MIN = 24;
const payment = "PaymentService/PaymentService.cs";

interface Picture { name: string; base: string; snapshot: Partial<UrlStateSnapshot>; directories?: boolean }

const PICTURES: Picture[] = [
  // The December 1 audit's picture: this repository's client directory opened, its files as the directory draws them,
  // its subdirectories closed boxes, and its label's line with More and the ancestry control.
  { name: "this repository, the client directory opened", base: "/", snapshot: { openDirectories: new Set(["packages/explorer/src/client"]) }, directories: true },
  // A file pinned whole, every row drawn with its name, its badges, its Read, Pin and More.
  { name: "the estate, a file pinned whole", base: "/samples/estate/", snapshot: { selectedNodeId: payment, pinSet: { entries: [{ nodeId: payment, symbol: "*" }] } } },
  // A directory opened on the estate, its label's controls and its subdirectory's closed box.
  { name: "the estate, PaymentService opened", base: "/samples/estate/", snapshot: { openDirectories: new Set(["PaymentService"]) }, directories: true }
];

/** One control that fails, as the hit test found it. */
interface Failure { label: string; across: number; down: number; covered: boolean; meets: string | null }
/** `directories`: how many of the controls measured were a closed box or its More, or an opened directory's More or ancestry control. */
interface Census { targets: number; directories: number; failures: Failure[]; boxesUnder: { 24: number; 16: number; 8: number } }

/**
 * Measures every visible control in the map's frame. Also counts, page-wide, the controls whose drawn box is under 24,
 * 16 and 8 px on its shorter side, the December 1 audit's measure, which cannot see a press area laid outside a box.
 */
async function census(page: Page): Promise<Census> {
  return page.evaluate((min) => {
    const TARGET = "button:not([disabled]), a[href], [role=\"button\"], [role=\"menuitem\"], summary, input:not([type=\"hidden\"]), select, textarea, [tabindex]:not([tabindex=\"-1\"]), .local-directory-closed";
    const visible = (element: Element): boolean => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    };
    const boxesUnder = { 24: 0, 16: 0, 8: 0 };
    for (const element of document.querySelectorAll(TARGET)) {
      if (!visible(element)) continue;
      const rect = element.getBoundingClientRect();
      if (rect.right < 0 || rect.bottom < 0 || rect.left > innerWidth || rect.top > innerHeight) continue;
      const side = Math.min(rect.width, rect.height);
      if (side < 24) boxesUnder[24]++;
      if (side < 16) boxesUnder[16]++;
      if (side < 8) boxesUnder[8]++;
    }
    // Measure the clipped map frame (#view-map ends 70 px above the bottom toolbar via overflow: clip), not the
    // unclipped transformed canvas (#map-container) which extends past #view-map's bottom border.
    const frame = document.querySelector("#view-map")!.getBoundingClientRect();
    const left = Math.max(0, frame.left), top = Math.max(0, frame.top), right = Math.min(innerWidth, frame.right), bottom = Math.min(innerHeight, frame.bottom);
    const owner = (x: number, y: number): Element | null => document.elementFromPoint(x, y)?.closest(TARGET) ?? null;
    const label = (element: Element): string => element.getAttribute("aria-label") ?? element.textContent?.trim().slice(0, 40) ?? element.className.toString();
    const failures: Array<{ label: string; across: number; down: number; covered: boolean; meets: string | null }> = [];
    let targets = 0, directories = 0;
    for (const element of document.querySelectorAll("#map-container :is(" + TARGET + ")")) {
      if (!visible(element)) continue;
      const rect = element.getBoundingClientRect();
      const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
      // Whole in the frame, with room around it for the walk: a control at the frame's edge is met when panned to.
      if (cx - min < left || cx + min > right || cy - min < top || cy + min > bottom) continue;
      // A control clipped out of sight, as a link in the part of a description its slot does not show, is not drawn.
      let clipped = false;
      for (let at = element.parentElement; at && !clipped; at = at.parentElement) {
        const style = getComputedStyle(at);
        if (style.overflowX === "visible" && style.overflowY === "visible") continue;
        const box = at.getBoundingClientRect();
        clipped = cx < box.left || cx > box.right || cy < box.top || cy > box.bottom;
      }
      if (clipped) continue;
      // Under the frame's own furniture (the toolbar, the zoom buttons, the edges' shades, the pin tray), it is met when
      // panned to; the map's own layer covering a control is the map's fault and counts.
      const hit = document.elementFromPoint(cx, cy);
      if (!hit?.closest("#map-viewport")) continue;
      // A closed directory's name opens it as a press anywhere on its box does (one listener for both, card-factory.ts's
      // createClosedDirectory): the box is measured as the control, and the name, its handle for the keyboard, is the
      // same act through it, WCAG 2.5.8's equivalent.
      if (element.matches(".local-directory-closed > .local-directory-closed__name")) continue;
      targets++;
      if (element.matches(".local-directory-closed, .local-directory-actions, .local-directory-controls > button")) directories++;
      // A control laid inside a larger one that a press anywhere on works, as a closed directory's name in its box, is
      // pressed through that one where its own area ends.
      const atCentre = owner(cx, cy);
      if (atCentre && atCentre !== element && (atCentre.contains(element) || element.contains(atCentre))) continue;
      if (atCentre !== element) {
        failures.push({ label: label(element), across: 0, down: 0, covered: true, meets: owner(cx, cy) ? label(owner(cx, cy)!) : `${hit.tagName.toLowerCase()}.${[...hit.classList].join(".")}` });
        continue;
      }
      const walk = (dx: number, dy: number): number => {
        let reach = 0;
        while (reach < 40 && owner(cx + dx * (reach + 0.5), cy + dy * (reach + 0.5)) === element) reach += 0.5;
        return reach;
      };
      const l = walk(-1, 0), r = walk(1, 0), u = walk(0, -1), d = walk(0, 1);
      const across = l + r, down = u + d;
      // A press area larger than its box takes no drag that begins on another element's words (the owner copies text
      // out of cards; a drag that began on a hit box laid over a name selected nothing, 2026-12-02). Allow 0.5 px for
      // Chromium's integer-pixel hit-test snapping on subpixel-positioned boxes (e.g. an inline link starting at .283
      // whose hit test rounds to the shared integer pixel without any expanded ::after press area), matching the 0.5 px
      // tolerance used for target dimensions and containment below.
      const reached: Array<[number, number]> = [];
      for (let y = Math.ceil(cy - u); y <= cy + d; y++) {
        for (let x = Math.ceil(cx - l); x <= cx + r; x++) {
          if (x >= rect.left - 0.5 && x <= rect.right + 0.5 && y >= rect.top - 0.5 && y <= rect.bottom + 0.5) continue;
          if (owner(x, y) === element) reached.push([x, y]);
        }
      }
      // What lies under each point the area reaches past its box, read with the control out of the hit test: a word
      // there, drawn and selectable, is a word whose drag the area would take.
      let over: string | null = null;
      const pointer = (element as HTMLElement).style.pointerEvents;
      (element as HTMLElement).style.pointerEvents = "none";
      for (const [x, y] of reached) {
        const caret = document.caretPositionFromPoint(x, y);
        const node = caret?.offsetNode;
        if (!node || node.nodeType !== Node.TEXT_NODE || element.contains(node) || !node.textContent?.trim()) continue;
        const parent = node.parentElement!;
        // The caret snaps to the nearest word, and a word clipped out of sight still has its place: the word counts only
        // where the hit test itself meets the element that draws it.
        const under = document.elementFromPoint(x, y);
        if (!under || !(under === parent || parent.contains(under))) continue;
        // Words a drag selects: not those a drag presses, inside another control, unless it is text as well (a name).
        const select = getComputedStyle(parent).userSelect;
        if (select === "none" || !visible(parent) || (parent.closest(TARGET) && select !== "text")) continue;
        const range = document.createRange();
        const at = Math.min(caret.offset, node.textContent.length - 1);
        range.setStart(node, Math.max(0, at - 1));
        range.setEnd(node, Math.min(node.textContent.length, at + 1));
        if ([...range.getClientRects()].some(box => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom)) {
          over = node.textContent.trim().slice(0, 40);
          break;
        }
      }
      (element as HTMLElement).style.pointerEvents = pointer;
      if (over) { failures.push({ label: label(element), across, down, covered: false, meets: `the words "${over}"` }); continue; }
      if (across >= min - 0.5 && down >= min - 0.5) continue;
      // Standing clear: a circle of 24 px centred on the press area meets no other control.
      const ox = cx + (r - l) / 2, oy = cy + (d - u) / 2;
      let meets: string | null = null;
      for (let y = -min / 2; y <= min / 2 && !meets; y++) {
        for (let x = -min / 2; x <= min / 2 && !meets; x++) {
          if (x * x + y * y >= (min / 2) * (min / 2)) continue;
          if (!document.elementFromPoint(ox + x, oy + y)?.closest("#map-viewport")) continue;
          const other = owner(ox + x, oy + y);
          if (!other || other === element || other.contains(element)) continue;
          // A control laid on a larger one, as a card's controls on the room its name's button keeps for them, stands
          // within that one rather than beside it.
          const under = other.getBoundingClientRect();
          if (under.left <= rect.left + 0.5 && under.right >= rect.right - 0.5 && under.top <= rect.top + 0.5 && under.bottom >= rect.bottom - 0.5) continue;
          meets = label(other);
        }
      }
      if (meets) failures.push({ label: label(element), across, down, covered: false, meets });
    }
    return { targets, directories, failures, boxesUnder };
  }, MIN);
}

for (const picture of PICTURES) {
  test(`${picture.name}: at the reading look and the connections look every control on the map can be pressed`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
      key: PERSISTED_UI_KEY,
      value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, searchStarts: 0 } } })
    });
    await page.goto(`${picture.base}?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "map", perspective: "2d", ...picture.snapshot })}`);
    await page.waitForSelector("#map-container .node-card");
    await localMapStill(page);
    const looks: Record<string, Census> = {};
    looks.reading = await census(page);
    // The connections look begins at the third press out (zoom-looks.spec.ts).
    for (let press = 0; press < 3; press++) {
      await page.getByRole("button", { name: "Zoom Out", exact: true }).click();
      await localMapStill(page);
    }
    expect(await page.locator("#map-container").getAttribute("data-lod")).toBe("far");
    looks.connections = await census(page);
    await test.info().attach("census", { body: JSON.stringify(looks, null, 2), contentType: "application/json" });
    for (const [look, found] of Object.entries(looks)) {
      test.info().annotations.push({ type: look, description: `${found.targets} controls in the frame (${found.directories} of directories), ${found.failures.length} that cannot be pressed; drawn boxes under 24/16/8 px page-wide: ${found.boxesUnder[24]}/${found.boxesUnder[16]}/${found.boxesUnder[8]}` });
      expect(found.targets, `${look}: controls were measured`).toBeGreaterThan(0);
      if (picture.directories) expect(found.directories, `${look}: directories' controls were measured`).toBeGreaterThan(0);
    }
    for (const [look, found] of Object.entries(looks)) expect(found.failures, look).toEqual([]);
  });
}
