import { register } from "../../../commands/core/registry";

/** Downloads a shelf from a storage bucket. */
export const downloadShelfCommand = register({
  name: "download",
  summary: "Download a shelf from a bucket.",
  run: () => "would download"
});
