export interface ReversibleMutation {
  key: string;
  restore(): void;
}

interface JournalEntry extends ReversibleMutation {
  untrack(): void;
}

export function restoreMutations(entries: readonly ReversibleMutation[]): void {
  for (let index = entries.length - 1; index >= 0; index -= 1) {
    try {
      entries[index]?.restore();
    } catch {
      // A stale page node must not prevent other entries from restoring.
    }
  }
}

export class MutationJournal {
  readonly #entries: JournalEntry[] = [];
  readonly #tracked = new WeakMap<HTMLElement, Set<string>>();

  get size(): number {
    return this.#entries.length;
  }

  checkpoint(): number {
    return this.#entries.length;
  }

  #track(element: HTMLElement, key: string, restore: () => void): boolean {
    const keys = this.#tracked.get(element) ?? new Set<string>();
    if (keys.has(key)) {
      return false;
    }
    keys.add(key);
    this.#tracked.set(element, keys);
    this.#entries.push({
      key,
      restore,
      untrack: () => {
        keys.delete(key);
        if (keys.size === 0) {
          this.#tracked.delete(element);
        }
      },
    });
    return true;
  }

  openDetails(element: HTMLDetailsElement): boolean {
    if (element.open) {
      return false;
    }
    const oldOpen = element.open;
    const appliedOpen = true;
    if (
      !this.#track(element, "details:open", () => {
        if (element.isConnected && element.open === appliedOpen) {
          element.open = oldOpen;
        }
      })
    ) {
      return false;
    }
    element.open = appliedOpen;
    return true;
  }

  removeAttribute(element: HTMLElement, name: "hidden" | "aria-hidden" | "aria-expanded"): boolean {
    if (!element.hasAttribute(name)) {
      return false;
    }
    const oldValue = element.getAttribute(name);
    const key = `attribute:${name}`;
    if (
      !this.#track(element, key, () => {
        if (!element.isConnected || element.hasAttribute(name)) {
          return;
        }
        element.setAttribute(name, oldValue ?? "");
      })
    ) {
      return false;
    }
    element.removeAttribute(name);
    return true;
  }

  setAttribute(
    element: HTMLElement,
    name: "hidden" | "aria-hidden" | "aria-expanded",
    value: string,
  ): boolean {
    const hadAttribute = element.hasAttribute(name);
    const oldValue = element.getAttribute(name);
    if (hadAttribute && oldValue === value) {
      return false;
    }
    const key = `attribute:${name}`;
    if (
      !this.#track(element, key, () => {
        if (!element.isConnected || element.getAttribute(name) !== value) {
          return;
        }
        if (hadAttribute) {
          element.setAttribute(name, oldValue ?? "");
        } else {
          element.removeAttribute(name);
        }
      })
    ) {
      return false;
    }
    element.setAttribute(name, value);
    return true;
  }

  setStyle(
    element: HTMLElement,
    property: "display" | "visibility" | "content-visibility",
    value: string,
    priority: "important",
  ): boolean {
    const oldValue = element.style.getPropertyValue(property);
    const oldPriority = element.style.getPropertyPriority(property);
    const hadStyleAttribute = element.hasAttribute("style");
    if (oldValue === value && oldPriority === priority) {
      return false;
    }
    const key = `style:${property}`;
    if (
      !this.#track(element, key, () => {
        if (!element.isConnected) {
          return;
        }
        const currentValue = element.style.getPropertyValue(property);
        const currentPriority = element.style.getPropertyPriority(property);
        if (currentValue !== value || currentPriority !== priority) {
          return;
        }
        if (oldValue) {
          element.style.setProperty(property, oldValue, oldPriority);
        } else {
          element.style.removeProperty(property);
        }
        if (!hadStyleAttribute && (element.getAttribute("style") ?? "").trim() === "") {
          element.removeAttribute("style");
        }
      })
    ) {
      return false;
    }
    element.style.setProperty(property, value, priority);
    return true;
  }

  rollbackTo(checkpoint: number): void {
    const safeCheckpoint = Math.max(0, Math.min(checkpoint, this.#entries.length));
    const entries = this.#entries.splice(safeCheckpoint);
    restoreMutations(entries);
    for (const entry of entries) {
      entry.untrack();
    }
  }

  restoreAll(): void {
    this.rollbackTo(0);
  }
}
