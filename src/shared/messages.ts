import type { HiddenFindError, HiddenFindState } from "./types";

export type PopupToContentMessage =
  | { type: "HF_PING" }
  | { type: "HF_SEARCH"; query: string }
  | { type: "HF_NEXT" }
  | { type: "HF_PREVIOUS" }
  | { type: "HF_RESTORE" }
  | { type: "HF_GET_STATE" };

export type ContentResponse =
  | { ok: true; data: HiddenFindState }
  | { ok: false; error: HiddenFindError };

const COMMANDS_WITHOUT_PAYLOAD = new Set([
  "HF_PING",
  "HF_NEXT",
  "HF_PREVIOUS",
  "HF_RESTORE",
  "HF_GET_STATE",
]);

const ERROR_CODES = new Set([
  "EMPTY_QUERY",
  "UNSUPPORTED_PAGE",
  "INJECTION_FAILED",
  "NO_ACTIVE_TAB",
  "NO_SESSION",
  "STALE_SESSION",
  "REVEAL_FAILED",
  "UNKNOWN",
]);

const HIDDEN_REASONS = new Set([
  "closed-details",
  "hidden-attribute",
  "aria-hidden",
  "aria-expanded",
  "display-none",
  "visibility-hidden",
  "content-visibility-hidden",
  "unsupported-container",
]);

const TRUNCATION_REASONS = new Set([
  "match-limit",
  "text-node-limit",
  "text-character-limit",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isNullableInteger(value: unknown): value is number | null {
  return value === null || isNonNegativeInteger(value);
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isCurrentSummary(value: unknown): boolean {
  if (value === null) {
    return true;
  }
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.context === "string" &&
    (typeof value.label === "string" || value.label === null) &&
    Array.isArray(value.reasons) &&
    value.reasons.every((reason) => typeof reason === "string" && HIDDEN_REASONS.has(reason))
  );
}

function isHiddenFindState(value: unknown): boolean {
  if (
    !isRecord(value) ||
    typeof value.query !== "string" ||
    !isNonNegativeInteger(value.totalCount) ||
    !isNonNegativeInteger(value.hiddenCount) ||
    !isNonNegativeInteger(value.visibleCount) ||
    typeof value.truncated !== "boolean" ||
    !("truncationReason" in value) ||
    !(
      value.truncationReason === null ||
      (typeof value.truncationReason === "string" &&
        TRUNCATION_REASONS.has(value.truncationReason))
    ) ||
    !isNullableInteger(value.currentHiddenIndex) ||
    !isCurrentSummary(value.current) ||
    typeof value.pageModified !== "boolean"
  ) {
    return false;
  }
  if (value.totalCount !== value.hiddenCount + value.visibleCount) {
    return false;
  }
  if (value.truncated !== (value.truncationReason !== null)) {
    return false;
  }
  return value.currentHiddenIndex === null || value.currentHiddenIndex < value.hiddenCount;
}

export function isPopupToContentMessage(value: unknown): value is PopupToContentMessage {
  if (typeof value !== "object" || value === null || !("type" in value)) {
    return false;
  }

  const type = value.type;
  if (typeof type !== "string") {
    return false;
  }
  if (COMMANDS_WITHOUT_PAYLOAD.has(type)) {
    return true;
  }
  return type === "HF_SEARCH" && "query" in value && typeof value.query === "string";
}

export function isContentResponse(value: unknown): value is ContentResponse {
  if (!isRecord(value) || typeof value.ok !== "boolean") {
    return false;
  }
  if (value.ok) {
    return "data" in value && isHiddenFindState(value.data);
  }
  return (
    "error" in value &&
    isRecord(value.error) &&
    typeof value.error.code === "string" &&
    ERROR_CODES.has(value.error.code) &&
    typeof value.error.message === "string"
  );
}

export function success(data: HiddenFindState): ContentResponse {
  return { ok: true, data };
}

export function failure(error: HiddenFindError): ContentResponse {
  return { ok: false, error };
}
