/** How loud a line is. */
export type Level = "debug" | "info" | "warn";

/** Writes a line when the environment asks for its level. */
export function log(level: Level, message: string): void {
  if (level !== "debug" || process.env.SHELF_DEBUG) console.error(`[${level}] ${message}`);
}
