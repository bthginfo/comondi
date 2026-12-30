import type { MouseEvent } from "react";

/**
 * Opens another area of the CMS by its address as a step of the history, the way the back button does. A click with a
 * modifier key keeps its meaning (new tab, new window, download).
 */
export function openInPlace(event: MouseEvent<HTMLAnchorElement>) {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  window.history.pushState(null, "", event.currentTarget.href);
  window.dispatchEvent(new PopStateEvent("popstate"));
}
