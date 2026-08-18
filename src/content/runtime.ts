import { failure, isPopupToContentMessage, success, type ContentResponse } from "../shared/messages";
import type { HiddenFindState, SearchMatch, TruncationReason } from "../shared/types";
import { classifyOccurrence } from "./classify";
import { AriaControllerIndex } from "./dom";
import {
  HighlightController,
  isOccurrenceCurrent,
  type HighlightControllerLike,
} from "./highlight";
import { MutationJournal } from "./mutations";
import { revealMatch, type RevealServices } from "./reveal";
import { findTextOccurrences } from "./search";

interface SearchSession {
  query: string;
  matches: SearchMatch[];
  hiddenMatches: SearchMatch[];
  visibleMatches: SearchMatch[];
  currentHiddenIndex: number | null;
  journal: MutationJournal;
  truncated: boolean;
  truncationReason: TruncationReason;
}

export interface HiddenFindRuntime {
  handleMessage(message: unknown): Promise<ContentResponse>;
}

type RuntimeDependencies = Omit<RevealServices, "highlighter"> & {
  highlighter?: HighlightControllerLike;
};

const IDLE_STATE: HiddenFindState = {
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

function stateFor(session: SearchSession | null): HiddenFindState {
  if (!session) {
    return { ...IDLE_STATE };
  }
  const current =
    session.currentHiddenIndex === null
      ? null
      : (session.hiddenMatches[session.currentHiddenIndex] ?? null);
  return {
    query: session.query,
    totalCount: session.matches.length,
    hiddenCount: session.hiddenMatches.length,
    visibleCount: session.visibleMatches.length,
    truncated: session.truncated,
    truncationReason: session.truncationReason,
    currentHiddenIndex: session.currentHiddenIndex,
    current: current
      ? {
          id: current.id,
          context: current.occurrence.context,
          label: current.label,
          reasons: [...current.reasons],
        }
      : null,
    pageModified: session.journal.size > 0,
  };
}

export function createRuntime(
  targetDocument: Document,
  dependencies: RuntimeDependencies = {},
): HiddenFindRuntime {
  const highlighter = dependencies.highlighter ?? new HighlightController();
  const revealServices: RevealServices = {
    highlighter,
    waitForRender: dependencies.waitForRender,
    verifyRendered: dependencies.verifyRendered,
    scroll: dependencies.scroll,
  };
  let session: SearchSession | null = null;
  let queue: Promise<void> = Promise.resolve();

  const noSession = (): ContentResponse =>
    failure({ code: "NO_SESSION", message: "Run a search first." });

  const selectIndex = async (
    index: number,
    activeSession: SearchSession | null = session,
  ): Promise<ContentResponse> => {
    if (!activeSession || activeSession.hiddenMatches.length === 0) {
      return noSession();
    }
    if (session !== activeSession) {
      return failure({ code: "STALE_SESSION", message: "The page changed after this search." });
    }
    const match = activeSession.hiddenMatches[index];
    if (!match || !isOccurrenceCurrent(match.occurrence)) {
      return failure({ code: "STALE_SESSION", message: "The page changed after this search." });
    }
    try {
      await revealMatch(match, activeSession.journal, revealServices);
      if (session !== activeSession) {
        return failure({ code: "STALE_SESSION", message: "The page changed after this search." });
      }
      activeSession.currentHiddenIndex = index;
      return success(stateFor(activeSession));
    } catch (error) {
      if (!isOccurrenceCurrent(match.occurrence)) {
        return failure({ code: "STALE_SESSION", message: "The page changed after this search." });
      }
      return failure({
        code: "REVEAL_FAILED",
        message: error instanceof Error ? error.message : "The match could not be revealed.",
      });
    }
  };

  const navigate = async (direction: 1 | -1): Promise<ContentResponse> => {
    const activeSession = session;
    if (!activeSession || activeSession.hiddenMatches.length === 0) {
      return noSession();
    }
    const count = activeSession.hiddenMatches.length;
    const current = activeSession.currentHiddenIndex ?? (direction === 1 ? -1 : 0);
    for (let offset = 1; offset <= count; offset += 1) {
      const candidate = (current + direction * offset + count * 2) % count;
      const match = activeSession.hiddenMatches[candidate];
      if (!match || !isOccurrenceCurrent(match.occurrence)) {
        continue;
      }
      return selectIndex(candidate, activeSession);
    }
    return failure({ code: "STALE_SESSION", message: "The page changed after this search." });
  };

  const search = async (query: string): Promise<ContentResponse> => {
    const trimmedQuery = query.trim();
    if (!trimmedQuery) {
      return failure({ code: "EMPTY_QUERY", message: "Enter text to search for." });
    }

    highlighter.clear();
    session?.journal.restoreAll();
    session = null;

    try {
      const result = findTextOccurrences(targetDocument, trimmedQuery);
      const controllerIndex = new AriaControllerIndex();
      const matches = result.occurrences.map<SearchMatch>((occurrence, index) => ({
        id: `match-${index}`,
        ...classifyOccurrence(occurrence, { controllerIndex }),
      }));
      session = {
        query: trimmedQuery,
        matches,
        hiddenMatches: matches.filter((match) => match.hidden),
        visibleMatches: matches.filter((match) => !match.hidden),
        currentHiddenIndex: null,
        journal: new MutationJournal(),
        truncated: result.truncated,
        truncationReason: result.truncationReason,
      };

      if (session.hiddenMatches.length > 0) {
        return selectIndex(0, session);
      }
      return success(stateFor(session));
    } catch (error) {
      session?.journal.restoreAll();
      highlighter.clear();
      return failure({
        code: "UNKNOWN",
        message: error instanceof Error ? error.message : "HiddenFind search failed.",
      });
    }
  };

  const safelyHandleMessage = async (
    operation: () => Promise<ContentResponse> | ContentResponse,
  ): Promise<ContentResponse> => {
    try {
      return await operation();
    } catch (error) {
      return failure({
        code: "UNKNOWN",
        message: error instanceof Error ? error.message : "HiddenFind command failed.",
      });
    }
  };

  const enqueue = (
    operation: () => Promise<ContentResponse> | ContentResponse,
  ): Promise<ContentResponse> => {
    const response = queue.then(
      () => safelyHandleMessage(operation),
      () => safelyHandleMessage(operation),
    );
    queue = response.then(
      () => undefined,
      () => undefined,
    );
    return response;
  };

  return {
    async handleMessage(message: unknown): Promise<ContentResponse> {
      if (!isPopupToContentMessage(message)) {
        return failure({ code: "UNKNOWN", message: "Invalid HiddenFind message." });
      }
      return enqueue(async () => {
        switch (message.type) {
          case "HF_PING":
          case "HF_GET_STATE":
            return success(stateFor(session));
          case "HF_SEARCH":
            return search(message.query);
          case "HF_NEXT":
            return navigate(1);
          case "HF_PREVIOUS":
            return navigate(-1);
          case "HF_RESTORE":
            if (!session) {
              return noSession();
            }
            highlighter.clear();
            session.journal.restoreAll();
            return success(stateFor(session));
          }
      });
    },
  };
}
