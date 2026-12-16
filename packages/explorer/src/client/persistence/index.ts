/**
 * Persistence Module Index
 *
 * Re-exports the link format, resolution gate, outgoing summary, plain address,
 * history place key, view-code codec, and localStorage persistence functions.
 *
 * @module persistence
 */

export {
  FILE_KINDS,
  LINK_FORMAT,
  MAX_LINK_NAMES,
  MAX_LINK_SETTINGS,
  MAX_SETTING_NAME,
  packLink,
  readLinkText,
  type Arrangement,
  type FileKind,
  type Format4Payload,
  type LinkAsk,
  type LinkLook,
  type LinkReading,
  type LinkStart
} from "./link-format";

export {
  resolveLink,
  type Held,
  type LinkAmbiguous,
  type LinkField,
  type LinkGround,
  type LinkIssue,
  type LinkIssueReason,
  type LinkResolutionResult,
  type ReferenceLookup,
  type ResolvableLink,
  type ResolvedLink,
  type ResolvedLook,
  type ScanMismatch
} from "./link-resolve";

export {
  formatLinkSummary,
  rowHasParameterTypes,
  SHOW_AUTHORS_LABEL,
  summarizeLinkCode,
  summarizeLinkPayload,
  type LinkSummary,
  type LinkSummaryOptions
} from "./link-summary";

export { localMapHref, readPlainAddress, writePlainAddress } from "./plain-address";

export { placeOf } from "./place";

export {
  encodeViewCode,
  EXPLORER_QUERY_KEYS,
  extractCompressedFromInput,
  hasExplorerParams,
  isShareableWebSurface,
  isValidCompressedSnapshot,
  MAX_VIEW_STATE_CHARACTERS,
  mergeExplorerSearchParams,
  parseHashParams,
  readCompressedPayload,
  readLocationParam,
  SNAPSHOT_VERSION,
  unpacksWithin,
  VIEW_CODE_PREFIX,
  type LocationQueryLike,
  type WebSurfaceLocationLike,
  type WebSurfaceOptions
} from "./view-code";

export {
  applyPersistedUi,
  createPersistNavScheduler,
  createPersistUiScheduler,
  getDefaultFilters,
  getDefaultTuning,
  readPersistedNav,
  readPersistedUi
} from "./local-storage";
