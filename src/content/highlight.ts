import { HIGHLIGHT_ALL_NAME, HIGHLIGHT_CURRENT_NAME } from "../shared/constants";
import type { TextOccurrence } from "../shared/types";

export interface HighlightRegistryAdapter {
  set(name: string, ranges: Range[]): void;
  delete(name: string): void;
}

export interface HighlightControllerLike {
  showCurrent(occurrence: TextOccurrence): boolean;
  clear(): void;
}

export function isOccurrenceCurrent(occurrence: TextOccurrence): boolean {
  const currentText = occurrence.node.nodeValue;
  return (
    occurrence.node.isConnected &&
    currentText === occurrence.fullText &&
    occurrence.startOffset >= 0 &&
    occurrence.endOffset > occurrence.startOffset &&
    occurrence.endOffset <= occurrence.fullText.length
  );
}

export function occurrenceToRange(occurrence: TextOccurrence): Range {
  if (!isOccurrenceCurrent(occurrence)) {
    throw new Error("HiddenFind result is stale");
  }
  const range = occurrence.node.ownerDocument.createRange();
  range.setStart(occurrence.node, occurrence.startOffset);
  range.setEnd(occurrence.node, occurrence.endOffset);
  return range;
}

export class BrowserHighlightRegistry implements HighlightRegistryAdapter {
  set(name: string, ranges: Range[]): void {
    CSS.highlights.set(name, new Highlight(...ranges));
  }

  delete(name: string): void {
    CSS.highlights.delete(name);
  }
}

export class HighlightController implements HighlightControllerLike {
  constructor(private readonly registry: HighlightRegistryAdapter = new BrowserHighlightRegistry()) {}

  showCurrent(occurrence: TextOccurrence): boolean {
    try {
      this.registry.set(HIGHLIGHT_CURRENT_NAME, [occurrenceToRange(occurrence)]);
      return true;
    } catch {
      return false;
    }
  }

  clear(): void {
    try {
      this.registry.delete(HIGHLIGHT_ALL_NAME);
      this.registry.delete(HIGHLIGHT_CURRENT_NAME);
    } catch {
      // Highlight support is best effort; reveal and restore remain functional.
    }
  }
}
