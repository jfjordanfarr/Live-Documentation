/**
 * The pictures and presses on which the page's two ways of pricing a layout are held together: the starts before the
 * first draw (`first-draw-pricing.spec.ts`) and the continuing search after it (`search-adoption-pricing.spec.ts`). They
 * are the pictures the order step lays out, a path and an opened folder with its connections shown.
 */
import { expect, type Page } from "@playwright/test";

import { folderAddress, type LinkAsk, linkCode } from "./link-state";
import { localMapSettled, localMapStill } from "./still-picture";

export interface PricedPicture {
  name: string;
  address: string;
  /** Presses that draw the picture anew and leave it as it was. */
  presses(page: Page): Promise<void>;
  /** On this repository's own files, whose number grows, and with it the time a case takes. */
  repository?: true;
}

/** Waits for the continuing search to end and for the picture to be still: on this repository it runs for half a minute. */
export async function searched(page: Page): Promise<void> {
  await localMapSettled(page, 120_000);
  await localMapStill(page);
}

/** Presses a control inside the page, as a person's press reaches it, whether or not the look draws it, and waits for the picture. */
async function press(page: Page, selector: string): Promise<void> {
  const found = await page.evaluate(selector => {
    const control = document.querySelector<HTMLElement>(selector);
    control?.click();
    return !!control;
  }, selector);
  expect(found, `the picture has ${selector}`).toBe(true);
  await searched(page);
}

/** Every card without its purpose, and with it again: the same picture from cards of other heights. */
const descriptions = async (page: Page): Promise<void> => {
  for (let index = 0; index < 2; index += 1) await press(page, '.perspective-controls [aria-label="Descriptions"]');
};

/** A folder inside the opened one, opened and closed again. */
const folder = (directory: string) => async (page: Page): Promise<void> => {
  await press(page, `#map-container .local-directory-closed[data-directory="${directory}"] .local-directory-open`);
  await press(page, `#map-container .local-directory-label[data-directory="${directory}"] .local-directory-close`);
};

/** Zooms out by `steps` presses and confirms that the picture stands smaller. */
export async function zoomOutSteps(page: Page, steps: number): Promise<void> {
  const scaleOf = (): Promise<number> => page.evaluate(() => new DOMMatrix(getComputedStyle(document.getElementById("map-viewport")!).transform).a);
  const before = await scaleOf();
  for (let index = 0; index < steps; index += 1) {
    await page.getByRole("button", { name: "Zoom Out", exact: true }).click();
    await searched(page);
  }
  expect(await scaleOf(), `Zoom Out (${steps} presses) reduced camera scale`).toBeLessThan(before);
}

const url = (base: string, ask: LinkAsk): string => `${base}?s=${linkCode({ start: "cards", ...ask })}`;
const opened = (...folders: string[]): LinkAsk => ({ held: folders.map(folderAddress), connections: true });

export const PICTURES = {
  // Two folders (2026-12-26): one alone had come to settle after a single adoption, which compares nothing from render to render.
  folder: { name: "this repository, two folders with every connection", address: url("/", opened("packages/engine/src/live-docs", "scripts/live-documentation")), presses: descriptions, repository: true },
  path: { name: "this repository, a path", address: url("/", { held: ["scripts/live-documentation/inspect.ts"], to: "packages/stored-form/src/storedForm.ts" }), presses: descriptions, repository: true },
  estate: { name: "the estate sample, two folders and one inside them", address: url("/samples/estate/", opened("PaymentService", "Gateway")), presses: folder("PaymentService/Data") },
  estatePath: { name: "the estate sample, a path", address: url("/samples/estate/", { held: ["Contracts/PaymentRequest.cs"], to: "Portal/Services/GatewayClient.cs" }), presses: descriptions },
  shelf: { name: "the shelf sample, a folder of many files and one inside it", address: url("/samples/shelf/", opened("src/commands")), presses: folder("src/commands/core") },
  tidepool: { name: "the tidepool sample, a folder and one inside it", address: url("/samples/tidepool/", opened("src")), presses: folder("src/audio") },
  rosetta: { name: "Rosetta in TypeScript", address: url("/samples/rosetta/typescript/", opened("src")), presses: descriptions }
} satisfies Record<string, PricedPicture>;
