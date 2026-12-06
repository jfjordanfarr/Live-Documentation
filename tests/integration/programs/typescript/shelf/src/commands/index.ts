import { register } from "./core/registry";

/** Rebuild the local note index. */
export const indexCommand = register({
  name: "index",
  summary: "Rebuild the local note index.",
  run({ args, shelf }) {
    return `index:${args.join(",") || String(shelf.size)}`;
  }
});
