/** A card's type badge that leads to two files offers both and opens neither until one is chosen. */
import { expect, test } from "@playwright/test";

import { compressSnapshot, decompressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { localMapSettled } from "./still-picture";

/**
 * Until 2026-12-16 a badge whose types are declared in two files opened the first of them at a press and gave no sign
 * of the other. The Rosetta sample's `run(records: Models.Record[], config: ProcessorConfig)` takes one parameter from
 * `models.ts` and one from `types.ts`, so its parameters badge is such a badge on a real page.
 */
const SRC = "tests/integration/programs/typescript/rosetta/src";
const PROCESSOR = `${SRC}/processor.ts`;

test.use({ viewport: { width: 1600, height: 1000 } });

test("a parameters badge whose types live in two files lists both and opens only the one chosen", async ({ page }) => {
  const state = compressSnapshot({ ...DEFAULT_SNAPSHOT, selectedNodeId: PROCESSOR, pinSet: { entries: [{ nodeId: PROCESSOR, symbol: "*" }] }, expandedCards: new Map([[PROCESSOR, "all"]]) });
  await page.goto(`/?s=${state}`);
  await localMapSettled(page);

  const badge = page.locator('[data-symbol="run"] .type-badge-param');
  await expect(badge).toHaveCount(1);
  await expect(badge).toHaveAttribute("aria-haspopup", "menu");
  await expect(badge).toHaveAttribute("aria-label", "Inspect Models.Record or ProcessorConfig");
  expect(await badge.getAttribute("data-target-id"), "a badge with two files names neither as its own").toBeNull();

  const before = decompressSnapshot(new URL(page.url()).searchParams.get("s")!);
  await badge.click();
  const choices = page.locator('.item-menu [role="menuitem"]');
  await expect(choices).toHaveCount(2);
  await expect(choices.nth(0)).toContainText("Models.Record");
  await expect(choices.nth(0)).toContainText(`${SRC}/models.ts`);
  await expect(choices.nth(1)).toContainText("ProcessorConfig");
  await expect(choices.nth(1)).toContainText(`${SRC}/types.ts`);
  expect(decompressSnapshot(new URL(page.url()).searchParams.get("s")!).inspection ?? null, "the press alone opens nothing").toEqual(before.inspection ?? null);

  await choices.nth(1).click();
  await expect.poll(() => decompressSnapshot(new URL(page.url()).searchParams.get("s")!).inspection).toEqual({ kind: "file", nodeId: `${SRC}/types.ts` });
});
