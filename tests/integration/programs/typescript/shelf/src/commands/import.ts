import { register } from "./core/registry";

/** Read notes in from JSON. */
export const importCommand = register({
  name: "import",
  summary: "Read notes in from JSON.",
  run({ args, shelf }) {
    for (const note of JSON.parse(args[0]) as { id: string }[]) shelf.set(note.id, note as never);
    return "imported";
  }
});
