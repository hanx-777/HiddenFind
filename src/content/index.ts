import { failure, type ContentResponse } from "../shared/messages";
import { createRuntime, type HiddenFindRuntime } from "./runtime";

declare global {
  interface Window {
    __HIDDENFIND_RUNTIME_V1__?: HiddenFindRuntime;
  }
}

if (!window.__HIDDENFIND_RUNTIME_V1__) {
  const runtime = createRuntime(document);
  window.__HIDDENFIND_RUNTIME_V1__ = runtime;
  chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
    runtime
      .handleMessage(message)
      .then(sendResponse)
      .catch((error: unknown) => {
        const response: ContentResponse = failure({
          code: "UNKNOWN",
          message: error instanceof Error ? error.message : "HiddenFind failed unexpectedly.",
        });
        sendResponse(response);
      });
    return true;
  });
}
