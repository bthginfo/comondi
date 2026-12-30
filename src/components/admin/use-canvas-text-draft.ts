"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

interface EditingSession {
  field: HTMLElement;
  initialNodes: Node[];
  initialMarkup: string;
}
/** The text Escape goes back to: the one that stood in the field before somebody wrote. */
export const sessionIn = (field: HTMLElement): EditingSession => ({
  field,
  initialNodes: Array.from(field.childNodes, node => node.cloneNode(true)),
  initialMarkup: field.innerHTML,
});

/** The place of the cursor in letters from the start of the field. */
function caretIn(field: HTMLElement) {
  const selection = document.getSelection();
  if (!selection?.focusNode || !field.contains(selection.focusNode)) return undefined;
  const before = document.createRange();
  before.selectNodeContents(field);
  before.setEnd(selection.focusNode, selection.focusOffset);
  return before.toString().length;
}
function placeCaret(field: HTMLElement, letters: number) {
  field.focus({ preventScroll: true });
  const texts = document.createTreeWalker(field, NodeFilter.SHOW_TEXT);
  let rest = letters;
  for (let node = texts.nextNode() as Text | null; node; node = texts.nextNode() as Text | null) {
    if (rest <= node.length) {
      document.getSelection()?.collapse(node, rest);
      return;
    }
    rest -= node.length;
  }
  document.getSelection()?.selectAllChildren(field);
  document.getSelection()?.collapseToEnd();
}

/** Inline fields commit on blur so a typing session becomes one CMS undo step. */
export function useCanvasTextDraft(
  stage: RefObject<HTMLElement | null>,
  enabled: boolean,
  dirty: boolean,
  busy: string | null,
  onSave: () => Promise<void>,
  /** The website as it is: a step back changes the text below the cursor. */
  content?: unknown,
) {
  const session = useRef<EditingSession | null>(null);
  const [pendingText, setPendingText] = useState(false);
  const pending = useRef(false);
  useLayoutEffect(() => {
    pending.current = pendingText;
  });
  // Undo with the cursor in a text puts another one there. Without this, Escape would bring back the one just undone.
  useLayoutEffect(() => {
    const active = session.current;
    if (active && !pending.current && active.field.isConnected) session.current = sessionIn(active.field);
  }, [content]);

  useEffect(() => {
    if (!enabled) return;
    const doc = stage.current?.ownerDocument ?? document;

    function findField(target: EventTarget | null) {
      const field = target instanceof Element ? target.closest<HTMLElement>('[contenteditable="true"]') : null;
      return field && stage.current?.contains(field) ? field : null;
    }

    function begin(event: FocusEvent) {
      const field = findField(event.target);
      if (!field) return;
      session.current = sessionIn(field);
      setPendingText(false);
    }

    function changed() {
      const active = session.current;
      if (active) setPendingText(active.field.innerHTML !== active.initialMarkup);
    }

    function afterPaste() {
      // The existing plain-text paste handler inserts through the DOM Range API.
      queueMicrotask(changed);
    }

    function ended(event: FocusEvent) {
      const field = session.current?.field;
      if (!field || field !== event.target) return;
      // The legacy renderers read innerText on blur. Keep capitalisation from
      // the author rather than copying a heading's visual text-transform.
      if (doc.defaultView?.getComputedStyle(field).textTransform !== "none") {
        const value = field.style.getPropertyValue("text-transform");
        const priority = field.style.getPropertyPriority("text-transform");
        field.style.setProperty("text-transform", "none", "important");
        queueMicrotask(() => {
          if (value) field.style.setProperty("text-transform", value, priority);
          else field.style.removeProperty("text-transform");
        });
      }
      session.current = null;
      // The field hands its text over after this listener. Until then the letters still count: otherwise the buttons
      // that save and publish would be exchanged under the finger that is just pressing them.
      window.setTimeout(() => {
        if (!session.current) setPendingText(false);
      });
    }

    function key(event: KeyboardEvent) {
      const active = session.current;
      if (!active || event.isComposing || event.keyCode === 229 || findField(event.target) !== active.field) return;
      if (event.key === "Escape") {
        // Nothing was written: the key leads from the text to the section around it.
        if (active.field.innerHTML === active.initialMarkup) return;
        event.preventDefault();
        event.stopPropagation();
        active.field.replaceChildren(...active.initialNodes.map(node => node.cloneNode(true)));
        // The other picture of the page and the frame follow.
        active.field.dispatchEvent(new InputEvent("input", { bubbles: true }));
        setPendingText(false);
        const selection = doc.getSelection();
        selection?.selectAllChildren(active.field);
        selection?.collapseToEnd();
      } else if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        event.stopPropagation();
        active.field.blur();
        if (active.field.isConnected) active.field.focus({ preventScroll: true });
      }
    }

    doc.addEventListener("focusin", begin, true);
    doc.addEventListener("focusout", ended, true);
    doc.addEventListener("input", changed, true);
    doc.addEventListener("paste", afterPaste, true);
    doc.addEventListener("keydown", key, true);
    return () => {
      doc.removeEventListener("focusin", begin, true);
      doc.removeEventListener("focusout", ended, true);
      doc.removeEventListener("input", changed, true);
      doc.removeEventListener("paste", afterPaste, true);
      doc.removeEventListener("keydown", key, true);
      session.current = null;
    };
  }, [stage, enabled]);

  useEffect(() => {
    if (!enabled || !pendingText) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [enabled, pendingText]);

  /** `keep`: somebody saves with the keys while writing; the cursor goes back to its letter. */
  const saveDraft = useCallback(
    async (keep = false) => {
      if (enabled) {
        if (busy) return;
        const field = session.current?.field;
        const caret = keep && field ? caretIn(field) : undefined;
        // Flush the active field through its normal authoring callback before
        // saveDraft snapshots the editor's current draft reference.
        field?.blur();
        if (field && caret !== undefined)
          requestAnimationFrame(() => {
            if (field.isConnected && document.activeElement === document.body) placeCaret(field, caret);
          });
      }
      await onSave();
    },
    [enabled, busy, onSave],
  );

  useEffect(() => {
    if (!enabled) return;
    function shortcut(event: KeyboardEvent) {
      if (
        (!event.metaKey && !event.ctrlKey) ||
        event.altKey ||
        event.shiftKey ||
        event.key.toLowerCase() !== "s" ||
        event.isComposing ||
        event.keyCode === 229 ||
        event.defaultPrevented
      )
        return;
      const target = event.target;
      if (
        !(target instanceof Element) ||
        target.closest("dialog[open]") ||
        !stage.current?.closest('[data-tour="editor"]')?.contains(target)
      )
        return;
      event.preventDefault();
      if (!event.repeat && !busy && (pendingText || dirty)) void saveDraft(true);
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, [busy, dirty, enabled, pendingText, saveDraft, stage]);

  return { pendingText: enabled && pendingText, saveDraft };
}
