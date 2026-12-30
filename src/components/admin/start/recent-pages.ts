/** The pages somebody opened last in this browser, newest first ("Weiterarbeiten" on the start view). */
export type RecentPage = { id: string; at: string };
const KEY = "ws-admin-recent-pages";
const LIMIT = 8;

export function readRecentPages(): RecentPage[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(value)) return [];
    return value.filter(
      (entry): entry is RecentPage =>
        typeof entry?.id === "string" && typeof entry?.at === "string" && Number.isFinite(Date.parse(entry.at)),
    );
  } catch {
    return [];
  }
}

export function rememberPage(id: string, now = new Date()) {
  try {
    const next = [{ id, at: now.toISOString() }, ...readRecentPages().filter(entry => entry.id !== id)];
    window.localStorage.setItem(KEY, JSON.stringify(next.slice(0, LIMIT)));
  } catch {
    /* Without storage the start view offers the pages of the navigation instead. */
  }
}
