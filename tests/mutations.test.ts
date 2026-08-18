import { describe, expect, test } from "vitest";
import { MutationJournal, restoreMutations } from "../src/content/mutations";
import { appendElement } from "./helpers";

describe("MutationJournal", () => {
  test("opens details and restores its prior state", () => {
    const details = appendElement(document.body, "details");
    const journal = new MutationJournal();

    journal.openDetails(details);
    expect(details.open).toBe(true);

    journal.restoreAll();
    expect(details.open).toBe(false);
  });

  test("restores removed and changed attributes exactly", () => {
    const element = appendElement(document.body, "section");
    element.setAttribute("hidden", "until-found");
    element.setAttribute("aria-hidden", "true");
    const journal = new MutationJournal();

    journal.removeAttribute(element, "hidden");
    journal.setAttribute(element, "aria-hidden", "false");
    journal.restoreAll();

    expect(element.getAttribute("hidden")).toBe("until-found");
    expect(element.getAttribute("aria-hidden")).toBe("true");
  });

  test("restores one style property without losing unrelated styles or priority", () => {
    const element = appendElement(document.body, "div");
    element.style.color = "red";
    element.style.setProperty("display", "none", "important");
    element.style.margin = "8px";
    const journal = new MutationJournal();

    journal.setStyle(element, "display", "revert", "important");
    journal.restoreAll();

    expect(element.style.color).toBe("red");
    expect(element.style.getPropertyValue("display")).toBe("none");
    expect(element.style.getPropertyPriority("display")).toBe("important");
    expect(element.style.margin).toBe("8px");
  });

  test("removes an empty style attribute that HiddenFind created", () => {
    const element = appendElement(document.body, "div");
    const journal = new MutationJournal();

    journal.setStyle(element, "display", "block", "important");
    journal.restoreAll();

    expect(element.hasAttribute("style")).toBe(false);
  });

  test("restores entries in reverse application order", () => {
    const restored: string[] = [];

    restoreMutations([
      { key: "first", restore: () => restored.push("first") },
      { key: "second", restore: () => restored.push("second") },
      { key: "third", restore: () => restored.push("third") },
    ]);

    expect(restored).toEqual(["third", "second", "first"]);
  });

  test("does not overwrite a value changed later by the page", () => {
    const element = appendElement(document.body, "div");
    element.style.display = "none";
    element.setAttribute("aria-hidden", "true");
    const journal = new MutationJournal();

    journal.setStyle(element, "display", "revert", "important");
    journal.setAttribute(element, "aria-hidden", "false");
    element.style.display = "grid";
    element.setAttribute("aria-hidden", "mixed");
    journal.restoreAll();

    expect(element.style.display).toBe("grid");
    expect(element.getAttribute("aria-hidden")).toBe("mixed");
  });

  test("skips disconnected elements without throwing", () => {
    const element = appendElement(document.body, "div");
    const journal = new MutationJournal();
    journal.setAttribute(element, "aria-hidden", "false");
    element.remove();

    expect(() => journal.restoreAll()).not.toThrow();
  });

  test("deduplicates the same element property within one session", () => {
    const element = appendElement(document.body, "div");
    const journal = new MutationJournal();

    expect(journal.setStyle(element, "display", "revert", "important")).toBe(true);
    expect(journal.setStyle(element, "display", "block", "important")).toBe(false);
    expect(journal.size).toBe(1);
  });

  test("rolls back only entries created after a checkpoint", () => {
    const before = appendElement(document.body, "div");
    const after = appendElement(document.body, "div");
    const journal = new MutationJournal();
    journal.setAttribute(before, "aria-hidden", "false");
    const checkpoint = journal.checkpoint();
    journal.setAttribute(after, "aria-hidden", "false");

    journal.rollbackTo(checkpoint);

    expect(before.getAttribute("aria-hidden")).toBe("false");
    expect(after.hasAttribute("aria-hidden")).toBe(false);
    expect(journal.size).toBe(1);
  });
});
