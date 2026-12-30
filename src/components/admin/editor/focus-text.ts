/** Puts the caret into the text of a section or of one of its entries; an entry behind a tab is opened first. */
export function focusSectionText(root: ParentNode | null, sectionId: string, itemId?: string) {
  const selector = `[data-section-id="${CSS.escape(sectionId)}"]${itemId ? ` [data-item-id="${CSS.escape(itemId)}"]` : ""}`;
  const focus = () => {
    const text = root?.querySelector(selector)?.querySelector<HTMLElement>("[contenteditable=true]");
    text?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "center",
    });
    text?.focus({ preventScroll: true });
  };
  const first = root?.querySelector(selector);
  if (itemId && first instanceof HTMLButtonElement) {
    first.click();
    requestAnimationFrame(focus);
  } else {
    focus();
  }
}
