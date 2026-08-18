import { describe, expect, test } from "vitest";
import { buildResultLabel } from "../src/content/labels";
import { getComposedAncestorElements } from "../src/content/dom";
import { appendElement } from "./helpers";

function labelFor(text: Text): string | null {
  return buildResultLabel(text, getComposedAncestorElements(text));
}

describe("buildResultLabel", () => {
  test("prefers a details summary", () => {
    const details = appendElement(document.body, "details");
    appendElement(details, "summary", "  Advanced   Settings  ");
    const text = appendElement(details, "p", "secret").firstChild as Text;

    expect(labelFor(text)).toBe("Advanced Settings");
  });

  test("uses aria-controls controller text", () => {
    const button = appendElement(document.body, "button", "Deployment options");
    button.setAttribute("aria-controls", "panel-a");
    const panel = appendElement(document.body, "section", "secret");
    panel.id = "panel-a";

    expect(labelFor(panel.firstChild as Text)).toBe("Deployment options");
  });

  test("falls back through aria-label, id, and element descriptor", () => {
    const labelled = appendElement(document.body, "section", "one");
    labelled.setAttribute("aria-label", "Debug panel");
    const identified = appendElement(document.body, "section", "two");
    identified.id = "diagnostics";
    const generic = appendElement(document.body, "aside", "three");

    expect(labelFor(labelled.firstChild as Text)).toBe("Debug panel");
    expect(labelFor(identified.firstChild as Text)).toBe("#diagnostics");
    expect(labelFor(generic.firstChild as Text)).toBe("<aside>");
  });

  test("uses a nearby heading before an id or element descriptor", () => {
    const section = appendElement(document.body, "section");
    section.id = "less-useful-id";
    appendElement(section, "h2", "Troubleshooting options");
    const text = appendElement(section, "p", "secret").firstChild as Text;

    expect(labelFor(text)).toBe("Troubleshooting options");
  });

  test("uses a preceding heading for an otherwise unlabelled region", () => {
    appendElement(document.body, "h2", "Deployment guide");
    const section = appendElement(document.body, "section");
    const text = appendElement(section, "p", "secret").firstChild as Text;

    expect(labelFor(text)).toBe("Deployment guide");
  });

  test("truncates labels to 80 characters", () => {
    const section = appendElement(document.body, "section", "secret");
    section.setAttribute("aria-label", "a".repeat(100));

    const label = labelFor(section.firstChild as Text);

    expect(label).toHaveLength(80);
    expect(label?.endsWith("…")).toBe(true);
  });
});
