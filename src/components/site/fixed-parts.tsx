"use client";

import { useEffect } from "react";

/** Fixed parts stand at the edge of the window again: whoever measured one before has to measure it once more. */
export const fixedPartsEvent = "ws:fixed-parts";

/** Does this browser hold a fixed part inside a size container instead of the window? */
function held(): boolean {
  const box = document.createElement("div");
  const part = document.createElement("i");
  box.style.cssText = "container-type:inline-size;position:fixed;top:9px;visibility:hidden";
  part.style.cssText = "position:fixed;top:0";
  box.append(part);
  document.body.append(box);
  const inside = part.getBoundingClientRect().top > 0;
  box.remove();
  return inside;
}

/**
 * Keeps the fixed parts of the website (cookie banner, contact dock, menus, lightbox, design switcher) at the edge of
 * the window in Safari before 18.4 (iPhones that stay on iOS 16 or 17), Chrome before 129 and Firefox of the same
 * time. `.ws-site` is a size container, and there everything fixed inside one belongs to it: the cookie banner would
 * lie at the end of the page. Only these browsers load the remedy (window-queries.ts).
 */
export function FixedParts() {
  useEffect(() => {
    if (!held()) return;
    let watch: MutationObserver | undefined;
    let over = false;
    void import("./window-queries").then(({ exchangeStylesheets }) => {
      if (over) return;
      void exchangeStylesheets();
      // Another design or a page with a stylesheet of its own brings further ones.
      watch = new MutationObserver(changes => {
        const added = changes.flatMap(change => [...change.addedNodes]);
        if (added.some(node => node instanceof HTMLLinkElement && node.rel === "stylesheet"))
          void exchangeStylesheets();
      });
      watch.observe(document.head, { childList: true });
    });
    return () => {
      over = true;
      watch?.disconnect();
    };
  }, []);
  return null;
}
