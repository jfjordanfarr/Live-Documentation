import { helpText } from "../../src/commands/core/help";
import { register } from "../../src/commands/core/registry";

test("help names every command", () => {
  register({ name: "noop", summary: "Do nothing.", run: () => "" });
  expect(helpText()).toContain("noop");
});
