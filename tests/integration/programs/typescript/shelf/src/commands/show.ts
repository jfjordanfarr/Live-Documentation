import { register } from "./core/registry";

/** Show one note. */
export const showCommand = register({
  name: "show",
  summary: "Show one note.",
  run({ args, shelf }) {
    return shelf.get(args[0])?.body ?? "no such note";
  }
});
