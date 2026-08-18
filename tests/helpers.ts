import type { TextOccurrence } from "../src/shared/types";

export function appendElement<K extends keyof HTMLElementTagNameMap>(
  parent: ParentNode,
  tag: K,
  text?: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (text !== undefined) {
    element.textContent = text;
  }
  parent.append(element);
  return element;
}

export function occurrenceFor(node: Text, startOffset = 0, endOffset?: number): TextOccurrence {
  const fullText = node.nodeValue ?? "";
  return {
    node,
    startOffset,
    endOffset: endOffset ?? fullText.length,
    fullText,
    context: fullText,
  };
}
