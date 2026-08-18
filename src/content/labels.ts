import { MAX_LABEL_LENGTH } from "../shared/constants";
import {
  findAriaController,
  getDirectDetailsSummary,
  type AriaControllerFinder,
} from "./dom";

function normalizeLabel(value: string | null): string | null {
  const normalized = value?.replace(/\s+/gu, " ").trim() ?? "";
  if (!normalized) {
    return null;
  }
  if (normalized.length <= MAX_LABEL_LENGTH) {
    return normalized;
  }
  return `${normalized.slice(0, MAX_LABEL_LENGTH - 1)}…`;
}

function headingLabel(ancestors: HTMLElement[]): string | null {
  for (const ancestor of ancestors) {
    if (ancestor.tagName === "BODY" || ancestor.tagName === "HTML") {
      break;
    }
    const heading = ancestor.querySelector<HTMLElement>("h1, h2, h3, h4, h5, h6");
    const label = normalizeLabel(heading?.textContent ?? null);
    if (label) {
      return label;
    }
  }

  for (const ancestor of ancestors) {
    if (ancestor.tagName === "BODY" || ancestor.tagName === "HTML") {
      break;
    }
    let sibling = ancestor.previousElementSibling;
    for (let checked = 0; sibling && checked < 3; checked += 1) {
      const heading = sibling.matches("h1, h2, h3, h4, h5, h6")
        ? sibling
        : sibling.querySelector<HTMLElement>("h1, h2, h3, h4, h5, h6:last-of-type");
      const label = normalizeLabel(heading?.textContent ?? null);
      if (label) {
        return label;
      }
      sibling = sibling.previousElementSibling;
    }
  }

  return null;
}

export function buildResultLabel(
  textNode: Text,
  ancestors: HTMLElement[],
  controllerIndex?: AriaControllerFinder,
): string | null {
  for (const ancestor of ancestors) {
    if (ancestor instanceof HTMLDetailsElement) {
      const summary = getDirectDetailsSummary(ancestor);
      const label = normalizeLabel(summary?.textContent ?? null);
      if (label) {
        return label;
      }
    }
  }

  for (const ancestor of ancestors) {
    const controller = findAriaController(ancestor, controllerIndex);
    const label = normalizeLabel(controller?.textContent ?? null);
    if (label) {
      return label;
    }
  }

  for (const ancestor of ancestors) {
    const label = normalizeLabel(ancestor.getAttribute("aria-label"));
    if (label) {
      return label;
    }
  }

  const nearbyHeading = headingLabel(ancestors);
  if (nearbyHeading) {
    return nearbyHeading;
  }

  for (const ancestor of ancestors) {
    if (ancestor.id) {
      return normalizeLabel(`#${ancestor.id}`);
    }
  }

  const parent = textNode.parentElement;
  return parent ? `<${parent.tagName.toLowerCase()}>` : null;
}
