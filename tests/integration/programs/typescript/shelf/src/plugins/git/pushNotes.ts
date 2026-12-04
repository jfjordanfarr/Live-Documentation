import { register } from "../../commands/core/registry";

/** Pushes the shelf's commits. */
export const pushNotesCommand = register({
  name: "push",
  summary: "Push the shelf's commits.",
  run: () => "would push"
});
