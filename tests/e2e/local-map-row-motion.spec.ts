import { expect, test } from "@playwright/test";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { EVERY_CARD, localMapSettled } from "./still-picture";

// A described subject whose symbol rows still cross when the continuing search improves on the ranked order after first
// paint (PaymentService.cs dropped to three rows once synthetic endpoint duplicates were merged into doorway rows).
const SUBJECT = "packages/engine/src/live-docs/graph.ts";

interface RowFrame { moving: boolean; order: string[]; overlaps: number; exposed: number }

test.use({ viewport: { width: 900, height: 700 } });

for (const searching of [false, true]) {
  test(`expanded symbol text stays separate ${searching ? "while the search changes row order" : "with the search disabled"}`, async ({ page }) => {
    test.setTimeout(60_000);
    // The searching case needs the continuing search to reorder this card's rows after first paint: starting from the
    // ranked order alone (`orderStarts: 0`) with every connected file a card (`EVERY_CARD`) lets the continuing search
    // adopt a better row order and move described rows across one another. Membrane alignment joins never change row
    // order (`membraneSimplicity: 0` avoids spending ~22 s animating 15 boundary joins at moveMs=1500 on an 80-card graph).
    const search = searching
      ? { ...EVERY_CARD, searchStarts: 32, orderStarts: 0, searchLeastGain: 0, membraneSimplicity: 0 }
      : { ...EVERY_CARD, searchStarts: 0 };
    await page.addInitScript(({ key, version, search, subject }) => {
      localStorage.setItem(key, JSON.stringify({ version, tuning: { localMap: { arrival: "reading", ...search, moveMs: 1500 } } }));
      const frames: RowFrame[] = [];
      (window as unknown as { rowFrames: RowFrame[] }).rowFrames = frames;
      const opaque = (row: HTMLElement): boolean => {
        const solid = (color: string): boolean => color.startsWith("rgb(") || (color.startsWith("rgba(") && Number(color.slice(color.lastIndexOf(",") + 1, -1)) === 1);
        const surface = getComputedStyle(row, "::before");
        return solid(getComputedStyle(row).backgroundColor) || (surface.content !== "none" && solid(surface.backgroundColor));
      };
      const sample = (): void => {
        const card = document.querySelector<HTMLElement>(`.node-card[data-id="${subject}"]`);
        if (card) {
          const rows = [...card.querySelectorAll<HTMLElement>(".symbol-row:not(.branch-symbol-hidden)")];
          // Read each row's text rects once per frame rather than re-reading inside the O(n^2) pair loop so rAF never starves idle search steps.
          const rowRects = rows.map(row => [...row.querySelectorAll<HTMLElement>(".symbol-label-wrapper, .local-reading-slot:not([hidden])")]
            .map(element => element.getBoundingClientRect()).filter(rect => rect.width && rect.height));
          let overlaps = 0, exposed = 0;
          for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
            for (const a of rowRects[i]) for (const b of rowRects[j]) {
              const left = Math.max(0, a.left, b.left), right = Math.min(innerWidth, a.right, b.right);
              const top = Math.max(0, a.top, b.top), bottom = Math.min(innerHeight, a.bottom, b.bottom);
              if (right - left <= 1 || bottom - top <= 1) continue;
              // A row can pass in front of another, but text from both must never paint through one another.
              const front = document.elementFromPoint((left + right) / 2, (top + bottom) / 2)?.closest<HTMLElement>(".symbol-row");
              if (front !== rows[i] && front !== rows[j]) continue;
              overlaps++;
              if (!front || !opaque(front)) exposed++;
            }
          }
          frames.push({ moving: !!document.querySelector(".local-placed[data-moving]"), order: rows.map(row => row.dataset.symbol!), overlaps, exposed });
        }
        requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    }, { key: PERSISTED_UI_KEY, version: PERSISTED_UI_VERSION, search, subject: SUBJECT });
    await page.goto(`/?view=local&node=${SUBJECT}`);
    await page.locator(`.node-card[data-id="${SUBJECT}"] .local-reading-slot:visible`).first().waitFor();
    await localMapSettled(page);
    await page.waitForTimeout(400);
    const frames = await page.evaluate(() => (window as unknown as { rowFrames: RowFrame[] }).rowFrames);
    expect(frames.length).toBeGreaterThan(5);
    expect(frames.every(frame => frame.exposed === 0), "crossing explanations have an opaque foreground surface").toBe(true);
    if (searching) {
      expect(new Set(frames.map(frame => frame.order.join("|"))).size, "the fixture actually changes symbol order").toBeGreaterThan(1);
      expect(frames.filter(frame => frame.moving && frame.overlaps > 0).length, "the test observes the crossing, not only the settled picture").toBeGreaterThan(2);
    } else {
      expect(frames.every(frame => frame.overlaps === 0), "the stationary expanded rows do not overlap").toBe(true);
    }
    const remnants = await page.locator(`.node-card[data-id="${SUBJECT}"]`).evaluate(card => ({
      surfaces: card.querySelectorAll(".local-row-moving").length,
      transforms: [...card.querySelectorAll<HTMLElement>(".symbol-row, .symbol-row > *")].filter(element => element.style.transform).length
    }));
    expect(remnants).toEqual({ surfaces: 0, transforms: 0 });
  });
}
