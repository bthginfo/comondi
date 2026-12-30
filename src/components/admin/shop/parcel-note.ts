import type { CommerceOrder } from "@/lib/commerce/model";

/** What was typed for an order but not sent yet. Closing the order to look something up must not lose it. */
const typed = new Map<string, string>();
export const noteOf = (order: CommerceOrder) => typed.get(order.id) ?? order.tracking ?? "";
/** Without a text the note is forgotten: the order itself knows it now. */
export function keepNote(id: string, text?: string) {
  if (text === undefined) typed.delete(id);
  else typed.set(id, text);
}
