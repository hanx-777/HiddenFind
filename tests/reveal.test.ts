import { describe, expect, test } from "vitest";
import { classifyOccurrence } from "../src/content/classify";
import { MutationJournal } from "../src/content/mutations";
import { revealMatch } from "../src/content/reveal";
import type { HighlightControllerLike } from "../src/content/highlight";
import type { SearchMatch } from "../src/shared/types";
import { appendElement, occurrenceFor } from "./helpers";

class FakeHighlighter implements HighlightControllerLike {
  shown = 0;
  cleared = 0;

  showCurrent(): boolean {
    this.shown += 1;
    return true;
  }

  clear(): void {
    this.cleared += 1;
  }
}

function matchFor(text: Text): SearchMatch {
  return { id: "match-0", ...classifyOccurrence(occurrenceFor(text)) };
}

const immediate = async (): Promise<void> => {};

function withRangeRects(rects: readonly unknown[], action: () => Promise<void>): Promise<void> {
  const descriptor = Object.getOwnPropertyDescriptor(Range.prototype, "getClientRects");
  Object.defineProperty(Range.prototype, "getClientRects", {
    configurable: true,
    value: () => rects,
  });
  return action().finally(() => {
    if (descriptor) {
      Object.defineProperty(Range.prototype, "getClientRects", descriptor);
    } else {
      delete (Range.prototype as { getClientRects?: unknown }).getClientRects;
    }
  });
}

describe("revealMatch", () => {
  test("reveals nested semantic containers and restores both", async () => {
    const details = appendElement(document.body, "details");
    appendElement(details, "summary", "Outer");
    const hidden = appendElement(details, "div", "hf-nested-india");
    hidden.hidden = true;
    const journal = new MutationJournal();

    const result = await revealMatch(matchFor(hidden.firstChild as Text), journal, {
      highlighter: new FakeHighlighter(),
      waitForRender: immediate,
      verifyRendered: () => {},
      scroll: () => {},
    });

    expect(result).toEqual({ status: "revealed", highlighted: true });
    expect(details.open).toBe(true);
    expect(hidden.hidden).toBe(false);
    journal.restoreAll();
    expect(details.open).toBe(false);
    expect(hidden.hidden).toBe(true);
  });

  test("does not add duplicate mutations when revealing a shared container", async () => {
    const details = appendElement(document.body, "details");
    const first = appendElement(details, "p", "first").firstChild as Text;
    const second = appendElement(details, "p", "second").firstChild as Text;
    const journal = new MutationJournal();
    const services = {
      highlighter: new FakeHighlighter(),
      waitForRender: immediate,
      verifyRendered: () => {},
      scroll: () => {},
    };

    await revealMatch(matchFor(first), journal, services);
    const sizeAfterFirst = journal.size;
    await revealMatch(matchFor(second), journal, services);

    expect(journal.size).toBe(sizeAfterFirst);
  });

  test("overrides stylesheet display none and restores the exact inline state", async () => {
    const style = appendElement(document.head, "style", ".fixture-display { display: none; }");
    expect(style.sheet).not.toBeNull();
    const hidden = appendElement(document.body, "div", "display secret");
    hidden.className = "fixture-display";
    const journal = new MutationJournal();

    const result = await revealMatch(matchFor(hidden.firstChild as Text), journal, {
      highlighter: new FakeHighlighter(),
      waitForRender: immediate,
      verifyRendered: () => {},
      scroll: () => {},
    });

    expect(result.status).toBe("revealed");
    expect(hidden.style.getPropertyValue("display")).toBe("revert");
    expect(hidden.style.getPropertyPriority("display")).toBe("important");
    journal.restoreAll();
    expect(hidden.hasAttribute("style")).toBe(false);
    expect(getComputedStyle(hidden).display).toBe("none");
  });

  test("returns unsupported without mutating a closed dialog", async () => {
    const dialog = appendElement(document.body, "dialog", "unsafe");
    const journal = new MutationJournal();

    const result = await revealMatch(matchFor(dialog.firstChild as Text), journal, {
      highlighter: new FakeHighlighter(),
      waitForRender: immediate,
      verifyRendered: () => {
        throw new Error("unsupported results should skip render verification");
      },
      scroll: () => {},
    });

    expect(result).toEqual({ status: "unsupported", highlighted: false });
    expect(dialog.open).toBe(false);
    expect(journal.size).toBe(0);
  });

  test("uses the default verifier before accepting a revealed result", async () => {
    const details = appendElement(document.body, "details");
    const text = appendElement(details, "p", "needle").firstChild as Text;
    const journal = new MutationJournal();

    await withRangeRects([{}], async () => {
      const result = await revealMatch(matchFor(text), journal, {
        highlighter: new FakeHighlighter(),
        waitForRender: immediate,
        scroll: () => {},
      });

      expect(result.status).toBe("revealed");
      expect(details.open).toBe(true);
    });
  });

  test("rolls back when the default verifier observes a reclosed details element", async () => {
    const details = appendElement(document.body, "details");
    const text = appendElement(details, "p", "needle").firstChild as Text;
    const journal = new MutationJournal();

    await expect(
      revealMatch(matchFor(text), journal, {
        highlighter: new FakeHighlighter(),
        waitForRender: async () => {
          details.open = false;
        },
        scroll: () => {},
      }),
    ).rejects.toThrow("did not remain revealed");
    expect(details.open).toBe(false);
    expect(journal.size).toBe(0);
  });

  test("rolls back when the default verifier receives no range client rect", async () => {
    const details = appendElement(document.body, "details");
    const text = appendElement(details, "p", "needle").firstChild as Text;
    const journal = new MutationJournal();

    await withRangeRects([], async () => {
      await expect(
        revealMatch(matchFor(text), journal, {
          highlighter: new FakeHighlighter(),
          waitForRender: immediate,
          scroll: () => {},
        }),
      ).rejects.toThrow("did not render a visible text range");
    });
    expect(details.open).toBe(false);
    expect(journal.size).toBe(0);
  });

  test("rolls back local mutations when range resolution fails", async () => {
    const details = appendElement(document.body, "details");
    const text = appendElement(details, "p", "needle").firstChild as Text;
    const match = matchFor(text);
    match.occurrence.endOffset = 999;
    const journal = new MutationJournal();

    await expect(
      revealMatch(match, journal, {
        highlighter: new FakeHighlighter(),
        waitForRender: immediate,
        verifyRendered: () => {},
        scroll: () => {},
      }),
    ).rejects.toThrow("stale");
    expect(details.open).toBe(false);
    expect(journal.size).toBe(0);
  });

  test("rolls back only local mutations when final render verification fails", async () => {
    const firstDetails = appendElement(document.body, "details");
    const firstText = appendElement(firstDetails, "p", "first").firstChild as Text;
    const secondDetails = appendElement(document.body, "details");
    const secondText = appendElement(secondDetails, "p", "second").firstChild as Text;
    const journal = new MutationJournal();

    await revealMatch(matchFor(firstText), journal, {
      highlighter: new FakeHighlighter(),
      waitForRender: immediate,
      verifyRendered: () => {},
      scroll: () => {},
    });
    const sizeAfterFirst = journal.size;

    await expect(
      revealMatch(matchFor(secondText), journal, {
        highlighter: new FakeHighlighter(),
        waitForRender: async () => {
          secondDetails.open = false;
        },
        verifyRendered: () => {
          throw new Error("match did not render");
        },
        scroll: () => {},
      }),
    ).rejects.toThrow("match did not render");
    expect(firstDetails.open).toBe(true);
    expect(secondDetails.open).toBe(false);
    expect(journal.size).toBe(sizeAfterFirst);
  });

  test("treats CSS Highlight failures as a reveal success without rollback", async () => {
    const details = appendElement(document.body, "details");
    const text = appendElement(details, "p", "needle").firstChild as Text;
    const journal = new MutationJournal();

    const result = await revealMatch(matchFor(text), journal, {
      highlighter: {
        showCurrent: () => {
          throw new Error("highlight registry unavailable");
        },
        clear: () => {},
      },
      waitForRender: immediate,
      verifyRendered: () => {},
      scroll: () => {},
    });

    expect(result).toEqual({ status: "revealed", highlighted: false });
    expect(details.open).toBe(true);
    expect(journal.size).toBe(1);
  });
});
