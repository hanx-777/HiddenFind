import { afterEach, describe, expect, test, vi } from "vitest";
import {
  ensureRuntime,
  getActiveTab,
  popupErrorMessage,
  preflightUrl,
  sendContentMessage,
} from "../src/popup/chrome-tab";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("popup Chrome integration", () => {
  test("rejects browser-owned schemes before injection", () => {
    for (const url of [
      "chrome://extensions",
      "chrome-extension://other/page.html",
      "devtools://devtools/bundled/inspector.html",
      "view-source:https://example.com",
    ]) {
      expect(preflightUrl(url)).toBe("unsupported");
    }
    expect(preflightUrl("file:///tmp/fixture.html")).toBe("file");
    expect(preflightUrl("https://example.com")).toBe("supported");
  });

  test("returns the active tab without requiring a tabs permission", async () => {
    vi.stubGlobal("chrome", {
      tabs: { query: vi.fn().mockResolvedValue([{ id: 42, url: "https://example.com" }]) },
    });

    await expect(getActiveTab()).resolves.toEqual({ id: 42, url: "https://example.com" });
  });

  test("maps a missing active tab to a structured error", async () => {
    vi.stubGlobal("chrome", {
      tabs: { query: vi.fn().mockResolvedValue([]) },
    });

    await expect(getActiveTab()).rejects.toMatchObject({ code: "NO_ACTIVE_TAB" });
  });

  test("injects local CSS then local JavaScript and verifies the runtime", async () => {
    const calls: string[] = [];
    vi.stubGlobal("chrome", {
      scripting: {
        insertCSS: vi.fn().mockImplementation(async () => calls.push("css")),
        executeScript: vi.fn().mockImplementation(async () => calls.push("script")),
      },
      tabs: {
        sendMessage: vi.fn().mockImplementation(async () => {
          calls.push("ping");
          return {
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
          };
        }),
      },
    });

    await ensureRuntime(42);

    expect(calls).toEqual(["css", "script", "ping"]);
  });

  test("rejects malformed responses from the page boundary", async () => {
    vi.stubGlobal("chrome", {
      tabs: { sendMessage: vi.fn().mockResolvedValue({ ok: true, data: { query: 7 } }) },
    });

    await expect(sendContentMessage(42, { type: "HF_GET_STATE" })).rejects.toMatchObject({
      code: "UNKNOWN",
    });
  });

  test("uses a specific access message for local files and a safe generic injection error", () => {
    expect(popupErrorMessage({ code: "INJECTION_FAILED", message: "blocked" }, "file:///tmp/a.html"))
      .toContain("Allow access to file URLs");
    expect(popupErrorMessage({ code: "INJECTION_FAILED", message: "blocked" }, "https://example.com"))
      .toContain("can't run on this page");
  });
});
