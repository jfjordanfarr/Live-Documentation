/** A command asked for that no one registered. */
export class UnknownCommandError extends Error {
  constructor(readonly command: string) {
    super(`No command named "${command}"`);
  }
}

/** A name registered twice. */
export class DuplicateCommandError extends Error {
  constructor(readonly command: string) {
    super(`"${command}" is already registered`);
  }
}
