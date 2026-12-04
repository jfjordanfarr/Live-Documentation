import { register } from "./core/registry";

/** Remember who is using the shelf. */
export const loginCommand = register({
  name: "login",
  summary: "Remember who is using the shelf.",
  run({ args, shelf }) {
    return `hello, ${args[0] ?? "stranger"}`;
  }
});
