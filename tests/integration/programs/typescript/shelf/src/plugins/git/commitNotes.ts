import { register } from "../../commands/core/registry";

/** Commits the shelf's file to a git repository beside it. */
export const commitNotesCommand = register({
  name: "commit",
  summary: "Commit the shelf to git.",
  run: ({ shelf }) => `would commit ${shelf.size} notes`
});
