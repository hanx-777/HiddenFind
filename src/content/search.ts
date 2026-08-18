import {
  CONTEXT_AFTER,
  CONTEXT_BEFORE,
  MAX_MATCHES,
  MAX_TEXT_NODES,
  MAX_TOTAL_TEXT_CHARS,
} from "../shared/constants";
import type { TextOccurrence, TruncationReason } from "../shared/types";
import { isExcludedElement } from "./dom";

export interface SearchOptions {
  maxMatches?: number;
  maxTextNodes?: number;
  maxTotalTextChars?: number;
}

export interface TextSearchResult {
  occurrences: TextOccurrence[];
  truncated: boolean;
  truncationReason: TruncationReason;
  scannedTextNodes: number;
  scannedTextChars: number;
}

interface OffsetSpan {
  start: number;
  end: number;
}

interface NormalizedOccurrence {
  start: number;
  end: number;
}

function createContext(text: string, start: number, end: number): string {
  const from = Math.max(0, start - CONTEXT_BEFORE);
  const to = Math.min(text.length, end + CONTEXT_AFTER);
  return `${from > 0 ? "…" : ""}${text.slice(from, to)}${to < text.length ? "…" : ""}`;
}

function findNormalizedOccurrences(
  normalizedText: string,
  normalizedQuery: string,
  maximum: number,
): { occurrences: NormalizedOccurrence[]; hasOverflow: boolean } {
  const occurrences: NormalizedOccurrence[] = [];
  let from = 0;

  while (from <= normalizedText.length - normalizedQuery.length) {
    const start = normalizedText.indexOf(normalizedQuery, from);
    if (start === -1) {
      break;
    }
    if (occurrences.length >= maximum) {
      return { occurrences, hasOverflow: true };
    }
    const end = start + normalizedQuery.length;
    occurrences.push({ start, end });
    from = end;
  }

  return { occurrences, hasOverflow: false };
}

function mapNormalizedOccurrencesToOriginal(
  text: string,
  normalizedOccurrences: readonly NormalizedOccurrence[],
): OffsetSpan[] {
  const offsets: OffsetSpan[] = [];
  let occurrenceIndex = 0;
  let normalizedOffset = 0;
  let originalOffset = 0;
  let currentStart: number | null = null;

  while (originalOffset < text.length && occurrenceIndex < normalizedOccurrences.length) {
    const codePoint = text.codePointAt(originalOffset);
    if (codePoint === undefined) {
      break;
    }
    const original = String.fromCodePoint(codePoint);
    const nextOriginalOffset = originalOffset + original.length;
    const nextNormalizedOffset = normalizedOffset + original.toLowerCase().length;

    while (occurrenceIndex < normalizedOccurrences.length) {
      const occurrence = normalizedOccurrences[occurrenceIndex];
      if (!occurrence || occurrence.start >= nextNormalizedOffset) {
        break;
      }
      currentStart ??= originalOffset;
      if (occurrence.end > nextNormalizedOffset) {
        break;
      }
      offsets.push({ start: currentStart, end: nextOriginalOffset });
      occurrenceIndex += 1;
      currentStart = null;
    }

    originalOffset = nextOriginalOffset;
    normalizedOffset = nextNormalizedOffset;
  }

  if (offsets.length !== normalizedOccurrences.length) {
    throw new Error("HiddenFind could not map Unicode match offsets.");
  }
  return offsets;
}

export function findTextOccurrences(
  root: Document | ShadowRoot,
  query: string,
  options: SearchOptions = {},
): TextSearchResult {
  const normalizedQuery = query.trim().toLowerCase();
  const maxMatches = options.maxMatches ?? MAX_MATCHES;
  const maxTextNodes = options.maxTextNodes ?? MAX_TEXT_NODES;
  const maxTotalTextChars = options.maxTotalTextChars ?? MAX_TOTAL_TEXT_CHARS;
  const occurrences: TextOccurrence[] = [];
  const visitedShadowRoots = new WeakSet<ShadowRoot>();
  let truncationReason: TruncationReason = null;
  let scannedTextNodes = 0;
  let scannedTextChars = 0;
  let stopped = false;

  if (!normalizedQuery) {
    return {
      occurrences,
      truncated: false,
      truncationReason,
      scannedTextNodes,
      scannedTextChars,
    };
  }

  const scanRoot = (searchRoot: Document | ShadowRoot): void => {
    if (stopped) {
      return;
    }
    if (searchRoot instanceof ShadowRoot) {
      if (visitedShadowRoots.has(searchRoot)) {
        return;
      }
      visitedShadowRoots.add(searchRoot);
    }

    const documentForRoot = searchRoot instanceof Document ? searchRoot : searchRoot.ownerDocument;
    const walker = documentForRoot.createTreeWalker(
      searchRoot,
      NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
      {
        acceptNode(node): number {
          if (node instanceof Element && isExcludedElement(node)) {
            return NodeFilter.FILTER_REJECT;
          }
          if (node instanceof Text && !node.nodeValue?.trim()) {
            return NodeFilter.FILTER_SKIP;
          }
          return NodeFilter.FILTER_ACCEPT;
        },
      },
    );

    let node: Node | null;
    while (!stopped && (node = walker.nextNode())) {
      if (node instanceof Element) {
        if (node.shadowRoot) {
          scanRoot(node.shadowRoot);
        }
        continue;
      }
      if (!(node instanceof Text)) {
        continue;
      }

      const text = node.nodeValue ?? "";
      if (scannedTextNodes >= maxTextNodes) {
        truncationReason = "text-node-limit";
        stopped = true;
        break;
      }
      if (scannedTextChars + text.length > maxTotalTextChars) {
        truncationReason = "text-character-limit";
        stopped = true;
        break;
      }
      scannedTextNodes += 1;
      scannedTextChars += text.length;

      const normalizedText = text.toLowerCase();
      const remainingMatches = Math.max(0, maxMatches - occurrences.length);
      const normalizedMatches = findNormalizedOccurrences(
        normalizedText,
        normalizedQuery,
        remainingMatches,
      );
      const originalOffsets = mapNormalizedOccurrencesToOriginal(
        text,
        normalizedMatches.occurrences,
      );

      for (const originalOffset of originalOffsets) {
        occurrences.push({
          node,
          startOffset: originalOffset.start,
          endOffset: originalOffset.end,
          fullText: text,
          context: createContext(text, originalOffset.start, originalOffset.end),
        });
      }
      if (normalizedMatches.hasOverflow) {
        truncationReason = "match-limit";
        stopped = true;
      }
    }
  };

  scanRoot(root);
  return {
    occurrences,
    truncated: truncationReason !== null,
    truncationReason,
    scannedTextNodes,
    scannedTextChars,
  };
}
