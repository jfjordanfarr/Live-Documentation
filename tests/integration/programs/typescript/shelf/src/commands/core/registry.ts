import { log } from "../../util/logging";
import { DuplicateCommandError, UnknownCommandError } from "./errors";
import type { Command } from "./types";

const commands = new Map<string, Command>();

/** Adds a command under its name; a name already taken is refused. */
export function register(command: Command): Command {
  if (commands.has(command.name)) throw new DuplicateCommandError(command.name);
  commands.set(command.name, command);
  log("debug", `registered ${command.name}`);
  return command;
}

/** The command of a name, or an error naming it. */
export function lookup(name: string): Command {
  const command = commands.get(name);
  if (!command) throw new UnknownCommandError(name);
  return command;
}

/** Every registered command, by name. */
export function allCommands(): Command[] {
  return [...commands.values()].sort((a, b) => a.name.localeCompare(b.name));
}
