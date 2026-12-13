/** A position belongs to the folder the board piece represents, even when two names simplify alike. */
import { expect, it } from "vitest";

import { synthesizeMultiFolderBoard } from "../stored-scan";
import { scannerStorageScope } from "./storage-scope";

const page = new URL("file:///examples/workbench.html");

it("keeps moves with the right folder when reversing roots changes which one gets the short name", async () => {
  const first = ["my app", "my-app"];
  const reversed = [...first].reverse();
  const folder = (names: string[]) => synthesizeMultiFolderBoard(names, { root: "", files: {} })
    .board.things.find(thing => thing.name === "my-app")?.from;
  expect(folder(first)).toBe("my app");
  expect(folder(reversed)).toBe("my-app");
  const original = await scannerStorageScope(page, { folders: first });
  expect(original).toBeTruthy();
  expect(await scannerStorageScope(page, { folders: reversed })).not.toBe(original);
});

it("ignores incoming view parameters but honours a changed board at the same address", async () => {
  const board = { path: "board.md", text: "# Payments" };
  const original = await scannerStorageScope(page, { board });
  expect(original).toBeTruthy();
  expect(await scannerStorageScope(new URL("?web=1#s=abc", page), { board })).toBe(original);
  expect(await scannerStorageScope(page, { board: { ...board, text: "# Shipping" } })).not.toBe(original);
});
