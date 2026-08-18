import { describe, expect, test, vi } from "vitest";
import { classifyOccurrence } from "../src/content/classify";
import { AriaControllerIndex } from "../src/content/dom";
import { appendElement, occurrenceFor } from "./helpers";

function classifyText(text: Text) {
  return classifyOccurrence(occurrenceFor(text));
}

describe("classifyOccurrence", () => {
  test("classifies closed details content as hidden", () => {
    const details = appendElement(document.body, "details");
    appendElement(details, "summary", "Advanced settings");
    const text = appendElement(details, "p", "hf-details-bravo").firstChild as Text;

    const result = classifyText(text);

    expect(result.hidden).toBe(true);
    expect(result.reasons).toContain("closed-details");
    expect(result.revealPlan).toContainEqual({ kind: "details", element: details });
  });

  test("does not classify an open details element solely as hidden", () => {
    const details = appendElement(document.body, "details");
    details.open = true;
    const text = appendElement(details, "p", "open content").firstChild as Text;

    expect(classifyText(text).reasons).not.toContain("closed-details");
  });

  test("does not classify the summary of closed details as hidden", () => {
    const details = appendElement(document.body, "details");
    const text = appendElement(details, "summary", "Visible summary").firstChild as Text;

    expect(classifyText(text).reasons).not.toContain("closed-details");
  });

  test("does not classify open shadow text inside the first details summary as hidden", () => {
    const details = appendElement(document.body, "details");
    const summary = appendElement(details, "summary");
    const host = appendElement(summary, "span");
    const shadow = host.attachShadow({ mode: "open" });
    const text = appendElement(shadow, "span", "shadow summary text").firstChild as Text;

    expect(classifyText(text).reasons).not.toContain("closed-details");
  });

  test("classifies a later summary in closed details as hidden content", () => {
    const details = appendElement(document.body, "details");
    appendElement(details, "summary", "Visible summary");
    const text = appendElement(details, "summary", "Later summary text").firstChild as Text;

    expect(classifyText(text).reasons).toContain("closed-details");
  });

  test("classifies hidden and aria-hidden ancestors", () => {
    const outer = appendElement(document.body, "section");
    outer.hidden = true;
    const inner = appendElement(outer, "div", "secret");
    inner.setAttribute("aria-hidden", "true");

    const result = classifyText(inner.firstChild as Text);

    expect(result.reasons).toEqual(expect.arrayContaining(["hidden-attribute", "aria-hidden"]));
  });

  test("detects an aria-controls controller in the same root", () => {
    const button = appendElement(document.body, "button", "Deployment options");
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-controls", "panel-a unrelated");
    const panel = appendElement(document.body, "section", "controlled secret");
    panel.id = "panel-a";
    panel.hidden = true;

    const result = classifyText(panel.firstChild as Text);

    expect(result.reasons).toContain("aria-expanded");
    expect(result.revealPlan).toContainEqual({
      kind: "attribute",
      element: button,
      name: "aria-expanded",
      value: "true",
    });
  });

  test("deduplicates reasons from nested hidden ancestors", () => {
    const outer = appendElement(document.body, "div");
    outer.hidden = true;
    const inner = appendElement(outer, "div", "nested");
    inner.hidden = true;

    const result = classifyText(inner.firstChild as Text);

    expect(result.reasons.filter((reason) => reason === "hidden-attribute")).toHaveLength(1);
  });

  test("classifies computed style hiding modes", () => {
    const display = appendElement(document.body, "div", "display secret");
    display.style.display = "none";
    const visibility = appendElement(document.body, "div", "visibility secret");
    visibility.style.visibility = "hidden";
    const content = appendElement(document.body, "div", "content secret");
    content.style.setProperty("content-visibility", "hidden");

    expect(classifyText(display.firstChild as Text).reasons).toContain("display-none");
    expect(classifyText(visibility.firstChild as Text).reasons).toContain("visibility-hidden");
    expect(classifyText(content.firstChild as Text).reasons).toContain("content-visibility-hidden");
  });

  test("marks a closed dialog unsupported instead of creating style targets", () => {
    const dialog = appendElement(document.body, "dialog", "unsafe secret");

    const result = classifyText(dialog.firstChild as Text);

    expect(result.reasons).toContain("unsupported-container");
    expect(result.revealPlan).toContainEqual({
      kind: "unsupported",
      element: dialog,
      reason: "closed-dialog",
    });
    expect(result.revealPlan.some((target) => target.kind === "style")).toBe(false);
  });

  test("does not force-open native popovers, application menus, or media controls", () => {
    const popover = appendElement(document.body, "div", "popover secret");
    popover.setAttribute("popover", "auto");
    const menu = appendElement(document.body, "div", "menu secret");
    menu.setAttribute("role", "menu");
    menu.style.display = "none";
    const video = appendElement(document.body, "video", "media secret");

    for (const text of [popover.firstChild, menu.firstChild, video.firstChild] as Text[]) {
      const result = classifyText(text);
      expect(result.reasons).toEqual(["unsupported-container"]);
      expect(result.revealPlan.every((target) => target.kind === "unsupported")).toBe(true);
    }
  });

  test("does not mark a visible application menu unsupported", () => {
    const menu = appendElement(document.body, "div", "visible menu text");
    menu.setAttribute("role", "menu");

    expect(classifyText(menu.firstChild as Text).reasons).not.toContain("unsupported-container");
  });

  test("treats a menu inside a hidden ancestor as an unsupported application menu", () => {
    const wrapper = appendElement(document.body, "section");
    wrapper.hidden = true;
    const menu = appendElement(wrapper, "div", "hidden menu item");
    menu.setAttribute("role", "menu");
    menu.style.display = "block";

    const result = classifyText(menu.firstChild as Text);

    expect(result.reasons).toEqual(["unsupported-container"]);
    expect(result.revealPlan).toContainEqual({
      kind: "unsupported",
      element: menu,
      reason: "application-menu",
    });
    expect(result.revealPlan.some((target) => target.kind !== "unsupported")).toBe(false);
  });

  test("treats whitespace-separated menu role tokens as unsupported", () => {
    const wrapper = appendElement(document.body, "section");
    wrapper.hidden = true;
    const menu = appendElement(wrapper, "div", "tokenized menu item");
    menu.setAttribute("role", "unknown MENU presentation");

    const result = classifyText(menu.firstChild as Text);

    expect(result.reasons).toEqual(["unsupported-container"]);
    expect(result.revealPlan).toEqual([
      { kind: "unsupported", element: menu, reason: "application-menu" },
    ]);
  });

  test("walks through SVG ancestors to detect a hidden HTML container", () => {
    const wrapper = appendElement(document.body, "section");
    wrapper.hidden = true;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const svgText = document.createElementNS("http://www.w3.org/2000/svg", "text");
    svgText.textContent = "svg hidden text";
    svg.append(svgText);
    wrapper.append(svg);

    const result = classifyText(svgText.firstChild as Text);

    expect(result.reasons).toContain("hidden-attribute");
    expect(result.revealPlan).toContainEqual({
      kind: "attribute",
      element: wrapper,
      name: "hidden",
    });
  });

  test("uses a shared aria-controls index across classification and labeling", () => {
    const button = appendElement(document.body, "button", "Indexed controller");
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-controls", "indexed-panel");
    const panel = appendElement(document.body, "section", "indexed secret");
    panel.id = "indexed-panel";
    panel.hidden = true;
    const querySelectorAll = vi.spyOn(document, "querySelectorAll");

    const result = classifyOccurrence(occurrenceFor(panel.firstChild as Text), {
      controllerIndex: new AriaControllerIndex(),
    });

    expect(result.label).toBe("Indexed controller");
    expect(result.revealPlan).toContainEqual({
      kind: "attribute",
      element: button,
      name: "aria-expanded",
      value: "true",
    });
    expect(
      querySelectorAll.mock.calls.filter(([selector]) => selector === "[aria-controls]"),
    ).toHaveLength(1);
  });
});
