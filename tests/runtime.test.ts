import { describe, expect, test } from "vitest";
import type { HighlightControllerLike } from "../src/content/highlight";
import { createRuntime } from "../src/content/runtime";
import { appendElement } from "./helpers";

class FakeHighlighter implements HighlightControllerLike {
  shown: string[] = [];
  clearCount = 0;

  showCurrent(occurrence: { fullText: string }): boolean {
    this.shown.push(occurrence.fullText);
    return true;
  }

  clear(): void {
    this.clearCount += 1;
  }
}

function runtimeWith(highlighter = new FakeHighlighter()) {
  return {
    highlighter,
    runtime: createRuntime(document, {
      highlighter,
      waitForRender: async () => {},
      verifyRendered: () => {},
      scroll: () => {},
    }),
  };
}

describe("HiddenFindRuntime", () => {
  test("returns serializable idle state before a search", async () => {
    const { runtime } = runtimeWith();

    const response = await runtime.handleMessage({ type: "HF_GET_STATE" });

    expect(response).toEqual({
      ok: true,
      data: {
        query: "",
        totalCount: 0,
        hiddenCount: 0,
        visibleCount: 0,
        truncated: false,
        truncationReason: null,
        currentHiddenIndex: null,
        current: null,
        pageModified: false,
      },
    });
  });

  test("auto-reveals the first hidden result and reports counts", async () => {
    appendElement(document.body, "p", "needle visible");
    const details = appendElement(document.body, "details");
    appendElement(details, "summary", "Advanced");
    appendElement(details, "p", "needle hidden");
    const { runtime } = runtimeWith();

    const response = await runtime.handleMessage({ type: "HF_SEARCH", query: "needle" });

    expect(response.ok).toBe(true);
    if (response.ok) {
      expect(response.data.hiddenCount).toBe(1);
      expect(response.data.visibleCount).toBe(1);
      expect(response.data.currentHiddenIndex).toBe(0);
      expect(response.data.current?.label).toBe("Advanced");
      expect(response.data.pageModified).toBe(true);
    }
    expect(details.open).toBe(true);
  });

  test("searches and reveals a closed details inside an open shadow root", async () => {
    const host = appendElement(document.body, "div");
    const shadow = host.attachShadow({ mode: "open" });
    const details = appendElement(shadow, "details");
    appendElement(details, "summary", "Shadow settings");
    appendElement(details, "p", "hf-shadow-golf");
    const { runtime } = runtimeWith();

    const response = await runtime.handleMessage({ type: "HF_SEARCH", query: "hf-shadow-golf" });

    expect(response.ok && response.data.hiddenCount).toBe(1);
    expect(response.ok && response.data.current?.label).toBe("Shadow settings");
    expect(details.open).toBe(true);
  });

  test("keeps text in a shadow-root details summary visible without opening details", async () => {
    const details = appendElement(document.body, "details");
    const summary = appendElement(details, "summary");
    const host = appendElement(summary, "span");
    const shadow = host.attachShadow({ mode: "open" });
    appendElement(shadow, "span", "shadow summary needle");
    const { runtime } = runtimeWith();

    const response = await runtime.handleMessage({ type: "HF_SEARCH", query: "needle" });

    expect(response.ok && response.data.hiddenCount).toBe(0);
    expect(response.ok && response.data.visibleCount).toBe(1);
    expect(response.ok && response.data.pageModified).toBe(false);
    expect(details.open).toBe(false);
  });

  test("reveals and restores a hidden HTML ancestor around SVG text", async () => {
    const wrapper = appendElement(document.body, "section");
    wrapper.hidden = true;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const svgText = document.createElementNS("http://www.w3.org/2000/svg", "text");
    svgText.textContent = "svg needle";
    svg.append(svgText);
    wrapper.append(svg);
    const { runtime } = runtimeWith();

    const searched = await runtime.handleMessage({ type: "HF_SEARCH", query: "needle" });
    expect(searched.ok && searched.data.hiddenCount).toBe(1);
    expect(wrapper.hidden).toBe(false);

    await runtime.handleMessage({ type: "HF_RESTORE" });
    expect(wrapper.hidden).toBe(true);
  });

  test("visible-only and no-result searches do not mutate the page", async () => {
    appendElement(document.body, "p", "visible needle");
    const { runtime } = runtimeWith();

    const visible = await runtime.handleMessage({ type: "HF_SEARCH", query: "needle" });
    const missing = await runtime.handleMessage({ type: "HF_SEARCH", query: "absent" });

    expect(visible.ok && visible.data.pageModified).toBe(false);
    expect(visible.ok && visible.data.visibleCount).toBe(1);
    expect(missing.ok && missing.data.totalCount).toBe(0);
    expect(missing.ok && missing.data.pageModified).toBe(false);
  });

  test("restores the previous search before scanning a new query", async () => {
    const firstDetails = appendElement(document.body, "details");
    appendElement(firstDetails, "p", "first-keyword");
    const secondDetails = appendElement(document.body, "details");
    appendElement(secondDetails, "p", "second-keyword");
    const { runtime } = runtimeWith();
    await runtime.handleMessage({ type: "HF_SEARCH", query: "first-keyword" });
    expect(firstDetails.open).toBe(true);

    await runtime.handleMessage({ type: "HF_SEARCH", query: "second-keyword" });

    expect(firstDetails.open).toBe(false);
    expect(secondDetails.open).toBe(true);
  });

  test("Restore keeps the session and navigation can reveal again", async () => {
    const details = appendElement(document.body, "details");
    appendElement(details, "p", "cycle needle cycle needle");
    const { runtime } = runtimeWith();
    await runtime.handleMessage({ type: "HF_SEARCH", query: "needle" });

    const restored = await runtime.handleMessage({ type: "HF_RESTORE" });
    expect(restored.ok && restored.data.pageModified).toBe(false);
    expect(restored.ok && restored.data.totalCount).toBe(2);
    expect(details.open).toBe(false);

    const next = await runtime.handleMessage({ type: "HF_NEXT" });
    expect(next.ok && next.data.currentHiddenIndex).toBe(1);
    expect(next.ok && next.data.pageModified).toBe(true);
    expect(details.open).toBe(true);
  });

  test("Previous and Next wrap around hidden results", async () => {
    const details = appendElement(document.body, "details");
    appendElement(details, "p", "needle one needle two");
    const { runtime } = runtimeWith();
    await runtime.handleMessage({ type: "HF_SEARCH", query: "needle" });

    const previous = await runtime.handleMessage({ type: "HF_PREVIOUS" });
    const next = await runtime.handleMessage({ type: "HF_NEXT" });

    expect(previous.ok && previous.data.currentHiddenIndex).toBe(1);
    expect(next.ok && next.data.currentHiddenIndex).toBe(0);
  });

  test("skips stale results and reports when none remain", async () => {
    const first = appendElement(document.body, "details");
    appendElement(first, "p", "needle");
    const second = appendElement(document.body, "details");
    appendElement(second, "p", "needle");
    const { runtime } = runtimeWith();
    await runtime.handleMessage({ type: "HF_SEARCH", query: "needle" });
    first.remove();

    const next = await runtime.handleMessage({ type: "HF_NEXT" });
    expect(next.ok && next.data.currentHiddenIndex).toBe(1);
    second.remove();

    const stale = await runtime.handleMessage({ type: "HF_NEXT" });
    expect(stale).toEqual({
      ok: false,
      error: { code: "STALE_SESSION", message: "The page changed after this search." },
    });
  });

  test("validates empty and malformed messages without destroying an existing session", async () => {
    const details = appendElement(document.body, "details");
    appendElement(details, "p", "needle");
    const { runtime } = runtimeWith();
    await runtime.handleMessage({ type: "HF_SEARCH", query: "needle" });

    const empty = await runtime.handleMessage({ type: "HF_SEARCH", query: "   " });
    const malformed = await runtime.handleMessage({ type: "HF_SEARCH", query: 3 });
    const state = await runtime.handleMessage({ type: "HF_GET_STATE" });

    expect(empty).toEqual({
      ok: false,
      error: { code: "EMPTY_QUERY", message: "Enter text to search for." },
    });
    expect(malformed.ok).toBe(false);
    expect(state.ok && state.data.query).toBe("needle");
    expect(details.open).toBe(true);
  });

  test("returns NO_SESSION for navigation and restore before searching", async () => {
    const { runtime } = runtimeWith();

    for (const type of ["HF_NEXT", "HF_PREVIOUS", "HF_RESTORE"] as const) {
      const response = await runtime.handleMessage({ type });
      expect(response.ok).toBe(false);
      if (!response.ok) {
        expect(response.error.code).toBe("NO_SESSION");
      }
    }
  });

  test("serializes overlapping commands so each response observes its own stable session", async () => {
    const firstDetails = appendElement(document.body, "details");
    appendElement(firstDetails, "p", "first-needle");
    const secondDetails = appendElement(document.body, "details");
    appendElement(secondDetails, "p", "second-needle");
    const renderResolvers: Array<() => void> = [];
    const { runtime } = {
      runtime: createRuntime(document, {
        highlighter: new FakeHighlighter(),
        waitForRender: async () =>
          new Promise<void>((resolve) => {
            renderResolvers.push(resolve);
          }),
        verifyRendered: () => {},
        scroll: () => {},
      }),
    };

    const first = runtime.handleMessage({ type: "HF_SEARCH", query: "first-needle" });
    await Promise.resolve();
    expect(renderResolvers).toHaveLength(1);

    const second = runtime.handleMessage({ type: "HF_SEARCH", query: "second-needle" });
    await Promise.resolve();
    expect(renderResolvers).toHaveLength(1);

    renderResolvers[0]?.();
    const firstResponse = await first;
    expect(firstResponse.ok && firstResponse.data.query).toBe("first-needle");

    await Promise.resolve();
    expect(renderResolvers).toHaveLength(2);
    expect(firstDetails.open).toBe(false);
    renderResolvers[1]?.();
    const secondResponse = await second;
    expect(secondResponse.ok && secondResponse.data.query).toBe("second-needle");
    expect(secondDetails.open).toBe(true);
  });

  test("continues processing queued commands after an earlier command returns an error", async () => {
    const details = appendElement(document.body, "details");
    appendElement(details, "p", "needle");
    const runtime = createRuntime(document, {
      highlighter: new FakeHighlighter(),
      waitForRender: async () => {},
      verifyRendered: () => {
        throw new Error("still hidden");
      },
      scroll: () => {},
    });

    const failed = await runtime.handleMessage({ type: "HF_SEARCH", query: "needle" });
    const state = await runtime.handleMessage({ type: "HF_GET_STATE" });

    expect(failed.ok).toBe(false);
    expect(!failed.ok && failed.error.code).toBe("REVEAL_FAILED");
    expect(state.ok && state.data.query).toBe("needle");
    expect(state.ok && state.data.pageModified).toBe(false);
  });
});
