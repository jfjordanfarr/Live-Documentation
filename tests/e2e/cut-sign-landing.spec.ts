import { expect, test, type Page } from "@playwright/test";

import { localMapStill } from "./still-picture";

/**
 * A count at the frame's edge, pressed, lands where what it counted can be seen (Tuning → 2D Layout → Cut Counted, on
 * by default since 2026-11-24). Blind testers on 2026-12-03 pinned a file from the search, pressed "‹ 15" at the left
 * edge and were shown an empty map (the strangers-on-code-like-theirs record of that day). The case reads the picture
 * as it is drawn: each count must be the number of the watched step's cards past its edge, and a press must bring at
 * least one of those cards wholly into the frame, the count falling by at least as many as came in.
 *
 * Read on the estate sample, the suite's own small picture, by the road the testers took: the first picture, whose
 * counts watch the top level, then a file chosen in the search with Enter, which lays the picture out again under them.
 */

interface Box { left: number; top: number; right: number; bottom: number }
type Edge = "left" | "right" | "top" | "bottom";

/** What the page says at its edges, and the watched step's cards as drawn, each by the edge it lies farthest past. */
const read = (page: Page) => page.evaluate(() => {
  const map = document.querySelector<HTMLElement>("#map-container")!;
  const frame = document.querySelector(".map-cut-signs")!.getBoundingClientRect();
  const of = map.dataset.cutOf ?? null;
  const scope = of === "/" ? map.querySelector(".local-directory-root") ?? map
    : of?.endsWith("/") ? map.querySelector(`.local-directory-label[data-directory="${CSS.escape(of.slice(0, -1))}"]`)?.closest(".local-directory-band") ?? null
      : of ? map.querySelector(`.node-card[data-id="${CSS.escape(of)}"]`)?.parentElement ?? null : null;
  const elements = !scope ? [] : of && !of.endsWith("/") ? [...scope.querySelectorAll<HTMLElement>(`.node-card[data-id="${CSS.escape(of)}"]`)]
    : [...scope.querySelectorAll<HTMLElement>(".node-card[data-id], .local-directory-closed[data-directory]")];
  const cards = elements.map(element => {
    const rect = element.getBoundingClientRect();
    const beyond: Array<[string, number]> = [["left", frame.left - rect.left], ["right", rect.right - frame.right], ["top", frame.top - rect.top], ["bottom", rect.bottom - frame.bottom]];
    const farthest = beyond.filter(([, by]) => by > 0.5).sort((a, b) => b[1] - a[1])[0];
    return { key: element.dataset.id ?? element.dataset.directory!, past: farthest?.[0] ?? null, box: { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom } };
  });
  const said = Object.fromEntries([...document.querySelectorAll<HTMLElement>(".map-cut-sign:not([hidden])")].map(sign => [sign.dataset.edge!, Number(sign.textContent)]));
  const past: Record<string, number> = {};
  for (const card of cards) if (card.past) past[card.past] = (past[card.past] ?? 0) + 1;
  return { of, said: said as Record<string, number>, past, cards, frame: { left: frame.left, top: frame.top, right: frame.right, bottom: frame.bottom },
    camera: getComputedStyle(document.querySelector("#map-viewport")!).transform };
});

/** The estate's first picture, then PaymentsContext.cs chosen in the search with Enter, at rest. */
async function arrive(page: Page): Promise<void> {
  await page.goto("/samples/estate/?view=local");
  await page.waitForSelector("#map-container .local-placed", { timeout: 20_000 });
  await localMapStill(page);
  // The first picture's counts watch the scanned folder's top level, as every first picture's do (2026-12-01).
  await expect(page.locator("#map-container"), "the first picture watches the top level").toHaveAttribute("data-cut-of", "/");
  await page.click("#search-subject");
  await page.keyboard.type("PaymentsContext.cs");
  await page.waitForSelector("#search-subject-results .search-row");
  await page.keyboard.press("Enter");
  await expect(page.locator('#map-container .node-card[data-id="PaymentService/Data/PaymentsContext.cs"]')).toBeVisible({ timeout: 15_000 });
  await localMapStill(page);
  await page.waitForTimeout(400);
  await localMapStill(page);
}

test("a count at the frame's edge counts the cards drawn past it, and a press lands on one of them, whole", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await arrive(page);
  const first = await read(page);
  const edges = Object.keys(first.said) as Edge[];
  expect(edges.length, `after the search's Enter some count stands at an edge (watching ${first.of})`).toBeGreaterThan(0);
  expect.soft(first.said, `each count is the number of ${first.of}'s cards drawn past its edge`).toEqual(first.past);
  for (const edge of edges) {
    await arrive(page);
    const before = await read(page);
    const counted = new Set(before.cards.filter(card => card.past === edge).map(card => card.key));
    await page.locator(`.map-cut-sign[data-edge="${edge}"]`).click();
    await localMapStill(page);
    const after = await read(page);
    const inside = (box: Box) => box.left >= after.frame.left - 1 && box.right <= after.frame.right + 1 && box.top >= after.frame.top - 1 && box.bottom <= after.frame.bottom + 1;
    const came = after.cards.filter(card => counted.has(card.key) && inside(card.box)).map(card => card.key);
    const where = `pressed ${edge} (${before.said[edge]}), camera ${before.camera} -> ${after.camera}; counted there ${JSON.stringify(before.cards.filter(card => card.past === edge))}`;
    expect.soft(came.length, `a card the ${edge} count counted stands whole in the frame: ${where}`).toBeGreaterThan(0);
    expect.soft(after.said[edge] ?? 0, `the ${edge} count is what is still drawn past that edge`).toBe(after.past[edge] ?? 0);
    expect.soft(before.said[edge] - (after.said[edge] ?? 0), `the ${edge} count falls by at least what came into view`).toBeGreaterThanOrEqual(came.length);
  }
});
