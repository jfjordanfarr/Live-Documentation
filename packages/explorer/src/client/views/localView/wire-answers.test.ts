/** The pinned answer must leave the selected reference and its two ports visible. */
import { expect, it } from "vitest";

import { panelBeside } from "../worldMap/layout";
import { wirePanelRoom } from "./wire-answers";

const phone = { left: 12, top: 12, right: 378, bottom: 547 };
const size = { width: 366, height: 283.17 };

it("reserves the larger phone edge when selecting a member grows the answer past the wire", () => {
  const lane = { left: 141, right: 249, top: 275, bottom: 311 };
  expect(wirePanelRoom(phone, lane, { ...size, height: 170 })).toBe(phone);
  expect(wirePanelRoom(phone, lane, size)).toEqual({ ...phone, bottom: 275 });
  expect(wirePanelRoom(phone, { ...lane, top: 254, bottom: 290 }, size)).toEqual({ ...phone, top: 290 });
});

it("clears the whole long lane even when that puts the answer over other cards", () => {
  const desktop = { left: 12, right: 1528, top: 12, bottom: 800 };
  const lane = { left: 370, right: 1150, top: 200, bottom: 434 };
  const panel = { width: 496, height: 283.17 };
  const room = wirePanelRoom(desktop, lane, panel);
  expect(room).toBe(desktop);
  const result = panelBeside(lane, panel, room, [{ box: { ...room, top: lane.bottom }, weight: 4, priority: true }]);
  expect(result.top).toBeGreaterThanOrEqual(lane.bottom);
  expect(result.top + panel.height).toBeLessThanOrEqual(room.bottom);
});

it("keeps controls beside a tall lane if neither horizontal strip is usable", () => {
  const room = { ...phone, right: 720 };
  expect(wirePanelRoom(room, { left: 320, right: 456, top: 20, bottom: 537 }, size)).toEqual({ ...room, right: 320 });
});
