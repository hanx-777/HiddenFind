import type { PopupToContentMessage } from "../shared/messages";
import type { HiddenFindError } from "../shared/types";
import {
  ensureRuntime,
  getActiveTab,
  PopupOperationError,
  popupErrorMessage,
  preflightUrl,
  sendContentMessage,
  type ActiveTabInfo,
} from "./chrome-tab";
import { runContentCommand } from "./command-runner";
import { PopupView } from "./view";

export async function startPopup(document: Document): Promise<void> {
  const view = new PopupView(document);
  let activeTab: ActiveTabInfo | null = null;

  const renderThrownError = (error: unknown): void => {
    const structured: HiddenFindError =
      error instanceof PopupOperationError
        ? { code: error.code, message: error.message }
        : { code: "UNKNOWN", message: error instanceof Error ? error.message : "Unknown error" };
    view.renderError(popupErrorMessage(structured, activeTab?.url));
  };

  const run = async (
    message: PopupToContentMessage,
    options: { busyMessage?: string; announcement?: string } = {},
  ): Promise<void> => {
    if (!activeTab) {
      view.renderError("HiddenFind couldn't find an active browser tab.");
      return;
    }
    await runContentCommand(view, activeTab, message, sendContentMessage, options);
  };

  view.onSearch(() => {
    const query = view.query.trim();
    if (!query) {
      view.showValidation();
      return;
    }
    void run({ type: "HF_SEARCH", query });
  });
  view.onPrevious(() => void run({ type: "HF_PREVIOUS" }, { busyMessage: "Opening previous match…" }));
  view.onNext(() => void run({ type: "HF_NEXT" }, { busyMessage: "Opening next match…" }));
  view.onRestore(() =>
    void run(
      { type: "HF_RESTORE" },
      { busyMessage: "Restoring page…", announcement: "Page restored." },
    ),
  );

  view.setBusy(true, "Preparing current page…");
  try {
    activeTab = await getActiveTab();
    if (preflightUrl(activeTab.url) === "unsupported") {
      throw new PopupOperationError("UNSUPPORTED_PAGE", "Chrome blocks extension access here.");
    }
    await ensureRuntime(activeTab.id);
    const response = await sendContentMessage(activeTab.id, { type: "HF_GET_STATE" });
    if (response.ok) {
      view.renderState(response.data);
    } else {
      view.renderError(popupErrorMessage(response.error, activeTab.url));
    }
  } catch (error) {
    renderThrownError(error);
  } finally {
    view.focusQuery();
  }
}
