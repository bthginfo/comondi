/** Two taps within this time are one: longer than a double tap, shorter than a change of mind. */
export const TAP_PAUSE = 600;

/**
 * Lets the first tap through and drops the ones that follow it too soon, for each thing on its own. The button stays
 * as it is, so the focus stays with it. Counted from the last tap that went through.
 */
export function tapGuard(pause = TAP_PAUSE) {
  const accepted = new Map<string, number>();
  return (key: string, now = performance.now()) => {
    if (now - (accepted.get(key) ?? -Infinity) < pause) return false;
    accepted.set(key, now);
    return true;
  };
}
