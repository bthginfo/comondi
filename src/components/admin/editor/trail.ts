import type { AdminMessage } from "@/lib/admin-i18n/locale";
import { contentChanges } from "@/lib/content-changes";
import type { WebsiteContent } from "@/lib/types";
import { contentSignature } from "../site-miniature-tree";

/**
 * Every step since the editor was opened, as a line somebody can read: "Überschrift geändert", "Preise verschoben".
 * The steps themselves are the undo history of the workspace; the trail only names them and knows which one is shown.
 */
export type Step = { content: WebsiteContent; key: string; change?: AdminMessage; more: number; at: number };
export type Trail = { steps: Step[]; at: number };
const LIMIT = 40;

export const firstStep = (content: WebsiteContent): Trail => ({
  steps: [{ content, key: contentSignature(content), more: 0, at: Date.now() }],
  at: 0,
});

export function follow(trail: Trail, content: WebsiteContent, canRedo: boolean): Trail {
  const current = trail.steps[trail.at];
  if (current.content === content) return trail;
  const key = contentSignature(content);
  if (current.key === key) return trail;
  // One step back or forward, or a jump to a step further away.
  const order = trail.steps.map((_, index) => index).sort((a, b) => Math.abs(a - trail.at) - Math.abs(b - trail.at));
  const known = order.find(index => trail.steps[index].key === key);
  if (known !== undefined) return { ...trail, at: known };
  const changes = contentChanges(current.content, content);
  // The answer to saving says the same with its fields in another order. That is no step: the undo history has none
  // for it either, and a jump through the list counts its steps.
  if (!changes.length)
    return {
      ...trail,
      steps: trail.steps.map((step, index) => (index === trail.at ? { ...step, content, key } : step)),
    };
  if (canRedo && trail.at === 0) return { steps: [{ content, key, more: 0, at: current.at }, ...trail.steps], at: 0 };
  const steps = [
    ...trail.steps.slice(0, trail.at + 1),
    { content, key, change: changes[0], more: changes.length - 1, at: Date.now() },
  ].slice(-LIMIT);
  return { steps, at: steps.length - 1 };
}
