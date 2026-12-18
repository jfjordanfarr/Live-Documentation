/** A card's type badge that leads to two rows offers both, opens neither until one is chosen, and then opens that row. */
import { expect, test } from "@playwright/test";

import { linkCode, linkOf, rowAddress } from "./link-state";
import { localMapSettled } from "./still-picture";

/**
 * Until 2026-12-16 a badge whose types are declared in two files opened the first of them at a press and gave no sign
 * of the other. The Rosetta sample's `run(records: Models.Record[], config: ProcessorConfig)` takes one parameter from
 * `models.ts` and one from `types.ts`, so its parameters badge is such a badge on a real page. The choice opens the
 * Reader at the row that declares the type, where at first it opened the file from its top.
 */
const SRC = "tests/integration/programs/typescript/rosetta/src";
const PROCESSOR = `${SRC}/processor.ts`;

test.use({ viewport: { width: 1600, height: 1000 } });

test("a parameters badge whose types live in two files lists both and opens only the row chosen", async ({ page }) => {
  const state = linkCode({ subject: PROCESSOR, held: [PROCESSOR], rowsShown: { [PROCESSOR]: "all" } });
  await page.goto(`/?s=${state}`);
  await localMapSettled(page);
  // The 8-card arrival auto-fits to k ≈ 0.619, just inside the 0.62 schematic LOD that hides inline card micro-buttons.
  await page.getByRole("button", { name: "Return to reading size", exact: true }).click();
  await localMapSettled(page);

  const badge = page.locator('[data-symbol="run"] .type-badge-param');
  await expect(badge).toHaveCount(1);
  await expect(badge).toHaveAttribute("aria-haspopup", "menu");
  await expect(badge).toHaveAttribute("aria-label", "Inspect Models.Record or ProcessorConfig");
  expect(await badge.getAttribute("data-target-id"), "a badge with two files names neither as its own").toBeNull();

  const before = linkOf(page);
  await badge.click();
  const choices = page.locator('.item-menu [role="menuitem"]');
  await expect(choices).toHaveCount(2);
  await expect(choices.nth(0)).toContainText("Models.Record");
  await expect(choices.nth(0)).toContainText(`${SRC}/models.ts`);
  await expect(choices.nth(1)).toContainText("ProcessorConfig");
  await expect(choices.nth(1)).toContainText(`${SRC}/types.ts`);
  expect(linkOf(page).read, "the press alone opens nothing").toEqual(before.read);

  await choices.nth(1).click();
  await expect.poll(() => linkOf(page).read).toEqual(rowAddress(`${SRC}/types.ts`, "ProcessorConfig"));
});
