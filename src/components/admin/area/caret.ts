/**
 * Text and caret of an editable region, the same in every browser. A region holds plain text; the browser may keep a
 * line break as "\n" or as <br>, and puts a last <br> where a line would otherwise have no height.
 */

const isBreak = (node: Node) => node.nodeName === "BR";
const isBlock = (node: Node) => node.nodeName === "DIV" || node.nodeName === "P";

/** Every piece of text with the place it begins at. */
function pieces(root: Node) {
  const list: { node: Node; text: string; start: number }[] = [];
  let length = 0;
  const add = (node: Node, text: string) => {
    list.push({ node, text, start: length });
    length += text.length;
  };
  const visit = (parent: Node) => {
    for (const node of parent.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) add(node, (node as Text).data.replace(/\r\n?/g, "\n"));
      else if (isBreak(node)) add(node, "\n");
      else {
        if (isBlock(node) && length && !list.at(-1)?.text.endsWith("\n")) add(node, "\n");
        visit(node);
      }
    }
  };
  visit(root);
  return { list, length };
}

/** The text as the browser holds it, including the break that only gives the last line its height. */
const rawText = (root: Node) =>
  pieces(root)
    .list.map(piece => piece.text)
    .join("");

/** The text of a region. A single break at the very end belongs to the browser, not to the text. */
export function readText(root: HTMLElement) {
  return rawText(root)
    .replace(/\n$/, "")
    .replace(/\u00a0/g, " ");
}

export function writeText(root: HTMLElement, text: string) {
  root.textContent = text;
  // A text that ends with an empty line needs one more break to show it.
  if (text.endsWith("\n")) root.append(document.createElement("br"));
}

function offsetOf(root: HTMLElement, container: Node, offset: number) {
  const range = document.createRange();
  range.selectNodeContents(root);
  try {
    range.setEnd(container, offset);
  } catch {
    return 0;
  }
  return Math.min(rawText(range.cloneContents()).length, readText(root).length);
}

export interface TextSelection {
  start: number;
  end: number;
}
/** The selection inside a region, counted in characters; null while it is somewhere else. */
export function selectionIn(root: HTMLElement | null): TextSelection | null {
  const selection = window.getSelection();
  if (!root || !selection?.rangeCount) return null;
  const range = selection.getRangeAt(0);
  if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return null;
  return {
    start: offsetOf(root, range.startContainer, range.startOffset),
    end: offsetOf(root, range.endContainer, range.endOffset),
  };
}

function pointAt(root: HTMLElement, offset: number): { node: Node; offset: number } {
  const { list } = pieces(root);
  for (const piece of list) {
    if (offset > piece.start + piece.text.length) continue;
    if (piece.node.nodeType === Node.TEXT_NODE) return { node: piece.node, offset: offset - piece.start };
    // Before or behind a <br>, counted in its parent.
    const parent = piece.node.parentNode!;
    const index = [...parent.childNodes].indexOf(piece.node as ChildNode);
    if (offset === piece.start) return { node: parent, offset: index };
  }
  return { node: root, offset: root.childNodes.length };
}

function rangeIn(root: HTMLElement, start: number, end = start) {
  const range = document.createRange();
  const from = pointAt(root, start),
    to = end === start ? from : pointAt(root, end);
  range.setStart(from.node, from.offset);
  range.setEnd(to.node, to.offset);
  return range;
}

/** Puts the caret (or a selection) into the region and the region into the focus. */
export function selectIn(root: HTMLElement, start: number, end = start) {
  if (document.activeElement !== root) root.focus({ preventScroll: true });
  const selection = window.getSelection();
  if (!selection) return;
  selection.removeAllRanges();
  selection.addRange(rangeIn(root, start, end));
}

/** Where a place in the text stands on the screen. */
export function boxAt(root: HTMLElement, start: number, end = start): DOMRect {
  const boxOf = (from: number, to: number) => {
    const range = rangeIn(root, from, to);
    return [...range.getClientRects()].find(rect => rect.height) ?? range.getBoundingClientRect();
  };
  if (end > start) return boxOf(start, end);
  const text = readText(root);
  const opensLine = start === 0 || text[start - 1] === "\n";
  if (!opensLine) return boxOf(start, start);
  if (start < text.length && text[start] !== "\n") {
    const first = boxOf(start, start + 1);
    return new DOMRect(first.left, first.top, 0, first.height);
  }
  // An empty line has no box of its own; the words before it say where it is.
  const area = root.getBoundingClientRect();
  const style = getComputedStyle(root);
  const line = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.5;
  const words = text.slice(0, start).trimEnd().length;
  const breaks = text.slice(words, start).split("\n").length - 1;
  const last = words ? boxOf(words - 1, words) : undefined;
  const top = last
    ? last.top + (last.height - line) / 2 + breaks * line
    : area.top + parseFloat(style.paddingTop) + breaks * line;
  return new DOMRect(area.left + parseFloat(style.paddingLeft), top, 0, line);
}
