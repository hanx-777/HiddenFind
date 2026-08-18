import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { JSDOM } from "jsdom";
import { beforeEach, describe, expect, test } from "vitest";
import { PopupView } from "../src/popup/view";
import type { HiddenFindState } from "../src/shared/types";

const idleState: HiddenFindState = {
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

let popupDocument: Document;
let view: PopupView;

beforeEach(async () => {
  const html = await readFile(resolve(process.cwd(), "static/popup.html"), "utf8");
  popupDocument = new JSDOM(html).window.document;
  view = new PopupView(popupDocument);
});

describe("PopupView", () => {
  test("ships an accessible native search form and live status", () => {
    const input = popupDocument.querySelector<HTMLInputElement>("#query");
    const label = popupDocument.querySelector<HTMLLabelElement>('label[for="query"]');
    const status = popupDocument.querySelector<HTMLElement>("#status");

    expect(input?.hasAttribute("autofocus")).toBe(true);
    expect(label?.textContent).toContain("Search hidden text");
    expect(status?.getAttribute("aria-live")).toBe("polite");
    expect(popupDocument.querySelector("#find-button")?.tagName).toBe("BUTTON");
  });

  test("renders hidden and visible counts, current context, navigation, and Restore", () => {
    view.renderState({
      ...idleState,
      query: "needle",
      totalCount: 3,
      hiddenCount: 2,
      visibleCount: 1,
      currentHiddenIndex: 0,
      current: {
        id: "match-0",
        context: "before needle after",
        label: "Advanced settings",
        reasons: ["closed-details"],
      },
      pageModified: true,
    });

    expect(popupDocument.querySelector("#hidden-count")?.textContent).toBe("✓ 2 hidden matches");
    expect(popupDocument.querySelector("#visible-count")?.textContent).toBe("1 visible match");
    expect(popupDocument.querySelector("#position")?.textContent).toBe("1 of 2");
    expect(popupDocument.querySelector("#result-label")?.textContent).toBe("Inside: Advanced settings");
    expect(popupDocument.querySelector("#result-context")?.textContent).toContain("before needle after");
    expect((popupDocument.querySelector("#navigation") as HTMLElement).hidden).toBe(false);
    expect((popupDocument.querySelector("#restore-button") as HTMLButtonElement).hidden).toBe(false);
  });

  test("renders visible-only and no-result guidance without controls", () => {
    view.renderState({ ...idleState, query: "visible", totalCount: 1, visibleCount: 1 });
    expect(popupDocument.querySelector("#status")?.textContent).toContain("No hidden matches found");
    expect((popupDocument.querySelector("#navigation") as HTMLElement).hidden).toBe(true);

    view.renderState({ ...idleState, query: "missing" });
    expect(popupDocument.querySelector("#status")?.textContent).toContain(
      "No matches found in the current page DOM",
    );
    expect(popupDocument.querySelector("#capability-note")?.textContent).toContain("already loaded");
  });

  test("renders truncation and unsupported-container safety states", () => {
    view.renderState({
      ...idleState,
      query: "x",
      totalCount: 200,
      hiddenCount: 1,
      truncated: true,
      truncationReason: "match-limit",
      currentHiddenIndex: 0,
      current: {
        id: "match-0",
        context: "x",
        label: "<dialog>",
        reasons: ["unsupported-container"],
      },
    });

    expect(popupDocument.querySelector("#status")?.textContent).toContain("couldn't safely reveal");
    expect(popupDocument.querySelector("#limit-note")?.textContent).toContain("200+");
  });

  test("renders page-size truncation without the 200+ match claim", () => {
    view.renderState({
      ...idleState,
      query: "x",
      totalCount: 12,
      hiddenCount: 0,
      visibleCount: 12,
      truncated: true,
      truncationReason: "text-node-limit",
    });

    expect(popupDocument.querySelector("#limit-note")?.textContent).toBe(
      "Search stopped early because this page is large. Results may be incomplete.",
    );
    expect(popupDocument.querySelector("#limit-note")?.textContent).not.toContain("200+");
  });

  test("renders truncated zero-result searches without the loaded-DOM capability note", () => {
    view.renderState({
      ...idleState,
      query: "missing",
      truncated: true,
      truncationReason: "text-character-limit",
    });

    expect(popupDocument.querySelector("#status")?.textContent).toBe(
      "No matches found before the search limit was reached.",
    );
    expect(popupDocument.querySelector("#limit-note")?.textContent).toContain("page is large");
    expect(popupDocument.querySelector("#capability-note")?.textContent).toBe("");
  });

  test("displays hostile page strings as text rather than popup markup", () => {
    view.renderState({
      ...idleState,
      query: "onerror",
      totalCount: 1,
      hiddenCount: 1,
      currentHiddenIndex: 0,
      current: {
        id: "match-0",
        context: "<img src=x onerror=alert(1)>",
        label: "<section>",
        reasons: ["hidden-attribute"],
      },
    });

    expect(popupDocument.querySelector("#result-context")?.textContent).toContain("<img src=x");
    expect(popupDocument.querySelector("#result-context img")).toBeNull();
  });

  test("renders busy, validation, restored, and friendly error states", () => {
    view.setBusy(true);
    expect((popupDocument.querySelector("#find-button") as HTMLButtonElement).disabled).toBe(true);
    expect(popupDocument.querySelector("#status")?.textContent).toBe("Searching current page…");

    view.showValidation();
    expect(popupDocument.querySelector("#status")?.textContent).toBe("Enter text to search for.");

    view.renderState(idleState, "Page restored.");
    expect(popupDocument.querySelector("#status")?.textContent).toBe("Page restored.");

    view.renderError("HiddenFind can't run on this page.");
    expect(popupDocument.querySelector("#status")?.textContent).toContain("can't run");
  });
});
