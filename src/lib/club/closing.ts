/** The ways out of a dialog: its cross, Escape or the back key, a tap beside it, a pull downwards. */
export type WayOut = "cross" | "escape" | "beside" | "pull";

export type OpenDialog = {
  /** Something is on its way to the server. */
  busy?: boolean;
  /** Something is typed or chosen and not saved yet. */
  dirty?: boolean;
  /** It shows something that nobody can open a second time. */
  once?: boolean;
  /** The question whether the entries may go stands in the dialog already. */
  asking?: boolean;
};

/**
 * What happens when somebody wants to leave. A tap beside a form or a short pull comes about by accident, so entries
 * are only thrown away by the button that says so. What is shown only once waits for its cross or its own button.
 */
export function wayOut(way: WayOut, { busy, dirty, once, asking }: OpenDialog): "close" | "ask" | "back" | "stay" {
  if (busy) return "stay";
  if (asking) return way === "escape" || way === "cross" ? "back" : "stay";
  if (dirty) return "ask";
  return once && way !== "cross" ? "stay" : "close";
}
