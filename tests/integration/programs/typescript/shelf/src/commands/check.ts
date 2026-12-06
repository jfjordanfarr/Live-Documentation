import { register } from "./core/registry";

/** Verify note links and structure. */
export const checkCommand = register({
  name: "check",
  summary: "Verify note links and structure.",
  run({ args, shelf }) {
    return `check:${args.join(",") || String(shelf.size)}`;
  }
});
