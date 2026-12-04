import { lookup } from "../../src/commands/core/registry";
import "../../src/commands/add";

test("add puts a note on the shelf", () => {
  const shelf = new Map();
  lookup("add").run({ args: ["title", "body"], shelf });
  expect(shelf.size).toBe(1);
});
