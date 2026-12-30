import type { AdminLanguage } from "@/lib/admin-i18n/locale";
import { daysAgo, inBerlin, localeOf } from "../area/words";

/** One way to write a moment everywhere in the editor, in German local time: "Heute, 11:59", "12. Dez., 09:14". */
export function when(value: string | number, language: AdminLanguage, now = new Date()) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "–";
  const format = (options: Intl.DateTimeFormatOptions) => inBerlin(localeOf(language), options).format(date);
  const days = daysAgo(date.toISOString(), now);
  const english = language === "en";
  const day =
    days <= 0
      ? english
        ? "Today"
        : "Heute"
      : days === 1
        ? english
          ? "Yesterday"
          : "Gestern"
        : format({
            day: "numeric",
            month: "short",
            ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
          });
  return `${day}, ${format({ hour: "2-digit", minute: "2-digit" })}`;
}
