import { allCommands } from "../commands/core/registry";

/** Each command's one line of help in the reader's language, English until a translation is given. */
export function translatedSummaries(translations: Record<string, string> = {}): Record<string, string> {
  return Object.fromEntries(allCommands().map(command => [command.name, translations[command.name] ?? command.summary]));
}
