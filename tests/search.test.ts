import { describe, expect, test } from "vitest";
import { MAX_TOTAL_TEXT_CHARS } from "../src/shared/constants";
import { findTextOccurrences } from "../src/content/search";
import { appendElement } from "./helpers";

describe("findTextOccurrences", () => {
  test("finds literal substrings case-insensitively", () => {
    appendElement(document.body, "p", "Before AUTHENTICATION timeout after");

    const result = findTextOccurrences(document, "authentication timeout");

    expect(result.occurrences).toHaveLength(1);
    expect(result.occurrences[0]?.startOffset).toBe(7);
    expect(result.occurrences[0]?.context).toBe("Before AUTHENTICATION timeout after");
  });

  test("maps lowercase-expanded Unicode matches back to original text offsets", () => {
    appendElement(document.body, "p", "AİB");

    const result = findTextOccurrences(document, "B");

    expect(result.occurrences).toHaveLength(1);
    expect(result.occurrences[0]?.startOffset).toBe(2);
    expect(result.occurrences[0]?.endOffset).toBe(3);
    expect(result.occurrences[0]?.context).toBe("AİB");
  });

  test("uses whole-string case folding for context-sensitive Unicode", () => {
    appendElement(document.body, "p", "ΟΣ");

    const result = findTextOccurrences(document, "ΟΣ");

    expect(result.occurrences).toHaveLength(1);
    expect(result.occurrences[0]?.startOffset).toBe(0);
    expect(result.occurrences[0]?.endOffset).toBe(2);
  });

  test("highlights a whole original character when lowercase expansion is partially matched", () => {
    appendElement(document.body, "p", "AİB");

    const result = findTextOccurrences(document, "i");

    expect(result.occurrences).toHaveLength(1);
    expect(result.occurrences[0]?.startOffset).toBe(1);
    expect(result.occurrences[0]?.endOffset).toBe(2);
  });

  test("keeps surrogate-pair offsets aligned with the original text", () => {
    appendElement(document.body, "p", "🙂needle");

    const result = findTextOccurrences(document, "needle");

    expect(result.occurrences[0]?.startOffset).toBe(2);
    expect(result.occurrences[0]?.endOffset).toBe(8);
  });

  test("collects non-overlapping occurrences from one text node", () => {
    appendElement(document.body, "p", "banana banana");

    const result = findTextOccurrences(document, "ana");

    expect(result.occurrences.map(({ startOffset }) => startOffset)).toEqual([1, 8]);
  });

  test("treats regex metacharacters literally", () => {
    appendElement(document.body, "p", "literal a.*b text");

    expect(findTextOccurrences(document, "a.*b").occurrences).toHaveLength(1);
  });

  test("excludes script, style, noscript, and template subtrees", () => {
    appendElement(document.body, "script", 'globalThis.hfExcludedValue = "hf-excluded-keyword";');
    appendElement(document.body, "style", ".hf-excluded-keyword { color: red; }");
    appendElement(document.body, "noscript", "hf-excluded-keyword");
    appendElement(document.body, "template", "hf-excluded-keyword");

    expect(findTextOccurrences(document, "hf-excluded-keyword").occurrences).toHaveLength(0);
  });

  test("does not search textarea form values", () => {
    appendElement(document.body, "textarea", "hf-textarea-value");

    expect(findTextOccurrences(document, "hf-textarea-value").occurrences).toHaveLength(0);
  });

  test("searches recursively inside open shadow roots", () => {
    const host = appendElement(document.body, "div");
    const shadow = host.attachShadow({ mode: "open" });
    appendElement(shadow, "p", "hf-shadow-golf");

    const result = findTextOccurrences(document, "HF-SHADOW-GOLF");

    expect(result.occurrences).toHaveLength(1);
    expect(result.occurrences[0]?.node.getRootNode()).toBe(shadow);
  });

  test("returns no occurrences for an empty query", () => {
    appendElement(document.body, "p", "anything");

    expect(findTextOccurrences(document, "   ").occurrences).toHaveLength(0);
  });

  test("caps collected matches and reports truncation", () => {
    appendElement(document.body, "p", "x x x x x");

    const result = findTextOccurrences(document, "x", { maxMatches: 3 });

    expect(result.occurrences).toHaveLength(3);
    expect(result.truncated).toBe(true);
    expect(result.truncationReason).toBe("match-limit");
  });

  test("caps a full text-budget node without allocating per-code-unit result state", () => {
    appendElement(document.body, "p", "x".repeat(MAX_TOTAL_TEXT_CHARS));

    const result = findTextOccurrences(document, "x");

    expect(result.occurrences).toHaveLength(200);
    expect(result.occurrences[0]?.startOffset).toBe(0);
    expect(result.occurrences.at(-1)?.endOffset).toBe(200);
    expect(result.truncationReason).toBe("match-limit");
  });

  test("does not report truncation when matches exactly equal the cap", () => {
    appendElement(document.body, "p", "x x x");

    const result = findTextOccurrences(document, "x", { maxMatches: 3 });

    expect(result.occurrences).toHaveLength(3);
    expect(result.truncated).toBe(false);
    expect(result.truncationReason).toBeNull();
  });

  test("caps scanned text nodes and total characters", () => {
    appendElement(document.body, "p", "first needle");
    appendElement(document.body, "p", "second needle");

    const nodeLimited = findTextOccurrences(document, "needle", { maxTextNodes: 1 });
    const charLimited = findTextOccurrences(document, "needle", { maxTotalTextChars: 5 });

    expect(nodeLimited.occurrences).toHaveLength(1);
    expect(nodeLimited.truncated).toBe(true);
    expect(nodeLimited.truncationReason).toBe("text-node-limit");
    expect(charLimited.occurrences).toHaveLength(0);
    expect(charLimited.truncated).toBe(true);
    expect(charLimited.truncationReason).toBe("text-character-limit");
  });

  test("keeps adversarial-looking snippets as plain text", () => {
    appendElement(document.body, "p", "before <img src=x onerror=alert(1)> after");

    const occurrence = findTextOccurrences(document, "onerror").occurrences[0];

    expect(occurrence?.context).toContain("<img src=x onerror=alert(1)>");
    expect(document.querySelector("img")).toBeNull();
  });
});
