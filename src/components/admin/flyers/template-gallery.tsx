"use client";

// Finding a template and naming its format.

import { formatInfo } from "@/lib/flyers/formats";
import { isFileTemplate } from "@/lib/flyers/template-files";
import type { FlyerTemplate } from "@/lib/flyers/templates";
import type { FlyerText } from "./i18n";
import { PLAIN_FORMAT } from "./start-formats";

const fold = (value: string) =>
  value.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss");
/** Suche über Name, Zweck, Thema, Stichwörter und Format. Mehrere Wörter müssen alle passen. */
export function matchesSearch(template: FlyerTemplate, query: string): boolean {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const text = fold(
    [
      template.name,
      template.nameEn,
      template.description,
      template.group,
      formatInfo[template.type]?.label ?? "",
      ...(isFileTemplate(template) ? template.tags : []),
    ].join(" "),
  );
  return words.every(word => text.includes(word));
}

/** "Beitrag", "Flyer A5", "Aushang A4, quer". */
export function templateFormat(template: Pick<FlyerTemplate, "type" | "orientation">, t: FlyerText): string {
  const format = t(PLAIN_FORMAT[template.type]);
  return template.type !== "business-card" &&
    formatInfo[template.type].orientable &&
    template.orientation === "landscape"
    ? t("{format}, quer", { format })
    : format;
}
