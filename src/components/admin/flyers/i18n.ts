"use client";

// Texts of the Design Studio. German source texts are the keys (as everywhere in the CMS). The English dictionary sits
// in its own file and is requested when the studio is shown in English: not with every CMS page, and not at all in German.

import { useCallback } from "react";
import { useAdminLanguage } from "../admin-language";
import { interpolateAdminMessage, type AdminMessageValues } from "@/lib/admin-i18n/locale";
import { englishCatalogue, englishText, useEnglishCatalogue } from "@/lib/admin-i18n/catalogue";
import { MM_PER_PX } from "@/lib/flyers/formats";
import { useDisplayUnit } from "./unit-context";

export type FlyerText = (message: string, values?: AdminMessageValues) => string;

const english = englishCatalogue(() => import("@/lib/admin-i18n/flyers.en").then(module => [module.adminFlyerEnglish]));

export function useFlyerText() {
  const { language, t: adminText } = useAdminLanguage();
  // Suspends once while the dictionary is fetched; the studio's loading state covers that moment.
  const dictionaries = useEnglishCatalogue(english, language);
  const t = useCallback<FlyerText>(
    (message, values) => {
      const text = englishText(dictionaries, message);
      return text === undefined ? adminText(message, values) : interpolateAdminMessage(text, values);
    },
    [dictionaries, adminText],
  );
  const locale = language === "en" ? "en-GB" : "de-DE";
  /** Numbers with at most one decimal in the CMS language ("2,5" / "2.5"). */
  const number = useCallback(
    (value: number, digits = 1) => new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value),
    [locale],
  );
  // Lengths for display: digital formats in px, print formats in mm.
  const unit = useDisplayUnit();
  const dim = useCallback(
    (mm: number) => (unit === "px" ? `${Math.round(mm / MM_PER_PX)} px` : `${number(mm)} mm`),
    [unit, number],
  );
  const dims = useCallback(
    (w: number, h: number) =>
      unit === "px"
        ? `${Math.round(w / MM_PER_PX)} × ${Math.round(h / MM_PER_PX)} px`
        : `${number(w)} × ${number(h)} mm`,
    [unit, number],
  );
  return { t, language, locale, number, dim, dims, unit };
}
