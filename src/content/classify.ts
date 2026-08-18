import type {
  ClassifiedOccurrence,
  HiddenReason,
  RevealTarget,
  TextOccurrence,
} from "../shared/types";
import {
  type AriaControllerFinder,
  findAriaController,
  getComposedAncestorElements,
  isClosedPopover,
  isInsideDetailsSummary,
} from "./dom";
import { buildResultLabel } from "./labels";

export interface ClassifyOptions {
  controllerIndex?: AriaControllerFinder;
}

interface AncestorState {
  element: HTMLElement;
  controller: HTMLElement | null;
  style: CSSStyleDeclaration;
  closedDetails: boolean;
  hiddenAttribute: boolean;
  ariaHidden: boolean;
  selfAriaExpandedFalse: boolean;
  controllerAriaExpandedFalse: boolean;
  displayNone: boolean;
  visibilityHidden: boolean;
  contentVisibilityHidden: boolean;
}

function addReason(reasons: HiddenReason[], reason: HiddenReason): void {
  if (!reasons.includes(reason)) {
    reasons.push(reason);
  }
}

function sameTarget(left: RevealTarget, right: RevealTarget): boolean {
  if (left.kind !== right.kind || left.element !== right.element) {
    return false;
  }
  if (left.kind === "attribute" && right.kind === "attribute") {
    return left.name === right.name;
  }
  if (left.kind === "style" && right.kind === "style") {
    return left.property === right.property;
  }
  return true;
}

function addTarget(targets: RevealTarget[], target: RevealTarget): void {
  if (!targets.some((existing) => sameTarget(existing, target))) {
    targets.push(target);
  }
}

function hiddenBySupportedState(state: AncestorState): boolean {
  return (
    state.closedDetails ||
    state.hiddenAttribute ||
    state.ariaHidden ||
    state.selfAriaExpandedFalse ||
    state.controllerAriaExpandedFalse ||
    state.displayNone ||
    state.visibilityHidden ||
    state.contentVisibilityHidden
  );
}

function hasRoleToken(element: HTMLElement, role: string): boolean {
  return (element.getAttribute("role") ?? "")
    .split(/\s+/u)
    .some((token) => token.toLowerCase() === role);
}

function snapshotAncestorStates(
  occurrence: TextOccurrence,
  ancestors: HTMLElement[],
  controllerIndex?: AriaControllerFinder,
): AncestorState[] {
  return ancestors.map((element) => {
    const style = getComputedStyle(element);
    const controller = findAriaController(element, controllerIndex);
    const closedDetails =
      element instanceof HTMLDetailsElement &&
      !element.open &&
      !isInsideDetailsSummary(occurrence.node, element);
    const visibility = style.visibility;
    return {
      element,
      controller,
      style,
      closedDetails,
      hiddenAttribute: element.hasAttribute("hidden"),
      ariaHidden: element.getAttribute("aria-hidden")?.toLowerCase() === "true",
      selfAriaExpandedFalse: element.getAttribute("aria-expanded")?.toLowerCase() === "false",
      controllerAriaExpandedFalse:
        controller?.getAttribute("aria-expanded")?.toLowerCase() === "false",
      displayNone: style.display === "none",
      visibilityHidden: visibility === "hidden" || visibility === "collapse",
      contentVisibilityHidden: style.getPropertyValue("content-visibility") === "hidden",
    };
  });
}

function unsupportedTarget(states: AncestorState[]): RevealTarget | null {
  for (const { element } of states) {
    if (element instanceof HTMLDialogElement && !element.open) {
      return { kind: "unsupported", element, reason: "closed-dialog" };
    }
    if (isClosedPopover(element)) {
      return { kind: "unsupported", element, reason: "closed-popover" };
    }
    if (element instanceof HTMLMediaElement) {
      return { kind: "unsupported", element, reason: "media-control" };
    }
  }

  const menu = states.find(({ element }) => hasRoleToken(element, "menu"));
  if (menu && states.some(hiddenBySupportedState)) {
    return { kind: "unsupported", element: menu.element, reason: "application-menu" };
  }

  return null;
}

export function classifyOccurrence(
  occurrence: TextOccurrence,
  options: ClassifyOptions = {},
): ClassifiedOccurrence {
  const ancestors = getComposedAncestorElements(occurrence.node);
  const states = snapshotAncestorStates(occurrence, ancestors, options.controllerIndex);
  const reasons: HiddenReason[] = [];
  const revealPlan: RevealTarget[] = [];
  const unsupported = unsupportedTarget(states);

  if (unsupported) {
    return {
      occurrence,
      hidden: true,
      reasons: ["unsupported-container"],
      revealPlan: [unsupported],
      anchor: occurrence.node.parentElement,
      label: buildResultLabel(occurrence.node, ancestors, options.controllerIndex),
    };
  }

  for (const state of states) {
    const { element } = state;
    if (state.closedDetails) {
      addReason(reasons, "closed-details");
      addTarget(revealPlan, { kind: "details", element: element as HTMLDetailsElement });
    }
    if (state.hiddenAttribute) {
      addReason(reasons, "hidden-attribute");
      addTarget(revealPlan, { kind: "attribute", element, name: "hidden" });
    }
    if (state.ariaHidden) {
      addReason(reasons, "aria-hidden");
      addTarget(revealPlan, {
        kind: "attribute",
        element,
        name: "aria-hidden",
        value: "false",
      });
    }
    if (state.selfAriaExpandedFalse) {
      addReason(reasons, "aria-expanded");
      addTarget(revealPlan, {
        kind: "attribute",
        element,
        name: "aria-expanded",
        value: "true",
      });
    }
    if (state.controller && state.controllerAriaExpandedFalse) {
      addReason(reasons, "aria-expanded");
      addTarget(revealPlan, {
        kind: "attribute",
        element: state.controller,
        name: "aria-expanded",
        value: "true",
      });
    }
  }

  for (const state of states) {
    const { element } = state;
    if (state.displayNone) {
      addReason(reasons, "display-none");
      addTarget(revealPlan, {
        kind: "style",
        element,
        property: "display",
        value: "revert",
        priority: "important",
      });
    }
    if (state.visibilityHidden) {
      addReason(reasons, "visibility-hidden");
      addTarget(revealPlan, {
        kind: "style",
        element,
        property: "visibility",
        value: "visible",
        priority: "important",
      });
    }
    if (state.contentVisibilityHidden) {
      addReason(reasons, "content-visibility-hidden");
      addTarget(revealPlan, {
        kind: "style",
        element,
        property: "content-visibility",
        value: "visible",
        priority: "important",
      });
    }
  }

  return {
    occurrence,
    hidden: reasons.length > 0,
    reasons,
    revealPlan,
    anchor: occurrence.node.parentElement,
    label: buildResultLabel(occurrence.node, ancestors, options.controllerIndex),
  };
}
