import type { AdminLanguage, AdminTranslator } from "@/lib/admin-i18n/locale";
import { addDays, dayText } from "./clock";

/** "24. bis 30. Dezember", "28. Dezember bis 3. Januar". */
export function weekText(first: string, language: AdminLanguage, t: AdminTranslator) {
  const last = addDays(first, 6);
  const same = first.slice(0, 7) === last.slice(0, 7);
  return t("{p1} bis {p2}", {
    p1: !same
      ? dayText(first, language, { day: "numeric", month: "long" })
      : Number(first.slice(8)) + (language === "de" ? "." : ""),
    p2: dayText(last, language, { day: "numeric", month: "long" }),
  });
}
