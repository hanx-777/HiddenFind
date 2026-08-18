import type { RevealTarget, SearchMatch, TextOccurrence } from "../shared/types";
import type { HighlightControllerLike } from "./highlight";
import { occurrenceToRange } from "./highlight";
import {
  getComposedAncestorElements,
  getComposedParentElement,
  isClosedPopover,
  isInsideDetailsSummary,
} from "./dom";
import { MutationJournal } from "./mutations";

export interface RevealServices {
  highlighter: HighlightControllerLike;
  waitForRender?: () => Promise<void>;
  verifyRendered?: (match: SearchMatch) => void;
  scroll?: (occurrence: TextOccurrence, anchor: HTMLElement | null) => void;
}

export type RevealResult =
  | { status: "revealed"; highlighted: boolean }
  | { status: "unsupported"; highlighted: false };

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => resolve());
  });
}

function findScrollableAnchor(occurrence: TextOccurrence, preferred: HTMLElement | null): HTMLElement | null {
  let current: Element | null = preferred ?? getComposedParentElement(occurrence.node);
  while (current instanceof HTMLElement) {
    try {
      if (current.getClientRects().length > 0) {
        return current;
      }
    } catch {
      // Continue to a composed ancestor when a dynamic element rejects layout access.
    }
    current = getComposedParentElement(current);
  }
  return preferred;
}

function defaultScroll(occurrence: TextOccurrence, anchor: HTMLElement | null): void {
  const target = findScrollableAnchor(occurrence, anchor);
  if (!target || typeof target.scrollIntoView !== "function") {
    return;
  }
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({
    block: "center",
    inline: "nearest",
    behavior: reduceMotion ? "auto" : "smooth",
  });
}

function reversedTargets(
  targets: RevealTarget[],
  predicate: (target: RevealTarget) => boolean,
): RevealTarget[] {
  return targets.filter(predicate).reverse();
}

function applySemanticTargets(targets: RevealTarget[], journal: MutationJournal): void {
  for (const target of reversedTargets(targets, (item) => item.kind === "details")) {
    if (target.kind === "details") {
      journal.openDetails(target.element);
    }
  }
  for (const target of reversedTargets(
    targets,
    (item) => item.kind === "attribute" && item.name === "aria-expanded",
  )) {
    if (target.kind === "attribute") {
      journal.setAttribute(target.element, target.name, target.value ?? "true");
    }
  }
  for (const target of reversedTargets(
    targets,
    (item) => item.kind === "attribute" && item.name === "hidden",
  )) {
    if (target.kind === "attribute") {
      journal.removeAttribute(target.element, target.name);
    }
  }
  for (const target of reversedTargets(
    targets,
    (item) => item.kind === "attribute" && item.name === "aria-hidden",
  )) {
    if (target.kind === "attribute") {
      journal.setAttribute(target.element, target.name, target.value ?? "false");
    }
  }
}

function styleStillHides(target: Extract<RevealTarget, { kind: "style" }>): boolean {
  const style = getComputedStyle(target.element);
  if (target.property === "display") {
    return style.display === "none";
  }
  if (target.property === "visibility") {
    return style.visibility === "hidden" || style.visibility === "collapse";
  }
  return style.getPropertyValue("content-visibility") === "hidden";
}

function targetReached(target: RevealTarget): boolean {
  if (target.kind === "details") {
    return target.element.open;
  }
  if (target.kind === "attribute") {
    if (target.name === "hidden") {
      return !target.element.hasAttribute("hidden");
    }
    return target.element.getAttribute(target.name) === target.value;
  }
  if (target.kind === "style") {
    return !styleStillHides(target);
  }
  return true;
}

function verifyRevealTargets(targets: RevealTarget[]): void {
  for (const target of targets) {
    if (!targetReached(target)) {
      throw new Error("HiddenFind result did not remain revealed.");
    }
  }
}

function ancestorStillHidden(occurrence: TextOccurrence, element: HTMLElement): boolean {
  if (
    element instanceof HTMLDetailsElement &&
    !element.open &&
    !isInsideDetailsSummary(occurrence.node, element)
  ) {
    return true;
  }
  if (element instanceof HTMLDialogElement && !element.open) {
    return true;
  }
  if (isClosedPopover(element)) {
    return true;
  }
  if (element.hasAttribute("hidden")) {
    return true;
  }
  if (element.getAttribute("aria-hidden")?.toLowerCase() === "true") {
    return true;
  }
  if (element.getAttribute("aria-expanded")?.toLowerCase() === "false") {
    return true;
  }
  const style = getComputedStyle(element);
  return (
    style.display === "none" ||
    style.visibility === "hidden" ||
    style.visibility === "collapse" ||
    style.getPropertyValue("content-visibility") === "hidden"
  );
}

function verifyAncestorVisibility(match: SearchMatch): void {
  for (const ancestor of getComposedAncestorElements(match.occurrence.node)) {
    if (ancestorStillHidden(match.occurrence, ancestor)) {
      throw new Error("HiddenFind result did not become visible.");
    }
  }
}

function verifyRangeHasRect(range: Range): void {
  if (typeof range.getClientRects !== "function" || range.getClientRects().length === 0) {
    throw new Error("HiddenFind result did not render a visible text range.");
  }
}

function defaultVerifyRendered(match: SearchMatch): void {
  const range = occurrenceToRange(match.occurrence);
  verifyRevealTargets(match.revealPlan);
  verifyAncestorVisibility(match);
  verifyRangeHasRect(range);
}

function applyStyleTargets(targets: RevealTarget[], journal: MutationJournal): void {
  for (const property of ["display", "visibility", "content-visibility"] as const) {
    for (const target of reversedTargets(
      targets,
      (item) => item.kind === "style" && item.property === property,
    )) {
      if (target.kind === "style" && styleStillHides(target)) {
        journal.setStyle(target.element, target.property, target.value, target.priority);
      }
    }
  }
}

export async function revealMatch(
  match: SearchMatch,
  journal: MutationJournal,
  services: RevealServices,
): Promise<RevealResult> {
  if (match.revealPlan.some((target) => target.kind === "unsupported")) {
    services.highlighter.clear();
    return { status: "unsupported", highlighted: false };
  }

  const checkpoint = journal.checkpoint();
  try {
    applySemanticTargets(match.revealPlan, journal);
    applyStyleTargets(match.revealPlan, journal);
    await (services.waitForRender ?? nextFrame)();
    occurrenceToRange(match.occurrence);
    (services.verifyRendered ?? defaultVerifyRendered)(match);
    let highlighted = false;
    try {
      highlighted = services.highlighter.showCurrent(match.occurrence);
    } catch {
      highlighted = false;
    }
    try {
      (services.scroll ?? defaultScroll)(match.occurrence, match.anchor);
    } catch {
      // Scrolling is non-destructive and best effort.
    }
    return { status: "revealed", highlighted };
  } catch (error) {
    journal.rollbackTo(checkpoint);
    services.highlighter.clear();
    throw error;
  }
}
