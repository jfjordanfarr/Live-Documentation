import { allCommands, lookup } from "./registry";

/** One line for each command, or the one asked about. */
export function helpText(name?: string): string {
  if (name) return `${name}: ${lookup(name).summary}`;
  return allCommands().map(command => `  ${command.name.padEnd(10)}${command.summary}`).join("\n");
}
