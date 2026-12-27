/** Daylight on the 2D map: the board itself lies round a building's plan, and light falls in where cards have openings. The way in and out is passage.spec.ts. */
import { expect, test, type Page } from "@playwright/test";

import { folderAddress, linkCode } from "./link-state";
import { choosePalette } from "./shell-nav";
import { localMapStill } from "./still-picture";

test.use({ viewport: { width: 1280, height: 800 } });

const CONTROLLER = "Gateway/Controllers/PaymentsController.cs";

/** The colours of the ground outside the plan and inside it, the cards that light the ground, and how strongly. */
const ground = (page: Page) => page.evaluate(() => {
  const map = document.getElementById("view-map")!, wall = map.querySelector(".is-wall > .local-membrane > .local-membrane-shape");
  const colour = (token: string): string => {
    const probe = map.appendChild(document.createElement("i"));
    probe.style.color = `var(${token})`;
    const read = getComputedStyle(probe).color;
    probe.remove();
    return read;
  };
  const light = map.querySelector<HTMLElement>(".is-wall > .daylight");
  return {
    outside: getComputedStyle(map).backgroundColor, inside: wall && getComputedStyle(wall).fill, page: colour("--ground-page"),
    board: { shown: document.getElementById("view-world")!.classList.contains("lies-round"), opacity: getComputedStyle(document.getElementById("view-world")!).opacity, theme: document.querySelector<HTMLElement>("#view-world .world")?.dataset.theme },
    lit: light && getComputedStyle(light).display !== "none" ? [...light.children].map(pool => (pool as HTMLElement).dataset.of) : []
  };
});

/** A colour that the browser mixed, written as it writes one that it did not. */
const eightBits = (colour: string): string => colour.replace(/^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)\)$/u, (_, ...parts: string[]) => `rgb(${parts.slice(0, 3).map(part => Math.round(Number(part) * 255)).join(", ")})`);

async function visit(page: Page, ask: Parameters<typeof linkCode>[0]): Promise<void> {
  await page.goto(`/samples/estate/?s=${linkCode(ask)}`);
  await page.locator("#view-map.active .node-card").first().waitFor();
  await localMapStill(page);
}

test("round a building's plan lies the board itself, by day and by night, and light falls about the cards with openings", async ({ page }) => {
  await visit(page, { start: "cards", subject: CONTROLLER });
  await expect.poll(async () => (await ground(page)).outside, { message: "nothing of the map's own lies between the plan and the board" }).toBe("rgba(0, 0, 0, 0)");
  const day = await ground(page);
  expect(day.board).toEqual({ shown: true, opacity: "1", theme: "light" });
  expect(day.inside, "the plan keeps the map's own ground").toBe(day.page);
  expect(day.lit).toEqual([CONTROLLER]);
  await page.evaluate(() => window.__worldMap!.theme("dark"));
  await expect.poll(async () => (await ground(page)).board.theme).toBe("dark");
});

test("a system without openings stays dark, and a light palette has no light of ours", async ({ page }) => {
  await visit(page, { start: "cards", held: [folderAddress("Contracts")] });
  expect((await ground(page)).lit).toEqual([]);
  await visit(page, { start: "cards", subject: CONTROLLER });
  await choosePalette(page, "paper");
  await expect(page.locator("html")).toHaveAttribute("data-ground", "light");
  await expect.poll(async () => { const { outside, page: own } = await ground(page); return [eightBits(outside), own]; }).toEqual(Array(2).fill((await ground(page)).page));
  const paper = await ground(page);
  expect(paper.lit).toEqual([]);
  expect(paper.board.opacity, "a drawing on paper has nothing round it").toBe("0");
});
