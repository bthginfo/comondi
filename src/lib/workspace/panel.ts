import type { AdminLanguage, AdminMessageValues } from "../admin-i18n/locale";

export type WorkspaceCopy = { language: AdminLanguage; t: (message: string, values?: AdminMessageValues) => string };
export type WorkspacePanel = { setCopy(copy: WorkspaceCopy): void; dispose(): void };

export function node<K extends keyof HTMLElementTagNameMap>(tag: K, text = "", className = "") {
  const el = document.createElement(tag);
  el.textContent = text;
  if (className) el.className = className;
  return el;
}
export async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    credentials: "same-origin",
    cache: "no-store",
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  }); // An error page from the platform (502/504, HTML) must not surface as "Unexpected token '<'".
  const data = (await response.json().catch(() => null)) as { error?: string } | null;
  if (!response.ok)
    throw Error(
      data?.error ||
        (response.status === 401 || response.status === 403
          ? "Ihre Sitzung ist abgelaufen. Bitte melden Sie sich erneut an."
          : response.status >= 500
            ? "Der Server antwortet gerade nicht. Bitte versuchen Sie es gleich noch einmal."
            : "Die Daten konnten gerade nicht geladen werden."),
    );
  if (data === null) throw Error("Die Antwort konnte nicht gelesen werden. Bitte laden Sie die Seite neu.");
  return data as T;
}
