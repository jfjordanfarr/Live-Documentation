import { register } from "../../../commands/core/registry";

/** Uploads the shelf to a storage bucket. */
export const uploadShelfCommand = register({
  name: "upload",
  summary: "Upload the shelf to a bucket.",
  run: ({ shelf }) => `would upload ${shelf.size} notes`
});
