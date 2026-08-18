import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { JSDOM } from "jsdom";
import { describe, expect, test } from "vitest";
import { runContentCommand } from "../src/popup/command-runner";
import { PopupView } from "../src/popup/view";
import type { HiddenFindState } from "../src/shared/types";

const modifiedState: HiddenFindState = {
  query: "needle",
  totalCount: 2,
  hiddenCount: 2,
  visibleCount: 0,
  truncated: false,
  truncationReason: null,
  currentHiddenIndex: 0,
  current: {
    id: "match-0",
    context: "before needle after",
    label: "Advanced settings",
    reasons: ["closed-details"],
  },
  pageModified: true,
};

describe("runContentCommand", () => {
  test("recovers state after a structured command failure so Restore remains available", async () => {
    const html = await readFile(resolve(process.cwd(), "static/popup.html"), "utf8");
    const popupDocument = new JSDOM(html).window.document;
    const view = new PopupView(popupDocument);
    view.renderState(modifiedState);
    const sent: string[] = [];

    await runContentCommand(
      view,
      { id: 42, url: "https://example.com" },
      { type: "HF_NEXT" },
      async (_tabId, message) => {
        sent.push(message.type);
        if (message.type === "HF_NEXT") {
          return {
            ok: false,
            error: { code: "REVEAL_FAILED", message: "layout changed" },
          };
        }
        return { ok: true, data: modifiedState };
      },
      { busyMessage: "Opening next match…" },
    );

    expect(sent).toEqual(["HF_NEXT", "HF_GET_STATE"]);
    expect(popupDocument.querySelector("#status")?.textContent).toContain(
      "Something went wrong while revealing this match",
    );
    expect((popupDocument.querySelector("#restore-button") as HTMLButtonElement).hidden).toBe(false);
    expect(popupDocument.querySelector("#position")?.textContent).toBe("1 of 2");
  });

  test("falls back to the plain error state when state recovery cannot be read", async () => {
    const html = await readFile(resolve(process.cwd(), "static/popup.html"), "utf8");
    const popupDocument = new JSDOM(html).window.document;
    const view = new PopupView(popupDocument);
    view.renderState(modifiedState);

    await runContentCommand(
      view,
      { id: 42, url: "https://example.com" },
      { type: "HF_NEXT" },
      async (_tabId, message) => {
        if (message.type === "HF_NEXT") {
          return {
            ok: false,
            error: { code: "REVEAL_FAILED", message: "layout changed" },
          };
        }
        throw new Error("message channel closed");
      },
    );

    expect(popupDocument.querySelector("#status")?.textContent).toContain(
      "Something went wrong while revealing this match",
    );
    expect((popupDocument.querySelector("#restore-button") as HTMLButtonElement).hidden).toBe(true);
  });
});
