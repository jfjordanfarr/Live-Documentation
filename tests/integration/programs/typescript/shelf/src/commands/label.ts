import { register } from "./core/registry";

/** Apply a label to matching notes. */
export const labelCommand = register({
  name: "label",
  summary: "Apply a label to matching notes.",
  run({ args, shelf }) {
    return `label:${args.join(",") || String(shelf.size)}`;
  }
});
