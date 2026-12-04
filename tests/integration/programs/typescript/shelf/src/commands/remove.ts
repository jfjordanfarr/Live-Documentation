import { register } from "./core/registry";

/** Take a note off the shelf. */
export const removeCommand = register({
  name: "remove",
  summary: "Take a note off the shelf.",
  run({ args, shelf }) {
    return shelf.delete(args[0]) ? "removed" : "no such note";
  }
});
