import { register } from "./core/registry";

/** Remove empty draft notes. */
export const cleanCommand = register({
  name: "clean",
  summary: "Remove empty draft notes.",
  run({ args, shelf }) {
    return `clean:${args.join(",") || String(shelf.size)}`;
  }
});
