// Whether this browser has finished the guided tour. The workspace frame reads and sets it without loading the tour.
export const guidedTourStorageKey = "ws-admin-guided-tour-v3";
export function browserTourComplete() {
  try {
    return window.localStorage.getItem(guidedTourStorageKey) === "complete";
  } catch {
    return false;
  }
}
export function markBrowserTourComplete() {
  try {
    window.localStorage.setItem(guidedTourStorageKey, "complete");
  } catch {
    /* The tour remains closed for this visit when storage is unavailable. */
  }
}
