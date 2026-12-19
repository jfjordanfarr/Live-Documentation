/**
 * Read the one configuration applied to a workspace today and across every step of its history.
 * A command may point to a file anywhere. A folder's own configuration must belong to that folder.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";

import { realPathWithin } from "../tooling/nodeHost";
import {
  LIVE_DOCUMENTATION_CONFIG_FILENAME,
  parseLiveDocumentationConfigBytes,
  type LiveDocumentationConfigInput
} from "./liveDocumentationConfig";

/** Returns the configured overrides, or none if the workspace has no configuration of its own. */
export async function readWorkspaceConfiguration(workspaceRoot: string, configPath?: string): Promise<LiveDocumentationConfigInput> {
  const file = configPath === undefined ? path.join(workspaceRoot, LIVE_DOCUMENTATION_CONFIG_FILENAME) : path.resolve(configPath);
  try {
    const real = configPath === undefined ? await realPathWithin(workspaceRoot, file) : file;
    if (real === undefined) {
      throw new Error(`the link leads out of ${workspaceRoot}. To use an external configuration, name it with --config.`);
    }
    return parseLiveDocumentationConfigBytes(await readFile(real));
  } catch (error) {
    if (configPath === undefined && (error as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw new Error(`cannot read the configuration at ${file}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
  }
}
