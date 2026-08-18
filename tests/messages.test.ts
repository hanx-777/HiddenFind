import { describe, expect, test } from "vitest";
import { isContentResponse, isPopupToContentMessage } from "../src/shared/messages";

describe("isPopupToContentMessage", () => {
  test("accepts every command and a string search query", () => {
    expect(isPopupToContentMessage({ type: "HF_PING" })).toBe(true);
    expect(isPopupToContentMessage({ type: "HF_NEXT" })).toBe(true);
    expect(isPopupToContentMessage({ type: "HF_PREVIOUS" })).toBe(true);
    expect(isPopupToContentMessage({ type: "HF_RESTORE" })).toBe(true);
    expect(isPopupToContentMessage({ type: "HF_GET_STATE" })).toBe(true);
    expect(isPopupToContentMessage({ type: "HF_SEARCH", query: "needle" })).toBe(true);
  });

  test("rejects malformed and page-controlled messages", () => {
    expect(isPopupToContentMessage(null)).toBe(false);
    expect(isPopupToContentMessage({ type: "HF_SEARCH" })).toBe(false);
    expect(isPopupToContentMessage({ type: "HF_SEARCH", query: 7 })).toBe(false);
    expect(isPopupToContentMessage({ type: "DELETE_PAGE" })).toBe(false);
  });
});

describe("isContentResponse", () => {
  test("accepts a complete state and a known structured error", () => {
    expect(
      isContentResponse({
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
      }),
    ).toBe(true);
    expect(isContentResponse({ ok: false, error: { code: "NO_SESSION", message: "Search first" } }))
      .toBe(true);
  });

  test("rejects incomplete, mistyped, and unknown responses", () => {
    expect(isContentResponse({ ok: true, data: { query: "" } })).toBe(false);
    expect(isContentResponse({ ok: true, data: { ...idleResponseData(), totalCount: "1" } })).toBe(false);
    expect(isContentResponse({ ok: true, data: { ...idleResponseData(), hiddenCount: -1 } })).toBe(false);
    expect(isContentResponse({ ok: true, data: { ...idleResponseData(), currentHiddenIndex: 1.5 } })).toBe(false);
    expect(isContentResponse({ ok: true, data: withoutTruncationReason() })).toBe(false);
    expect(
      isContentResponse({
        ok: true,
        data: { ...idleResponseData(), truncated: true, truncationReason: null },
      }),
    ).toBe(false);
    expect(
      isContentResponse({
        ok: true,
        data: { ...idleResponseData(), truncated: false, truncationReason: "match-limit" },
      }),
    ).toBe(false);
    expect(
      isContentResponse({
        ok: true,
        data: { ...idleResponseData(), truncated: true, truncationReason: "text-node-limit" },
      }),
    ).toBe(true);
    expect(isContentResponse({ ok: false, error: { code: "DELETE_PAGE", message: "bad" } })).toBe(false);
  });
});

function idleResponseData() {
  return {
    query: "",
    totalCount: 0,
    hiddenCount: 0,
    visibleCount: 0,
    truncated: false,
    truncationReason: null,
    currentHiddenIndex: null,
    current: null,
    pageModified: false,
  };
}

function withoutTruncationReason() {
  const { truncationReason: _truncationReason, ...state } = idleResponseData();
  return state;
}
