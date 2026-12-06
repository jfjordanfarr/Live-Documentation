import { register } from "./core/registry";

/** Initialize a fresh note shelf. */
export const initCommand = register({
  name: "init",
  summary: "Initialize a fresh note shelf.",
  run({ args, shelf }) {
    return `init:${args.join(",") || String(shelf.size)}`;
  }
});
