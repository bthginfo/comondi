import { addTransitionType, startTransition } from "react";
import { prefersReducedMotion, tick } from "@/components/admin/cms-motion";

/**
 * Movement in the member area and the club administration. Three things move, everything else is simply there:
 * the stage when the view changes, an entry that opens into its own page, and the answer that floods the stage.
 * Styles: "Movement" in club-motion.css.
 */
export type ClubMotion = "club-view" | "club-open" | "club-close" | "club-answer";

export function clubTransition(kind: ClubMotion, change: () => void) {
  if (prefersReducedMotion()) {
    change();
    return;
  }
  startTransition(() => {
    addTransitionType(kind);
    change();
  });
}

/** The colour of an answer spreads from the finger. The stage reads the point from the root element. */
export function floodFrom(origin: DOMRect | undefined, stage: Element | null | undefined) {
  const root = document.documentElement.style;
  const area = stage?.getBoundingClientRect();
  if (!origin || !area) {
    root.removeProperty("--club-flood-x");
    root.removeProperty("--club-flood-y");
    return;
  }
  root.setProperty("--club-flood-x", Math.round(origin.left + origin.width / 2 - area.left) + "px");
  root.setProperty("--club-flood-y", Math.round(origin.top + origin.height / 2 - area.top) + "px");
}

export { prefersReducedMotion, tick };
