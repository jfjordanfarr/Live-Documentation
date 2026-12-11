/// <reference lib="dom" />
/**
 * @file draw.ts
 * @description The motion sheet's pictures are put together by a browser page, as the contact sheet's are: the cells
 * of a sheet laid out in a grid, each stamped with its time, one build's row above the other's; and the pixel
 * arithmetic the sheets need (how many pixels two pictures differ by, what colour a region of a picture is) is the
 * page's canvas, so that the command needs nothing beyond the browser it already drives.
 */
import { type Browser } from "@playwright/test";
import fs from "node:fs";

import { STRONG_LEVEL, type FrameDifference } from "./compare";

/** One build's cell in a drawn column. */
export interface DrawnCell {
  /** The picture's file, or null where the build had presented nothing yet. */
  file: string | null;
  /** Drawn dimmed and marked: nothing new was presented for it. */
  held: boolean;
  /** The mark on a held cell, "held" unless said. */
  mark?: string;
  /** A short note under the picture, such as how many pixels it differs from the other build's. */
  note?: string;
  /**
   * Boxes outlined on the picture, as fractions of its width and height: where it differs from the other build's. A
   * strong box (one an eye could see) is outlined bold in yellow, a faint one thin and dashed in grey.
   */
  boxes?: { left: number; top: number; width: number; height: number; strong: boolean }[];
}

/** One column of a sheet: its stamp, and a cell for each build, top to bottom. */
export interface DrawnColumn {
  stamp: string;
  /** A folded run of held cells, drawn with its span written across it. */
  folded?: string;
  /** The act falls in this column. */
  act?: boolean;
  cells: DrawnCell[];
}

/** A whole sheet: a heading, the builds' names top to bottom, the columns, and a line of numbers for each build. */
export interface Sheet {
  heading: string;
  rows: string[];
  columns: DrawnColumn[];
  lines: string[];
  /** Columns in each line of the grid. */
  across: number;
  /** A cell's picture width, in px. */
  width: number;
  /** Optional native-pixel crop extracted 1:1 from each frame instead of downscaling the whole viewport. */
  crop?: { x: number; y: number; width: number; height: number } | null;
}

const escape = (text: string): string => text.replace(/[&<>"]/gu, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" })[ch]!);

const dataUrl = (file: string): string => `data:${file.endsWith(".png") ? "image/png" : "image/jpeg"};base64,${fs.readFileSync(file).toString("base64")}`;

/** Draws a sheet to a PNG at `out`. */
export async function drawSheet(browser: Browser, sheet: Sheet, aspect: number, out: string): Promise<void> {
  const files = [...new Set(sheet.columns.flatMap(column => column.cells.map(cell => cell.file).filter((file): file is string => !!file)))];
  const index = new Map(files.map((file, i) => [file, i]));
  const height = Math.round(sheet.width / aspect);
  const several = sheet.rows.length > 1;
  const cells = sheet.columns.map(column => {
    const pictures = column.cells.map((cell, row) => {
      const picture = cell.file ? `<img data-p="${index.get(cell.file)}" width="${sheet.width}" height="${height}">` : `<div class="none">nothing yet</div>`;
      const tag = several ? `<span class="row">${escape(sheet.rows[row])}</span>` : "";
      const note = cell.note ? `<div class="note">${escape(cell.note)}</div>` : "";
      // Each box is drawn at least 10 px a side, centred on itself, so that a difference of a few pixels is still seen.
      const boxes = (cell.boxes ?? []).map(box => {
        const w = Math.max(10, box.width * sheet.width), h = Math.max(10, box.height * height);
        const x = box.left * sheet.width + (box.width * sheet.width - w) / 2, y = box.top * height + (box.height * height - h) / 2;
        return `<div class="box${box.strong ? "" : " faint"}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px"></div>`;
      }).join("");
      return `<div class="pic${cell.held ? " held" : ""}">${picture}${boxes}${tag}${cell.held && !column.folded ? `<span class="mark">${escape(cell.mark ?? "held")}</span>` : ""}</div>${note}`;
    }).join("");
    const fold = column.folded ? `<div class="fold">${escape(column.folded)}</div>` : "";
    return `<figure class="${column.folded ? "folded" : ""}${column.act ? " act" : ""}"><figcaption>${escape(column.stamp)}</figcaption><div class="stack">${pictures}${fold}</div></figure>`;
  });
  // A line for each build is named for it; a single line under several rows, such as a comparison's, is not.
  const lines = sheet.lines.map((line, row) => `<p>${several && sheet.lines.length === sheet.rows.length ? `<b>${escape(sheet.rows[row])}</b>: ` : ""}${escape(line)}</p>`).join("");
  const page = await (await browser.newContext({ viewport: { width: 400, height: 400 } })).newPage();
  try {
    const bodyWidth = sheet.across * (sheet.width + 12) + 32;
    await page.setViewportSize({ width: bodyWidth, height: 800 });
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>
      body { margin: 0; padding: 16px; background: #15171b; color: #e6e6ea; font: 14px/1.35 system-ui, sans-serif; width: ${bodyWidth - 32}px; }
      h1 { font-size: 17px; margin: 0 0 12px; font-weight: 600; }
      .grid { display: grid; grid-template-columns: repeat(${sheet.across}, ${sheet.width}px); gap: 12px; }
      figure { margin: 0; }
      figcaption { font: 600 13px/1.2 ui-monospace, monospace; color: #ffd84a; margin-bottom: 4px; white-space: nowrap; }
      figure.act figcaption { color: #7fd1ff; }
      .stack { position: relative; display: flex; flex-direction: column; gap: 3px; }
      .pic { position: relative; width: ${sheet.width}px; height: ${height}px; background: #000; outline: 1px solid #3a3d45; }
      .pic img { display: block; }
      .pic.held img { opacity: 0.5; }
      .row { position: absolute; left: 4px; top: 4px; background: rgba(0,0,0,0.78); color: #fff; font: 600 12px/1 system-ui, sans-serif; padding: 3px 5px; }
      .mark { position: absolute; right: 4px; top: 4px; background: rgba(0,0,0,0.78); color: #ff9d5c; font: 600 12px/1 system-ui, sans-serif; padding: 3px 5px; }
      .none { color: #888; padding: 8px; }
      .box { position: absolute; box-sizing: border-box; border: 2px solid #ffe14d; box-shadow: 0 0 0 1px #000; pointer-events: none; }
      .box.faint { border: 1px dashed #566070; box-shadow: none; }
      .note { font: 12px/1.2 ui-monospace, monospace; color: #c8c8d0; }
      .fold { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; text-align: center; color: #ff9d5c; font: 700 20px/1.25 system-ui, sans-serif; text-shadow: 0 1px 3px #000; padding: 8px; }
      figure.folded .pic { outline: 2px dashed #ff9d5c; }
      .lines { margin-top: 14px; font: 13px/1.4 ui-monospace, monospace; }
      .lines p { margin: 0 0 4px; }
    </style><h1>${escape(sheet.heading)}</h1><div class="grid">${cells.join("")}</div><div class="lines">${lines}</div>`);
    // Each picture is shrunk once to its cell's size (or extracted 1:1 when `crop` is given) and every cell that shows
    // it is given the small copy: a sheet of a long load holds hundreds of cells, and as many full pictures decoded at
    // once failed to decode (2026-11-30).
    await page.evaluate(async ({ sources, width, height, crop }) => {
      const small: string[] = [];
      for (const source of sources) {
        const blob = await (await fetch(source)).blob();
        const bitmap = crop
          ? await createImageBitmap(blob, crop.x, crop.y, crop.width, crop.height)
          : await createImageBitmap(blob, { resizeWidth: width * 2, resizeHeight: height * 2, resizeQuality: "high" });
        const canvas = document.createElement("canvas");
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
        bitmap.close();
        small.push(canvas.toDataURL("image/png"));
      }
      const images = [...document.querySelectorAll<HTMLImageElement>("img[data-p]")];
      for (const image of images) image.src = small[Number(image.dataset.p)];
      for (const image of images) await image.decode();
    }, { sources: files.map(dataUrl), width: sheet.width, height, crop: sheet.crop ?? null });
    await page.locator("body").screenshot({ path: out });
  } finally {
    await page.context().close();
  }
}

/** A browser page that does pixel arithmetic on picture files. */
async function withCanvas<T>(browser: Browser, work: (page: import("@playwright/test").Page) => Promise<T>): Promise<T> {
  const context = await browser.newContext();
  try {
    // tsx names the functions it compiles through a helper the page does not have.
    await context.addInitScript({ content: "globalThis.__name = value => value;" });
    const page = await context.newPage();
    await page.setContent("<!doctype html><meta charset=\"utf-8\">");
    return await work(page);
  } finally {
    await context.close();
  }
}

/**
 * How two pictures differ: the count of pixels that differ in any channel, how much, and where. A pair of different
 * sizes counts every pixel of the larger, all strongly.
 */
export interface PixelDifference extends FrameDifference {
  /** The pictures' size, and which tiles of {@link DIFFERENCE_TILE} px hold a differing pixel, row by row (0, 1 for faint only, 2 for strong). */
  width: number;
  height: number;
  columns: number;
  tiles: number[];
  /** Where there is a difference: a picture of the second, darkened, with every strong pixel in magenta and every faint one in dim blue. */
  file: string | null;
}

/** The side of the tiles a difference is located by, in px. */
export const DIFFERENCE_TILE = 16;

/**
 * For each pair of pictures, how many pixels differ and by how much, in which tiles, and, where any do, a picture of
 * where: the second picture darkened to a third, the pixels differing by more than {@link STRONG_LEVEL} in magenta and
 * those differing less in a dim blue, written beside it as `<second>.difference.png`.
 */
export async function pixelDifferences(browser: Browser, pairs: readonly [string, string][]): Promise<PixelDifference[]> {
  return withCanvas(browser, async page => {
    const results: PixelDifference[] = [];
    for (const [a, b] of pairs) {
      const result = await page.evaluate(async ({ a, b, tile, level }) => {
        const read = async (url: string): Promise<ImageData> => {
          const bitmap = await createImageBitmap(await (await fetch(url)).blob());
          const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
          const context = canvas.getContext("2d")!;
          context.drawImage(bitmap, 0, 0);
          return context.getImageData(0, 0, bitmap.width, bitmap.height);
        };
        const [x, y] = await Promise.all([read(a), read(b)]);
        const columns = Math.ceil(y.width / tile), rows = Math.ceil(y.height / tile);
        const tiles = new Array<number>(columns * rows).fill(0);
        if (x.width !== y.width || x.height !== y.height) {
          const all = Math.max(x.width * x.height, y.width * y.height);
          return { count: all, largest: 255, strong: all, width: y.width, height: y.height, columns, tiles: tiles.fill(2), image: null };
        }
        const out = new ImageData(y.width, y.height);
        let count = 0, largest = 0, strong = 0;
        for (let i = 0, p = 0; i < y.data.length; i += 4, p++) {
          const by = Math.max(Math.abs(x.data[i] - y.data[i]), Math.abs(x.data[i + 1] - y.data[i + 1]), Math.abs(x.data[i + 2] - y.data[i + 2]), Math.abs(x.data[i + 3] - y.data[i + 3]));
          if (by > 0) {
            count++;
            if (by > largest) largest = by;
            const at = Math.floor(Math.floor(p / y.width) / tile) * columns + Math.floor((p % y.width) / tile);
            if (by > level) {
              strong++;
              tiles[at] = 2;
              out.data[i] = 255; out.data[i + 1] = 0; out.data[i + 2] = 255;
            } else {
              if (!tiles[at]) tiles[at] = 1;
              // A faint difference is drawn calm: a dim blue, about as bright as the darkened picture's own text.
              out.data[i] = 40; out.data[i + 1] = 90; out.data[i + 2] = 150;
            }
          } else {
            out.data[i] = y.data[i] / 3; out.data[i + 1] = y.data[i + 1] / 3; out.data[i + 2] = y.data[i + 2] / 3;
          }
          out.data[i + 3] = 255;
        }
        let image: string | null = null;
        if (count > 0) {
          const canvas = new OffscreenCanvas(y.width, y.height);
          canvas.getContext("2d")!.putImageData(out, 0, 0);
          const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer());
          let text = "";
          for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
          image = btoa(text);
        }
        return { count, largest, strong, width: y.width, height: y.height, columns, tiles, image };
      }, { a: dataUrl(a), b: dataUrl(b), tile: DIFFERENCE_TILE, level: STRONG_LEVEL });
      let file: string | null = null;
      if (result.image) {
        file = b.replace(/\.png$/u, "") + ".difference.png";
        fs.writeFileSync(file, Buffer.from(result.image, "base64"));
      }
      const { image: _image, ...difference } = result;
      results.push({ ...difference, file });
    }
    return results;
  });
}

/**
 * For each picture in order, the share of its pixels that differ visibly from the last picture before it that itself
 * changed by at least `least` (the first picture counts as wholly changed). Pictures are compared at a quarter of their
 * size, and a pixel differs visibly when a channel differs by more than 24 of 255, so that the screencast's JPEG noise
 * is not a change.
 */
export async function visibleChanges(browser: Browser, files: readonly string[], least: number): Promise<number[]> {
  return withCanvas(browser, async page => {
    await page.evaluate(() => { (window as unknown as { __reference: Uint8ClampedArray | null }).__reference = null; });
    const shares: number[] = [];
    for (const file of files) {
      shares.push(await page.evaluate(async ({ url, least }) => {
        const holder = window as unknown as { __reference: Uint8ClampedArray | null };
        const blob = await (await fetch(url)).blob();
        const probe = await createImageBitmap(blob);
        const width = Math.max(1, Math.round(probe.width / 4)), height = Math.max(1, Math.round(probe.height / 4));
        probe.close();
        const bitmap = await createImageBitmap(blob, { resizeWidth: width, resizeHeight: height, resizeQuality: "medium" });
        const canvas = new OffscreenCanvas(width, height);
        const context = canvas.getContext("2d")!;
        context.drawImage(bitmap, 0, 0);
        const data = context.getImageData(0, 0, width, height).data;
        const reference = holder.__reference;
        let share = 1;
        if (reference && reference.length === data.length) {
          let differ = 0;
          for (let i = 0; i < data.length; i += 4) {
            if (Math.abs(data[i] - reference[i]) > 24 || Math.abs(data[i + 1] - reference[i + 1]) > 24 || Math.abs(data[i + 2] - reference[i + 2]) > 24) differ++;
          }
          share = differ / (width * height);
        }
        if (share >= least) holder.__reference = data;
        return share;
      }, { url: dataUrl(file), least }));
    }
    return shares;
  });
}

/** For each picture, the share of the pixels in a region (a fraction of the picture's width and height) that are near a colour. */
export async function shareOfColour(browser: Browser, files: readonly string[], region: { left: number; top: number; width: number; height: number }, colour: [number, number, number], tolerance = 60): Promise<number[]> {
  return withCanvas(browser, async page => {
    const shares: number[] = [];
    for (const file of files) {
      shares.push(await page.evaluate(async ({ url, region, colour, tolerance }) => {
        const bitmap = await createImageBitmap(await (await fetch(url)).blob());
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        const context = canvas.getContext("2d")!;
        context.drawImage(bitmap, 0, 0);
        const x = Math.round(region.left * bitmap.width), y = Math.round(region.top * bitmap.height);
        const w = Math.max(1, Math.round(region.width * bitmap.width)), h = Math.max(1, Math.round(region.height * bitmap.height));
        const data = context.getImageData(x, y, w, h).data;
        let near = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (Math.abs(data[i] - colour[0]) + Math.abs(data[i + 1] - colour[1]) + Math.abs(data[i + 2] - colour[2]) <= tolerance) near++;
        }
        return near / (w * h);
      }, { url: dataUrl(file), region, colour, tolerance }));
    }
    return shares;
  });
}
