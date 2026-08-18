import { describe, expect, test } from "vitest";
import {
  HighlightController,
  occurrenceToRange,
  type HighlightRegistryAdapter,
} from "../src/content/highlight";
import { HIGHLIGHT_CURRENT_NAME } from "../src/shared/constants";
import { appendElement, occurrenceFor } from "./helpers";

class FakeRegistry implements HighlightRegistryAdapter {
  readonly values = new Map<string, Range[]>();

  set(name: string, ranges: Range[]): void {
    this.values.set(name, ranges);
  }

  delete(name: string): void {
    this.values.delete(name);
  }
}

describe("HighlightController", () => {
  test("creates a range with the occurrence offsets", () => {
    const text = appendElement(document.body, "p", "before needle after").firstChild as Text;
    const occurrence = occurrenceFor(text, 7, 13);

    expect(occurrenceToRange(occurrence).toString()).toBe("needle");
  });

  test("rejects a stale occurrence whose text changed", () => {
    const text = appendElement(document.body, "p", "needle").firstChild as Text;
    const occurrence = occurrenceFor(text);
    text.nodeValue = "changed";

    expect(() => occurrenceToRange(occurrence)).toThrow("stale");
  });

  test("registers and clears the current highlight", () => {
    const text = appendElement(document.body, "p", "needle").firstChild as Text;
    const registry = new FakeRegistry();
    const controller = new HighlightController(registry);

    expect(controller.showCurrent(occurrenceFor(text))).toBe(true);
    expect(registry.values.get(HIGHLIGHT_CURRENT_NAME)?.[0]?.toString()).toBe("needle");

    controller.clear();
    expect(registry.values.size).toBe(0);
  });

  test("degrades safely if highlight registration throws", () => {
    const text = appendElement(document.body, "p", "needle").firstChild as Text;
    const registry: HighlightRegistryAdapter = {
      set() {
        throw new Error("unsupported");
      },
      delete() {},
    };

    expect(new HighlightController(registry).showCurrent(occurrenceFor(text))).toBe(false);
  });
});
