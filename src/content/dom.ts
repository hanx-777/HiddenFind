const EXCLUDED_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "TEXTAREA"]);

export function isExcludedElement(element: Element): boolean {
  return EXCLUDED_TAGS.has(element.tagName);
}

export function getComposedParentElement(node: Node): Element | null {
  if (node.parentElement) {
    return node.parentElement;
  }

  const root = node.getRootNode();
  return root instanceof ShadowRoot ? root.host : null;
}

export function getComposedAncestorElements(node: Node): HTMLElement[] {
  const ancestors: HTMLElement[] = [];
  let current: Node | null = node;

  while (current) {
    const parent = getComposedParentElement(current);
    if (!parent) {
      break;
    }
    if (parent instanceof HTMLElement) {
      ancestors.push(parent);
    }
    current = parent;
  }

  return ancestors;
}

export function getDirectDetailsSummary(details: HTMLDetailsElement): HTMLElement | null {
  for (const child of details.children) {
    if (child instanceof HTMLElement && child.tagName === "SUMMARY") {
      return child;
    }
  }
  return null;
}

export function isInsideDetailsSummary(node: Node, details: HTMLDetailsElement): boolean {
  const summary = getDirectDetailsSummary(details);
  let current: Node | null = node;

  while (current && current !== details) {
    if (current === summary) {
      return summary !== null;
    }
    current = getComposedParentElement(current);
  }
  return false;
}

export interface AriaControllerFinder {
  find(region: HTMLElement): HTMLElement | null;
}

export class AriaControllerIndex implements AriaControllerFinder {
  readonly #roots = new WeakMap<Document | ShadowRoot, Map<string, HTMLElement>>();

  find(region: HTMLElement): HTMLElement | null {
    if (!region.id) {
      return null;
    }

    const root = region.getRootNode();
    if (!(root instanceof Document || root instanceof ShadowRoot)) {
      return null;
    }

    return this.#indexFor(root).get(region.id) ?? null;
  }

  #indexFor(root: Document | ShadowRoot): Map<string, HTMLElement> {
    const existing = this.#roots.get(root);
    if (existing) {
      return existing;
    }

    const index = new Map<string, HTMLElement>();
    for (const candidate of root.querySelectorAll<HTMLElement>("[aria-controls]")) {
      const tokens = (candidate.getAttribute("aria-controls") ?? "")
        .split(/\s+/u)
        .filter(Boolean);
      for (const token of tokens) {
        if (!index.has(token)) {
          index.set(token, candidate);
        }
      }
    }
    this.#roots.set(root, index);
    return index;
  }
}

export function findAriaController(
  region: HTMLElement,
  controllerIndex: AriaControllerFinder = new AriaControllerIndex(),
): HTMLElement | null {
  return controllerIndex.find(region);
}

export function isClosedPopover(element: HTMLElement): boolean {
  if (!element.hasAttribute("popover")) {
    return false;
  }

  try {
    return !element.matches(":popover-open");
  } catch {
    return true;
  }
}
