import type { AdminLanguage } from "@/lib/admin-i18n/locale";
import type { McpKeyView, McpScope } from "@/lib/agents/model";
import { localeOf } from "../area/words";

type Translate = (message: string, values?: Record<string, string | number>) => string;

/** What a right allows, as part of the sentence "Darf …". */
const allowed: Record<McpScope, string> = {
  "cms:read": "Seiten lesen",
  "cms:draft": "Entwürfe schreiben",
  "social:draft": "Social-Beiträge vorbereiten",
  "analytics:read": "Besucherzahlen lesen",
  "presentations:read": "Präsentationen lesen",
  "presentations:write": "Präsentationen ändern",
};

/** What is worth knowing before a right is given: shared presentations have no draft that guests do not see. */
export const rightNotes: Partial<Record<McpScope, string>> = {
  "presentations:write": "Ist eine Präsentation geteilt, sehen Gäste Änderungen sofort.",
};

/** "Darf Seiten lesen, Entwürfe schreiben und Besucherzahlen lesen." */
export function rightsSentence(scopes: readonly McpScope[], language: AdminLanguage, t: Translate) {
  const parts = scopes
    // Changing presentations includes reading them.
    .filter(scope => scope !== "presentations:read" || !scopes.includes("presentations:write"))
    .map(scope => t(allowed[scope]));
  return t("Darf {rights}.", {
    rights: new Intl.ListFormat(localeOf(language), { type: "conjunction" }).format(parts),
  });
}

/** By which way a program was let in, in the words of its maker. */
export function wayIn(key: McpKeyView, t: Translate) {
  if (!key.oauth) return t("API-Schlüssel");
  const host = key.oauth.host;
  if (key.oauth.kind === "manual") return t("OAuth-App „{0}“", { 0: key.oauth.client });
  if (/(^|\.)claude\.(ai|com)$/.test(host)) return t("Claude-Connector (claude.ai)");
  if (/(^|\.)(chatgpt|openai)\.com$/.test(host)) return t("ChatGPT (chatgpt.com)");
  if (/(^|\.)(googleusercontent|google)\.com$/.test(host)) return t("Gemini (Google)");
  if (/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) return t("Programm auf diesem Gerät");
  return t("OAuth über {0}", { 0: host });
}

/** A day inside a sentence: "23. Januar", with the year only when it is another one. */
export function dayOf(value: string, language: AdminLanguage, now = new Date()) {
  const date = new Date(value);
  return date.toLocaleDateString(localeOf(language), {
    day: "numeric",
    month: "long",
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
}

/** An address without what every address has, for the narrow places. */
export const plainAddress = (value: string) => value.replace(/^https?:\/\//, "");
