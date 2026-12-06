import { register } from "./core/registry";

/** Pin a note to the top of listings. */
export const pinCommand = register({
  name: "pin",
  summary: "Pin a note to the top of listings.",
  run({ args, shelf }) {
    return `pin:${args.join(",") || String(shelf.size)}`;
  }
});
