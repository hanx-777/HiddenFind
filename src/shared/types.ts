export type HiddenReason =
  | "closed-details"
  | "hidden-attribute"
  | "aria-hidden"
  | "aria-expanded"
  | "display-none"
  | "visibility-hidden"
  | "content-visibility-hidden"
  | "unsupported-container";

export interface TextOccurrence {
  node: Text;
  startOffset: number;
  endOffset: number;
  fullText: string;
  context: string;
}

export type TruncationReason =
  | "match-limit"
  | "text-node-limit"
  | "text-character-limit"
  | null;

export type RevealTarget =
  | { kind: "details"; element: HTMLDetailsElement }
  | {
      kind: "attribute";
      element: HTMLElement;
      name: "hidden" | "aria-hidden" | "aria-expanded";
      value?: string;
    }
  | {
      kind: "style";
      element: HTMLElement;
      property: "display" | "visibility" | "content-visibility";
      value: string;
      priority: "important";
    }
  | { kind: "unsupported"; element: HTMLElement; reason: string };

export interface ClassifiedOccurrence {
  occurrence: TextOccurrence;
  hidden: boolean;
  reasons: HiddenReason[];
  revealPlan: RevealTarget[];
  anchor: HTMLElement | null;
  label: string | null;
}

export interface SearchMatch extends ClassifiedOccurrence {
  id: string;
}

export interface SerializableMatchSummary {
  id: string;
  context: string;
  label: string | null;
  reasons: HiddenReason[];
}

export interface HiddenFindState {
  query: string;
  totalCount: number;
  hiddenCount: number;
  visibleCount: number;
  truncated: boolean;
  truncationReason: TruncationReason;
  currentHiddenIndex: number | null;
  current: SerializableMatchSummary | null;
  pageModified: boolean;
}

export type HiddenFindErrorCode =
  | "EMPTY_QUERY"
  | "UNSUPPORTED_PAGE"
  | "INJECTION_FAILED"
  | "NO_ACTIVE_TAB"
  | "NO_SESSION"
  | "STALE_SESSION"
  | "REVEAL_FAILED"
  | "UNKNOWN";

export interface HiddenFindError {
  code: HiddenFindErrorCode;
  message: string;
}
