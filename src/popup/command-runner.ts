import type { ContentResponse, PopupToContentMessage } from "../shared/messages";
import type { HiddenFindError } from "../shared/types";
import {
  PopupOperationError,
  popupErrorMessage,
  sendContentMessage,
  type ActiveTabInfo,
} from "./chrome-tab";
import { PopupView } from "./view";

export interface CommandRunOptions {
  busyMessage?: string;
  announcement?: string;
}

export type ContentMessageSender = (
  tabId: number,
  message: PopupToContentMessage,
) => Promise<ContentResponse>;

function errorFromThrown(error: unknown): HiddenFindError {
  if (error instanceof PopupOperationError) {
    return { code: error.code, message: error.message };
  }
  return { code: "UNKNOWN", message: error instanceof Error ? error.message : "Unknown error" };
}

async function recoverStateAfterFailure(
  view: PopupView,
  activeTab: ActiveTabInfo,
  error: HiddenFindError,
  sendMessage: ContentMessageSender,
): Promise<void> {
  const message = popupErrorMessage(error, activeTab.url);
  try {
    const state = await sendMessage(activeTab.id, { type: "HF_GET_STATE" });
    if (state.ok) {
      view.renderState(state.data, message);
      return;
    }
  } catch {
    // The primary command error is more useful than a second transport failure.
  }
  view.renderError(message);
}

export async function runContentCommand(
  view: PopupView,
  activeTab: ActiveTabInfo,
  command: PopupToContentMessage,
  sendMessage: ContentMessageSender = sendContentMessage,
  options: CommandRunOptions = {},
): Promise<void> {
  view.setBusy(true, options.busyMessage);
  try {
    const response = await sendMessage(activeTab.id, command);
    if (response.ok) {
      view.renderState(response.data, options.announcement);
      return;
    }
    await recoverStateAfterFailure(view, activeTab, response.error, sendMessage);
  } catch (error) {
    view.renderError(popupErrorMessage(errorFromThrown(error), activeTab.url));
  }
}
