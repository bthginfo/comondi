/** What somebody last opened or did from the command panel in this browser, newest first. */
const KEY = "ws-admin-commands";
const LIMIT = 8;

export function readRecentCommands(): string[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];
  } catch {
    return [];
  }
}

export function rememberCommand(id: string) {
  try {
    const next = [id, ...readRecentCommands().filter(entry => entry !== id)];
    window.localStorage.setItem(KEY, JSON.stringify(next.slice(0, LIMIT)));
  } catch {
    /* Without storage the panel starts with its suggestions. */
  }
}
