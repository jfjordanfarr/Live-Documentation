import { register } from "./core/registry";

/** Format a note for external sharing. */
export const shareCommand = register({
  name: "share",
  summary: "Format a note for external sharing.",
  run({ args, shelf }) {
    return `share:${args.join(",") || String(shelf.size)}`;
  }
});
