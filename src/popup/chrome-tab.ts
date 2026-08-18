import {
  isContentResponse,
  type ContentResponse,
  type PopupToContentMessage,
} from "../shared/messages";
import type { HiddenFindError, HiddenFindErrorCode } from "../shared/types";

export interface ActiveTabInfo {
  id: number;
  url?: string;
}

export type UrlPreflight = "supported" | "unsupported" | "file";

export class PopupOperationError extends Error {
  constructor(
    readonly code: HiddenFindErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "PopupOperationError";
  }
}

export function preflightUrl(url: string | undefined): UrlPreflight {
  if (!url) {
    return "supported";
  }
  if (url.startsWith("file://")) {
    return "file";
  }
  if (
    url.startsWith("chrome://") ||
    url.startsWith("chrome-extension://") ||
    url.startsWith("devtools://") ||
    url.startsWith("view-source:")
  ) {
    return "unsupported";
  }
  return "supported";
}

export async function getActiveTab(): Promise<ActiveTabInfo> {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (typeof tab?.id !== "number") {
      throw new PopupOperationError("NO_ACTIVE_TAB", "No active browser tab is available.");
    }
    return { id: tab.id, url: tab.url };
  } catch (error) {
    if (error instanceof PopupOperationError) {
      throw error;
    }
    throw new PopupOperationError(
      "NO_ACTIVE_TAB",
      error instanceof Error ? error.message : "No active browser tab is available.",
    );
  }
}

export async function sendContentMessage(
  tabId: number,
  message: PopupToContentMessage,
): Promise<ContentResponse> {
  const response: unknown = await chrome.tabs.sendMessage(tabId, message);
  if (!isContentResponse(response)) {
    throw new PopupOperationError("UNKNOWN", "HiddenFind received an invalid page response.");
  }
  return response;
}

export async function ensureRuntime(tabId: number): Promise<void> {
  try {
    await chrome.scripting.insertCSS({ target: { tabId }, files: ["content.css"] });
    await chrome.scripting.executeScript({ target: { tabId }, files: ["content.js"] });
    const response = await sendContentMessage(tabId, { type: "HF_PING" });
    if (!response.ok) {
      throw new PopupOperationError("INJECTION_FAILED", response.error.message);
    }
  } catch (error) {
    if (error instanceof PopupOperationError && error.code === "INJECTION_FAILED") {
      throw error;
    }
    throw new PopupOperationError(
      "INJECTION_FAILED",
      error instanceof Error ? error.message : "HiddenFind could not access this page.",
    );
  }
}

export function popupErrorMessage(error: HiddenFindError, url?: string): string {
  if (error.code === "EMPTY_QUERY") {
    return "Enter text to search for.";
  }
  if (error.code === "STALE_SESSION") {
    return "The page changed. Search again.";
  }
  if (error.code === "NO_SESSION") {
    return "Run a search first.";
  }
  if (error.code === "REVEAL_FAILED") {
    return "Something went wrong while revealing this match. The page was left unchanged where possible.";
  }
  if (error.code === "NO_ACTIVE_TAB") {
    return "HiddenFind couldn't find an active browser tab.";
  }
  if (error.code === "INJECTION_FAILED" && preflightUrl(url) === "file") {
    return 'HiddenFind doesn\'t currently have access to this local file. Chrome may require "Allow access to file URLs" for the extension.';
  }
  if (error.code === "UNSUPPORTED_PAGE" || error.code === "INJECTION_FAILED") {
    return "HiddenFind can't run on this page. Chrome blocks extensions on some browser pages, extension pages, the Chrome Web Store, and built-in viewers.";
  }
  return "HiddenFind ran into an unexpected problem. Try the search again.";
}
