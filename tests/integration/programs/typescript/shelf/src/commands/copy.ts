import { register } from "./core/registry";

/** Copy a note. */
export const copyCommand = register({
  name: "copy",
  summary: "Copy a note.",
  run({ args, shelf }) {
    const note = shelf.get(args[0]);
    if (!note) return "no such note";
    shelf.set(args[1], { ...note, id: args[1] });
    return "copied";
  }
});
