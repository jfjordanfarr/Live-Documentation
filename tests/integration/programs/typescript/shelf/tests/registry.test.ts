import { lookup, register } from "../src/commands/core/registry";

test("a registered command is found by its name", () => {
  register({ name: "echo", summary: "Say the words back.", run: ({ args }) => args.join(" ") });
  expect(lookup("echo").run({ args: ["hi"], shelf: new Map() })).toBe("hi");
});
