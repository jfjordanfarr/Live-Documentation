import { expect, test, type CDPSession, type Page } from "@playwright/test";

import { roomReady } from "./plan-zoom";
import { localMapStill, localRetainUrl, showEveryConnection } from "./still-picture";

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
interface CardText { id: string; card: Box; name: Box | null; written: string; words: Box | null }

/** What the page's selection holds: its text, and the cards some of that text is of. */
const selectionNow = (page: Page) => page.evaluate(() => {
  const selection = getSelection()!;
  const range = selection.rangeCount ? selection.getRangeAt(0) : null;
  return {
    collapsed: selection.isCollapsed,
    text: selection.toString(),
    cards: range ? [...document.querySelectorAll<HTMLElement>("#map-container :is(.node-card, .thing-card)")].filter(card => {
      if (!range.intersectsNode(card)) return false;
      const part = document.createRange();
      part.selectNodeContents(card);
      if (part.compareBoundaryPoints(Range.START_TO_START, range) < 0) part.setStart(range.startContainer, range.startOffset);
      if (part.compareBoundaryPoints(Range.END_TO_END, range) > 0) part.setEnd(range.endContainer, range.endOffset);
      return part.toString().trim() !== "";
    }).map(card => card.dataset.id ?? card.dataset.sheet ?? card.dataset.directory) : []
  };
});

/**
 * The cards standing at least partly in the frame, each with the box of its part in the frame, and the boxes of its
 * name's text and of its author's words (their first runs) where they stand wholly in the frame and are drawn as text.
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
      name: textBox(text), written: text?.textContent ?? "", words: textBox(card.querySelector(".thing-about"))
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

async function open(page: Page, subject = "main.ts", connections = false): Promise<CardText[]> {
  // The names and descriptions are text only at reading size: farther out the card draws its name as a held copy.
  if (connections) await showEveryConnection(page);
  await page.goto(localRetainUrl("/", [`${ROOT}${subject}`]));
  await page.locator(".node-card").first().waitFor();
  await localMapStill(page);
  const cards = await cardsInFrame(page);
  expect(cards.length, "cards in the frame").toBeGreaterThanOrEqual(2);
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

test("a drag begun in a card's own words and carried over other cards and the ground selects in that card alone", async ({ page }) => {
  const cards = await open(page);
  // What its author wrote, plain text. (Not a name, which before 2026-11-30 began no selection at all, being a button.)
  const first = cards.find(card => card.words)!;
  expect(first, "a card with its author's words as text in the frame").toBeTruthy();
  const others = cards.filter(card => card !== first);
  const ground = await groundSpot(page);
  const path = first.words!;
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

test("a press held on a card is let go when the window loses focus, its release never come: the card holds nothing and the page's words stay selectable", async ({ page }) => {
  const cards = await open(page);
  const path = cards.find(card => card.words)!.words!;
  // Whatever holds a drag to its card: the pointer's capture by a card (since the second round of 2026-11-30), or a
  // class on the body that made the rest of the page unselectable (the first form, which this case was written against).
  const hold = () => page.evaluate(() => ({
    captured: [...document.querySelectorAll(".node-card")].some(card => card.hasPointerCapture(1)),
    pageSelectable: getComputedStyle(document.body).userSelect !== "none"
  }));
  // A drag on a card's words: the card holds it.
  await page.mouse.move(path.x + 2, path.y + path.h / 2);
  await page.mouse.down();
  await page.mouse.move(path.x + 40, path.y + path.h / 2, { steps: 4 });
  const held = await hold();
  expect(held.captured || !held.pageSelectable, "the drag is held to its card").toBe(true);
  // The window loses focus before any release arrives: no release is sent, only the focus goes.
  await page.evaluate(() => window.dispatchEvent(new FocusEvent("blur")));
  expect(await hold(), "the hold is let go").toEqual({ captured: false, pageSelectable: true });
  await page.mouse.up();
  // And a fresh drag along the same line selects its words, as a page's words are.
  await page.evaluate(() => getSelection()!.removeAllRanges());
  await page.mouse.move(path.x + 2, path.y + path.h / 2);
  await page.mouse.down();
  await page.mouse.move(path.x + 40, path.y + path.h / 2, { steps: 8 });
  await page.mouse.up();
  expect((await selectionNow(page)).text.length, "a drag after the abandoned press selects again").toBeGreaterThan(0);
});

/** Stop between reading size and the schematic overview, where the actual row names are still selectable. */
async function zoomedOut(page: Page, subject = "main.ts", connections = false): Promise<void> {
  await open(page, subject, connections);
  const frame = (await page.locator("#main").boundingBox())!;
  const scale = () => page.locator("#map-viewport").evaluate(el => new DOMMatrix(getComputedStyle(el).transform).a);
  await page.mouse.move(frame.x + frame.width / 2, frame.y + frame.height / 2);
  // At 180 ms a moving picture read 0.724 instead of 0.706 and the next wheel step hid the names.
  let k = await scale();
  for (let turn = 0; k > 0.72 && turn < 20; turn++) {
    await page.mouse.wheel(0, 120);
    await expect.poll(scale).toBeLessThan(k);
    await localMapStill(page);
    k = await scale();
  }
  expect(k).toBeGreaterThan(0.67);
  expect(k).toBeLessThanOrEqual(0.72);
}

/** A symbol's name drawn whole as text, the first line's box from its first letter to its last. */
const symbolName = (page: Page, requireFlankingCards = false) => page.evaluate(needFlanks => {
  const main = document.querySelector("#main")!.getBoundingClientRect();
  const visibleCards = [...document.querySelectorAll<HTMLElement>("#map-container .node-card")].map(el => ({
    id: el.dataset.id!,
    rect: el.getBoundingClientRect()
  })).filter(c => c.rect.right > main.left + 10 && c.rect.left < main.right - 10 && c.rect.bottom > main.top + 70 && c.rect.top < main.bottom - 90);
  for (const label of document.querySelectorAll<HTMLElement>("#map-container .node-card .symbol-row .symbol-label-text")) {
    if (getComputedStyle(label).visibility !== "visible") continue;
    const range = document.createRange();
    range.selectNodeContents(label);
    const rects = [...range.getClientRects()].filter(rect => rect.width > 2);
    if (rects.length === 0 || new Set(rects.map(rect => Math.round(rect.top))).size !== 1) continue;
    const left = rects[0].left, right = Math.max(...rects.map(rect => rect.right)), y = rects[0].top + rects[0].height / 2;
    if (left < main.left + 20 || right > main.right - 20 || y < main.top + 80 || y > main.bottom - 100) continue;
    const card = label.closest<HTMLElement>(".node-card")!;
    if (document.elementFromPoint(left + 1, y)?.closest(".node-card") !== card) continue;
    if (needFlanks) {
      const hasBefore = visibleCards.some(c => c.id !== card.dataset.id && c.rect.right < left);
      const hasAfter = visibleCards.some(c => c.id !== card.dataset.id && c.rect.left > right);
      if (!hasBefore || !hasAfter) continue;
    }
    return { left, right, y, written: label.textContent ?? "", card: card.dataset.id! };
  }
  return null;
}, requireFlankingCards);

test("when zoomed out, a symbol's name dragged across inside its card reads back as written", async ({ page }) => {
  await zoomedOut(page);
  // As below: this hand waits for the page at each step, and held up at its first it would ask for the name's menu.
  await roomReady(page);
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

test("a hand that is slow over the first letter selects, and no menu comes between", async ({ page }) => {
  await zoomedOut(page);
  await roomReady(page);
  const name = await symbolName(page);
  expect(name, "a symbol's name drawn whole in the frame").not.toBeNull();
  await page.mouse.move(name!.left + 1, name!.y);
  await page.mouse.down();
  await page.mouse.move(name!.left + 6, name!.y, { steps: 3 });
  expect((await selectionNow(page)).text, "the first letter is chosen, within the 6 px a click may wander").toBe(name!.written[0]);
  await page.waitForTimeout(900);
  await expect(page.locator(".item-menu:visible")).toHaveCount(0);
  await page.mouse.move(name!.right + 1, name!.y, { steps: 10 });
  await page.mouse.up();
  expect((await selectionNow(page)).text).toBe(name!.written);
  // Held where it is, the same press asks for the menu, on a name that is still selected as on any.
  await page.mouse.move(name!.left + 1, name!.y);
  await page.mouse.down();
  await expect(page.locator(".item-menu:visible")).toHaveCount(1);
  await page.mouse.up();
});

/**
 * A drag begun on a name's first letter, carried across it and then away. Where it is let go decides, as on any page,
 * which way the selection runs from where it began: let go after the name (below the card, or on a card to its right)
 * it holds the name; let go before it (on a card to its left, level with the row) it runs backward from the name's first
 * letter and so holds what lies before the name in its card, not the name. Restated on 2026-12-02 from a case that let go
 * on the first other card in the page's order and asked for the name every time: since December 1's layout that card
 * stands to the left, and the case asked for what no page gives (the plain page below shows it). What the owner asked
 * for on 2026-11-30 holds in every direction: the selection stays in the card it began in.
 */
test("when zoomed out, a drag that leaves the card stays in it, and keeps the name when let go after it, onto the ground or over another card", async ({ page }) => {
  // Each step of this hand waits for the page: held up at the first, it would rest on the name long enough to ask for its menu.
  // With every connection shown the cards between other cards keep the rows whose names are dragged here.
  await zoomedOut(page, "main.ts", true);
  await roomReady(page);
  const name = await symbolName(page, true);
  expect(name, "a symbol's name drawn whole in the frame").not.toBeNull();
  const ground = await groundSpot(page);
  // The spot is found from the frame's foot up, so it lies below the name: after it in the card's lines.
  expect(ground.y, "bare ground below the name").toBeGreaterThan(name!.y + 40);
  const cards = (await cardsInFrame(page)).filter(card => card.id !== name!.card);
  const after = cards.find(card => card.card.x > name!.right);
  const before = cards.find(card => card.card.x + card.card.w < name!.left);
  expect(after, "another card in the frame after the name").toBeTruthy();
  expect(before, "another card in the frame before the name").toBeTruthy();
  const legs = [
    { where: "the ground below the name", at: ground, keepsName: true },
    { where: "a card after the name", at: { x: middle(after!.card).x, y: Math.max(middle(after!.card).y, name!.y) }, keepsName: true },
    { where: "a card before the name", at: { x: middle(before!.card).x, y: name!.y }, keepsName: false }
  ];
  for (const leg of legs) {
    await page.evaluate(() => getSelection()!.removeAllRanges());
    await page.mouse.move(name!.left + 1, name!.y);
    await page.mouse.down();
    await page.mouse.move(name!.right + 1, name!.y, { steps: 8 });
    await page.mouse.move(leg.at.x, leg.at.y, { steps: 10 });
    await page.mouse.up();
    const selected = await selectionNow(page);
    if (leg.keepsName) expect(selected.text, `let go on ${leg.where}: what the drag selected in its card`).toContain(name!.written);
    else expect(selected.text, `let go on ${leg.where}: the selection runs backward from the name, as a page's does`).not.toContain(name!.written);
    // Let go before the first name of a line, the selection may hold nothing at all.
    expect(leg.keepsName ? selected.cards : selected.cards.filter(id => id !== name!.card), `let go on ${leg.where}: nothing outside the card`).toEqual(leg.keepsName ? [name!.card] : []);
  }
});

test("a plain page does the same: a drag across a word and then back past its start drops the word", async ({ page }) => {
  // The oracle for the case above, with no map, no capture and no stylesheet of ours.
  await page.setContent(`<p style="font: 20px sans-serif; margin: 100px 400px">before <span id="word">run</span> after</p>`);
  const box = (await page.locator("#word").boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + 1, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width + 1, y, { steps: 8 });
  expect(await page.evaluate(() => getSelection()!.toString())).toBe("run");
  await page.mouse.move(box.x - 300, y, { steps: 10 });
  await page.mouse.up();
  expect(await page.evaluate(() => getSelection()!.toString())).toBe("before ");
});

/**
 * Every kind of text a card draws as text at a look, dragged across from its first letter to the end of its first word,
 * reads back as written: the file's name and a description at reading size, a symbol's name at the reading and
 * connections looks, and whatever the overview draws as text. A box laid over text to enlarge a control's hit area takes
 * the press from the letters (December 1, a symbol's name: a drag began on the empty box and selected nothing); this case
 * finds any such box, at every look.
 */
for (const phase of ["reading", "zoomed out"] as const) {
  test(`at ${phase} scale a drag across each kind of a card's text reads back as written`, async ({ page }) => {
    // Under Pure-GPU Monotonic 2D Zoom, every file name, symbol name, and description remains real selectable text.
    if (phase === "reading") await open(page, "processor.ts");
    else await zoomedOut(page, "processor.ts");
    const kinds = {
      "file name": ".local-file-name-text",
      "symbol name": ".symbol-row .symbol-label-text",
      description: ".thing-about"
    };
    const wordsNow = () => page.evaluate(kinds => {
      const main = document.querySelector("#main")!.getBoundingClientRect();
      const found: Record<string, { left: number; right: number; y: number; word: string; card: string; top: string }> = {};
      for (const [kind, selector] of Object.entries(kinds)) {
        for (const element of document.querySelectorAll<HTMLElement>(`#map-container .node-card ${selector}`)) {
          if (getComputedStyle(element).visibility !== "visible") continue;
          const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
          const text = walker.nextNode() as Text | null;
          const word = text?.data.match(/^[A-Za-z0-9_]+/u)?.[0];
          if (!text || !word || word.length < 2) continue;
          const range = document.createRange();
          range.setStart(text, 0);
          range.setEnd(text, word.length);
          const rect = range.getBoundingClientRect();
          if (rect.width < 4 || rect.left < main.left + 20 || rect.right > main.right - 20 || rect.top < main.top + 80 || rect.bottom > main.bottom - 100) continue;
          const card = element.closest<HTMLElement>(".node-card")!;
          const y = rect.top + rect.height / 2;
          const top = document.elementFromPoint(rect.left + 1, y);
          if (!top || top.closest(".node-card") !== card) continue;
          found[kind] = { left: rect.left, right: rect.right, y, word, card: card.dataset.id!, top: `${top.tagName.toLowerCase()}.${[...top.classList].join(".")}` };
          break;
        }
      }
      return found;
    }, kinds);
    const expected = ["file name", "symbol name", "description"];
    const first = await wordsNow();
    for (const kind of expected) expect(first[kind], `a ${kind} drawn as text in the frame (${phase})`).toBeTruthy();
    for (const kind of Object.keys(first)) {
      await page.evaluate(() => getSelection()!.removeAllRanges());
      await localMapStill(page);
      const now = await wordsNow();
      if (!(kind in now)) { expect.soft(Object.keys(now), `a ${kind} still drawn as text after the drags before it`).toContain(kind); continue; }
      const at = now[kind];
      // Start near the leading edge of the first glyph (at zoomed-out scale a narrow glyph like 't' is ~2 px wide, so +1 px lands past its midpoint).
      await page.mouse.move(at.left + 0.25, at.y);
      await page.mouse.down();
      await page.mouse.move(at.right + 0.5, at.y, { steps: 8 });
      await page.mouse.up();
      const selected = await selectionNow(page);
      const where = `at ${phase}, a ${kind} (${at.word} in ${at.card.split("/").pop()}; the press landed on ${at.top})`;
      expect.soft(selected.text, `${where}: what a drag across its first word selected`).toBe(at.word);
      expect.soft(selected.cards, `${where}: the selection in its card`).toEqual([at.card]);
    }
  });
}
