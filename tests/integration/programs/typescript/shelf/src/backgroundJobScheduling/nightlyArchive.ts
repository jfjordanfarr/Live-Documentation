import { lookup } from "../commands/core/registry";

/** Archives every note untouched for a month, as the archive command would one by one. */
export function nightlyArchive(shelf: Map<string, never>, stale: string[]): string[] {
  const archive = lookup("archive");
  return stale.map(id => archive.run({ args: [id], shelf }));
}
