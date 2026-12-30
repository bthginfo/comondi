/**
 * "Bearbeiten" on the live page (src/components/site/edit-link.tsx): who gets it, and where it leads.
 *
 * Signing in leaves a readable companion of the session in this browser (src/lib/cms-session-hint.ts). It says nothing
 * about rights, the CMS still asks for the session. The public pages stay static because of it.
 */
import { hasCmsSessionHint } from "./cms-session-hint";

const PUT_AWAY = "ws-edit-here-away";

/** Signed in to the CMS in this browser, not a page inside another one, and not put away for this visit. */
export function editsHere() {
  if (window.parent !== window || !hasCmsSessionHint(document.cookie)) return false;
  try {
    return sessionStorage.getItem(PUT_AWAY) === null;
  } catch {
    return true;
  }
}
export function putAwayForVisit() {
  try {
    sessionStorage.setItem(PUT_AWAY, "1");
  } catch {
    // Without storage it is gone from this page only.
  }
}

/**
 * Pages the website builds from posts and products are not in the draft, so the canvas has nothing to open. They lead
 * to the area their content comes from.
 */
function sourceOf(page: string): Record<string, string> | undefined {
  if (page.startsWith("post-")) return { view: "blog", post: page.slice("post-".length) };
  if (page === "blog-index") return { view: "blog" };
  if (/^(?:en\/)?shop\//.test(page)) return { view: "commerce" };
  return undefined;
}
/** Whether "Bearbeiten" opens the section somebody is looking at. */
export const editsSection = (page: string) => !sourceOf(page);

/** Where a page is edited: at the section on the canvas, or in the area its content comes from. */
export function editAddress(page: string, section?: string) {
  const query = sourceOf(page) ?? { view: "editor", page, ...(section ? { section } : {}) };
  return "/admin?" + new URLSearchParams(query);
}
