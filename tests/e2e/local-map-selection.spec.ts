import { expect, test, type CDPSession, type Page } from "@playwright/test";

import { arriveAtReadingSize, localMapStill, localRetainUrl } from "./still-picture";

/**
 * Selecting text on the 2D Local Map, with the page's own mouse, wheel and keyboard. The owner, 2026-11-30, after
 * every card's text on the map stood selected and no press would end it: "We should commit to either letting the user
 * select text like normal or not letting them select text (I favor selecting text. I am a copy-paste monster in most of
 * my work, and it saves me tons of typo grief)." So text on a card is selected as text on a page is; a selection begun
 * on a card stays in that card, since the map's order in the page is not the order a reader sees; a pan never selects;
 * and a press on the map's ground ends a selection (the rule in the design system's Interaction and Accessibility, 2.2).
 *
 * The picture is the rosetta sample program's main file with its neighbours, drawn at reading size so that the cards'
 * names and descriptions are text, whatever this repository's own code grows into.
 */

const ROOT = "tests/integration/programs/typescript/rosetta/src/";

// Wide, so that at reading size the subject's neighbours stand in the frame beside it.
test.use({ viewport: { width: 1920, height: 1080 } });

interface Box { x: number; y: number; w: number; h: number }
interface CardText { id: string; card: Box; name: Box | null; written: string; path: Box | null }

/** What the page's selection holds: its text and how many cards its range touches. */
const selectionNow = (page: Page) => page.evaluate(() => {
  const selection = getSelection()!;
  const range = selection.rangeCount ? selection.getRangeAt(0) : null;
  return {
    collapsed: selection.isCollapsed,
    text: selection.toString(),
    cards: range ? [...document.querySelectorAll(".node-card")].filter(card => range.intersectsNode(card)).map(card => (card as HTMLElement).dataset.id) : []
  };
});

/**
 * The cards standing at least partly in the frame, each with the box of its part in the frame, and the boxes of its
 * name's text and of its description's (their first runs) where they stand wholly in the frame and are drawn as text.
 */
const cardsInFrame = (page: Page): Promise<CardText[]> => page.evaluate(() => {
  const main = document.querySelector("#main")!.getBoundingClientRect();
  const frame = { left: main.left + 10, right: main.right - 10, top: main.top + 70, bottom: main.bottom - 90 };
  const textBox = (element: Element | null): Box | null => {
    if (!element || getComputedStyle(element).visibility === "hidden") return null;
    const range = document.createRange();
    range.selectNodeContents(element);
    const rect = [...range.getClientRects()].find(each => each.width > 12);
    if (!rect || rect.left < frame.left || rect.right > frame.right || rect.top < frame.top || rect.bottom > frame.bottom) return null;
    return { x: rect.left, y: rect.top, w: rect.width, h: rect.height };
  };
  return [...document.querySelectorAll<HTMLElement>("#map-container .node-card")].flatMap(card => {
    const rect = card.getBoundingClientRect();
    const left = Math.max(rect.left, frame.left), right = Math.min(rect.right, frame.right);
    const top = Math.max(rect.top, frame.top), bottom = Math.min(rect.bottom, frame.bottom);
    if (right - left < 40 || bottom - top < 40) return [];
    const text = card.querySelector(".local-file-name-text");
    return [{
      id: card.dataset.id!, card: { x: left, y: top, w: right - left, h: bottom - top },
      name: textBox(text), written: text?.textContent ?? "", path: textBox(card.querySelector(".node-path"))
    }];
  });
});

/** A spot of bare ground in the frame, where a press pans. */
const groundSpot = (page: Page) => page.evaluate(() => {
  const frame = document.querySelector("#main")!.getBoundingClientRect();
  for (let y = frame.bottom - 120; y > frame.top + 90; y -= 23) {
    for (let x = frame.left + 40; x < frame.right - 40; x += 23) {
      const top = document.elementFromPoint(x, y);
      if (!top || !document.querySelector("#view-map")!.contains(top)) continue;
      if (top.closest(".node-card, button, [role=button], input, a, .local-directory-label, .local-directory-closed, .search-bar, .perspective-controls, .map-exit-portals, .wire-answer, .map-cut-signs, path")) continue;
      return { x, y };
    }
  }
  throw new Error("no bare ground in the frame");
});

async function open(page: Page): Promise<CardText[]> {
  // The names and descriptions are text only at reading size: farther out the card draws its name as a held copy.
  await arriveAtReadingSize(page);
  await page.goto(localRetainUrl("/", [`${ROOT}main.ts`]));
  await page.locator(".node-card").first().waitFor();
  await localMapStill(page);
  const cards = await cardsInFrame(page);
  expect(cards.length, "cards in the frame").toBeGreaterThanOrEqual(3);
  expect(cards.filter(card => card.name).length, "cards with their names as text in the frame").toBeGreaterThanOrEqual(1);
  return cards;
}

const middle = (box: Box) => ({ x: box.x + box.w / 2, y: box.y + box.h / 2 });

test("a file's name dragged across inside its card is selected and copied as written", async ({ page, context }) => {
  const cards = await open(page);
  const card = cards.find(each => each.name)!;
  const name = card.name!;
  await page.mouse.move(name.x - 1, name.y + name.h / 2);
  await page.mouse.down();
  await page.mouse.move(name.x + name.w + 2, name.y + name.h / 2, { steps: 10 });
  await page.mouse.up();
  const selected = await selectionNow(page);
  expect(selected.text).toBe(card.written);
  expect(selected.cards).toEqual([card.id]);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.keyboard.press("Control+C");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(card.written);
});

test("a drag begun in a card's path and carried over other cards and the ground selects in that card alone", async ({ page }) => {
  const cards = await open(page);
  // Its path line, plain text. (Not a name, which before 2026-11-30 began no selection at all, being a button; nor the
  // subject's description, where on this sample a drag moved a caret and selected nothing, on the build before too.)
  const first = cards.find(card => card.path)!;
  expect(first, "a card with its path as text in the frame").toBeTruthy();
  const others = cards.filter(card => card !== first);
  const ground = await groundSpot(page);
  const path = first.path!;
  await page.mouse.move(path.x + 2, path.y + path.h / 2);
  await page.mouse.down();
  for (const other of others.slice(0, 3)) await page.mouse.move(middle(other.card).x, middle(other.card).y, { steps: 8 });
  await page.mouse.move(ground.x, ground.y, { steps: 8 });
  const swept = await selectionNow(page);
  // The wheel zooms the map out under the held button, as the owner's hand did, and the drag goes on.
  for (let turn = 0; turn < 3; turn++) await page.mouse.wheel(0, 100);
  await page.mouse.move(ground.x - 60, ground.y + 40, { steps: 8 });
  const held = await selectionNow(page);
  await page.mouse.up();
  const released = await selectionNow(page);
  expect(swept.cards, "over the other cards and the ground").toEqual([first.id]);
  expect(swept.text.length, "what the drag covered in its card").toBeGreaterThan(0);
  // Once the picture has moved under the hand, the selection may have shrunk with the card's text: never grown past it.
  expect(held.cards.filter(id => id !== first.id), "while the button is held, after the wheel").toEqual([]);
  expect(released.cards.filter(id => id !== first.id), "once it is let go").toEqual([]);
});

async function panWithWheel(page: Page): Promise<void> {
  const ground = await groundSpot(page);
  await page.mouse.move(ground.x, ground.y);
  await page.mouse.down();
  await page.mouse.move(ground.x - 120, ground.y - 60, { steps: 6 });
  for (let turn = 0; turn < 3; turn++) await page.mouse.wheel(0, 120);
  await page.mouse.move(ground.x - 200, ground.y + 40, { steps: 6 });
  await page.mouse.move(ground.x - 80, ground.y + 80, { steps: 6 });
  await page.mouse.up();
}

test("a pan never selects, with the wheel turned while the button is held, on a quick page and a slow one", async ({ page }) => {
  await open(page);
  await panWithWheel(page);
  expect(await selectionNow(page), "a quick page").toMatchObject({ collapsed: true, text: "" });
  const cdp: CDPSession = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 6 });
  try {
    await panWithWheel(page);
    expect(await selectionNow(page), "a page six times slower").toMatchObject({ collapsed: true, text: "" });
  } finally {
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  }
});

test("a press on the ground ends a standing selection, the owner's every card's text among them, whether or not it pans", async ({ page }) => {
  await open(page);
  const ground = await groundSpot(page);
  // The owner's state, every card's text selected, set by script: how a hand came to it is the other cases' subject.
  const everyCard = async (): Promise<void> => {
    await page.evaluate(() => getSelection()!.selectAllChildren(document.querySelector("#map-container")!));
    expect((await selectionNow(page)).cards.length).toBeGreaterThanOrEqual(3);
  };
  await everyCard();
  await page.mouse.click(ground.x, ground.y);
  expect(await selectionNow(page), "a click on the ground").toMatchObject({ collapsed: true, text: "" });
  await everyCard();
  await page.mouse.move(ground.x, ground.y);
  await page.mouse.down();
  await page.mouse.move(ground.x - 80, ground.y - 30, { steps: 6 });
  await page.mouse.up();
  expect(await selectionNow(page), "a pan from the ground").toMatchObject({ collapsed: true, text: "" });
});

test("a press held on a card is let go when the window loses focus, its release never come: the card holds nothing and the sidebar's words stay selectable", async ({ page }) => {
  const cards = await open(page);
  const path = cards.find(card => card.path)!.path!;
  const line = page.locator("#context-bar > div:nth-child(2)");
  // Whatever holds a drag to its card: the pointer's capture by a card (since the second round of 2026-11-30), or a
  // class on the body that made the rest of the page unselectable (the first form, which this case was written against).
  const hold = () => page.evaluate(() => ({
    captured: [...document.querySelectorAll(".node-card")].some(card => card.hasPointerCapture(1)),
    sidebarSelectable: getComputedStyle(document.querySelector("#context-bar > div:nth-child(2)")!).userSelect !== "none"
  }));
  // A drag on a card's path: the card holds it.
  await page.mouse.move(path.x + 2, path.y + path.h / 2);
  await page.mouse.down();
  await page.mouse.move(path.x + 40, path.y + path.h / 2, { steps: 4 });
  const held = await hold();
  expect(held.captured || !held.sidebarSelectable, "the drag is held to its card").toBe(true);
  // The window loses focus before any release arrives: no release is sent, only the focus goes.
  await page.evaluate(() => window.dispatchEvent(new FocusEvent("blur")));
  expect(await hold(), "the hold is let go").toEqual({ captured: false, sidebarSelectable: true });
  await page.mouse.up();
  // And the sidebar's context line is selected by a drag along its first line, as a page's words are.
  const first = await line.evaluate(element => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const rect = range.getClientRects()[0];
    return { x: rect.left, y: rect.top + rect.height / 2, right: rect.right };
  });
  await page.mouse.move(first.x + 1, first.y);
  await page.mouse.down();
  await page.mouse.move(first.right - 1, first.y, { steps: 8 });
  await page.mouse.up();
  expect(await page.evaluate(() => getSelection()!.toString())).toContain("Context");
});

/** The picture wheeled out to the connections look, still, with the cards and their texts read afresh. */
async function atConnections(page: Page): Promise<void> {
  await open(page);
  const frame = (await page.locator("#main").boundingBox())!;
  for (let turn = 0; turn < 30 && await page.locator("#map-container").getAttribute("data-look") !== "connections"; turn++) {
    await page.mouse.move(frame.x + frame.width / 2, frame.y + frame.height / 2);
    await page.mouse.wheel(0, 120);
    await page.waitForTimeout(200);
  }
  await expect(page.locator("#map-container")).toHaveAttribute("data-look", "connections");
  await localMapStill(page);
}

/** A symbol's name drawn whole as text at the look, the first line's box from its first letter to its last. */
const symbolName = (page: Page) => page.evaluate(() => {
  const main = document.querySelector("#main")!.getBoundingClientRect();
  for (const label of document.querySelectorAll<HTMLElement>("#map-container .node-card .symbol-row:not(.internals-row):not(.local-name-cut) .symbol-label-text")) {
    if (getComputedStyle(label).visibility !== "visible") continue;
    const range = document.createRange();
    range.selectNodeContents(label);
    const rects = [...range.getClientRects()].filter(rect => rect.width > 2);
    if (rects.length === 0 || new Set(rects.map(rect => Math.round(rect.top))).size !== 1) continue;
    const left = rects[0].left, right = Math.max(...rects.map(rect => rect.right)), y = rects[0].top + rects[0].height / 2;
    if (left < main.left + 20 || right > main.right - 20 || y < main.top + 80 || y > main.bottom - 100) continue;
    const card = label.closest<HTMLElement>(".node-card")!;
    if (document.elementFromPoint(left + 1, y)?.closest(".node-card") !== card) continue;
    return { left, right, y, written: label.textContent ?? "", card: card.dataset.id! };
  }
  return null;
});

test("at the connections look a symbol's name dragged across inside its card reads back as written", async ({ page }) => {
  await atConnections(page);
  const name = await symbolName(page);
  expect(name, "a symbol's name drawn whole in the frame").not.toBeNull();
  // From its first letter: a row's name begins beside the row's dot, which is not text.
  await page.mouse.move(name!.left + 1, name!.y);
  await page.mouse.down();
  await page.mouse.move(name!.right + 1, name!.y, { steps: 10 });
  await page.mouse.up();
  const selected = await selectionNow(page);
  expect(selected.text).toBe(name!.written);
  expect(selected.cards).toEqual([name!.card]);
});

test("at the connections look a drag that leaves the card keeps what it selected there, onto the ground and over another card", async ({ page }) => {
  await atConnections(page);
  const name = await symbolName(page);
  expect(name, "a symbol's name drawn whole in the frame").not.toBeNull();
  const ground = await groundSpot(page);
  const other = (await cardsInFrame(page)).find(card => card.id !== name!.card);
  expect(other, "another card in the frame").toBeTruthy();
  for (const away of [ground, middle(other!.card)]) {
    await page.evaluate(() => getSelection()!.removeAllRanges());
    await page.mouse.move(name!.left + 1, name!.y);
    await page.mouse.down();
    await page.mouse.move(name!.right + 1, name!.y, { steps: 8 });
    await page.mouse.move(away.x, away.y, { steps: 10 });
    await page.mouse.up();
    const selected = await selectionNow(page);
    expect(selected.text, "what the drag selected in its card").toContain(name!.written);
    expect(selected.cards, "and nothing outside it").toEqual([name!.card]);
  }
});
