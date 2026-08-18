import type { HiddenFindState } from "../shared/types";

function requireElement<T extends Element>(document: Document, selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Missing popup element: ${selector}`);
  }
  return element;
}

function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

export class PopupView {
  readonly #query: HTMLInputElement;
  readonly #form: HTMLFormElement;
  readonly #findButton: HTMLButtonElement;
  readonly #status: HTMLElement;
  readonly #hiddenCount: HTMLElement;
  readonly #visibleCount: HTMLElement;
  readonly #limitNote: HTMLElement;
  readonly #capabilityNote: HTMLElement;
  readonly #result: HTMLElement;
  readonly #position: HTMLElement;
  readonly #resultLabel: HTMLElement;
  readonly #resultContext: HTMLElement;
  readonly #navigation: HTMLElement;
  readonly #previousButton: HTMLButtonElement;
  readonly #nextButton: HTMLButtonElement;
  readonly #restoreButton: HTMLButtonElement;
  #busy = false;
  #lastState: HiddenFindState | null = null;

  constructor(document: Document) {
    this.#query = requireElement(document, "#query");
    this.#form = requireElement(document, "#search-form");
    this.#findButton = requireElement(document, "#find-button");
    this.#status = requireElement(document, "#status");
    this.#hiddenCount = requireElement(document, "#hidden-count");
    this.#visibleCount = requireElement(document, "#visible-count");
    this.#limitNote = requireElement(document, "#limit-note");
    this.#capabilityNote = requireElement(document, "#capability-note");
    this.#result = requireElement(document, "#current-result");
    this.#position = requireElement(document, "#position");
    this.#resultLabel = requireElement(document, "#result-label");
    this.#resultContext = requireElement(document, "#result-context");
    this.#navigation = requireElement(document, "#navigation");
    this.#previousButton = requireElement(document, "#previous-button");
    this.#nextButton = requireElement(document, "#next-button");
    this.#restoreButton = requireElement(document, "#restore-button");
  }

  get query(): string {
    return this.#query.value;
  }

  focusQuery(): void {
    this.#query.focus();
  }

  onSearch(handler: () => void): void {
    this.#form.addEventListener("submit", (event) => {
      event.preventDefault();
      handler();
    });
  }

  onPrevious(handler: () => void): void {
    this.#previousButton.addEventListener("click", handler);
  }

  onNext(handler: () => void): void {
    this.#nextButton.addEventListener("click", handler);
  }

  onRestore(handler: () => void): void {
    this.#restoreButton.addEventListener("click", handler);
  }

  setBusy(busy: boolean, message = "Searching current page…"): void {
    this.#busy = busy;
    this.#query.disabled = busy;
    this.#findButton.disabled = busy;
    this.#previousButton.disabled = busy || !this.#lastState?.hiddenCount;
    this.#nextButton.disabled = busy || !this.#lastState?.hiddenCount;
    this.#restoreButton.disabled = busy || !this.#lastState?.pageModified;
    if (busy) {
      this.#status.textContent = message;
    }
  }

  showValidation(): void {
    this.setBusy(false);
    this.#status.textContent = "Enter text to search for.";
    this.focusQuery();
  }

  #truncationMessage(state: HiddenFindState): string {
    if (!state.truncated) {
      return "";
    }
    if (state.truncationReason === "match-limit") {
      return "200+ matches found. Results were limited for performance.";
    }
    return "Search stopped early because this page is large. Results may be incomplete.";
  }

  renderState(state: HiddenFindState, announcement?: string): void {
    this.#lastState = state;
    this.setBusy(false);
    if (state.query) {
      this.#query.value = state.query;
    }

    const unsupported = state.current?.reasons.includes("unsupported-container") ?? false;
    if (announcement) {
      this.#status.textContent = announcement;
    } else if (!state.query) {
      this.#status.textContent = "";
    } else if (unsupported) {
      this.#status.textContent = "Match found, but HiddenFind couldn't safely reveal this container.";
    } else if (state.hiddenCount > 0) {
      this.#status.textContent = "Hidden content found.";
    } else if (state.visibleCount > 0) {
      this.#status.textContent = "No hidden matches found. Chrome Ctrl+F should already be able to find these.";
    } else if (state.truncated) {
      this.#status.textContent = "No matches found before the search limit was reached.";
    } else {
      this.#status.textContent = "No matches found in the current page DOM.";
    }

    this.#hiddenCount.textContent =
      state.hiddenCount > 0 ? `✓ ${plural(state.hiddenCount, "hidden match", "hidden matches")}` : "";
    this.#visibleCount.textContent =
      state.visibleCount > 0 ? plural(state.visibleCount, "visible match", "visible matches") : "";
    this.#limitNote.textContent = this.#truncationMessage(state);
    this.#capabilityNote.textContent =
      state.query && state.totalCount === 0 && !state.truncated
        ? "HiddenFind can only search content that is already loaded on this page."
        : "";

    this.#result.hidden = !state.current;
    this.#position.textContent =
      state.currentHiddenIndex === null ? "" : `${state.currentHiddenIndex + 1} of ${state.hiddenCount}`;
    this.#resultLabel.textContent = state.current
      ? `Inside: ${state.current.label ?? "Hidden section"}`
      : "";
    this.#resultContext.textContent = state.current ? `“${state.current.context}”` : "";

    this.#navigation.hidden = state.hiddenCount === 0;
    this.#restoreButton.hidden = !state.pageModified;
    this.#previousButton.disabled = this.#busy || state.hiddenCount === 0;
    this.#nextButton.disabled = this.#busy || state.hiddenCount === 0;
    this.#restoreButton.disabled = this.#busy || !state.pageModified;
  }

  renderError(message: string): void {
    this.#lastState = null;
    this.setBusy(false);
    this.#status.textContent = message;
    this.#hiddenCount.textContent = "";
    this.#visibleCount.textContent = "";
    this.#limitNote.textContent = "";
    this.#capabilityNote.textContent = "";
    this.#result.hidden = true;
    this.#navigation.hidden = true;
    this.#restoreButton.hidden = true;
  }
}
