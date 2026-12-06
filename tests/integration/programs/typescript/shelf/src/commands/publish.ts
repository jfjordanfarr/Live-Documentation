import { register } from "./core/registry";

/** Export a note for sharing. */
export const publishCommand = register({
  name: "publish",
  summary: "Export a note for sharing.",
  run({ args, shelf }) {
    return `publish:${args.join(",") || String(shelf.size)}`;
  }
});
