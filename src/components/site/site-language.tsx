"use client";

import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { copyrightText } from "@/lib/site-config";
import type { SiteConfig, SiteLanguage } from "@/lib/types";

/**
 * Language of the page a section belongs to. The site view provides it once for all designs, so controls and
 * fallback texts deep inside a layout need no language prop. `home` is the start page in that language; `year` is
 * the year the page was rendered in.
 */
const SiteLanguageContext = createContext<{ language: SiteLanguage; home: string; year?: number }>({
  language: "de",
  home: "/",
});

export function SiteLanguageProvider({
  language,
  home = "/",
  year,
  children,
}: {
  language: SiteLanguage;
  home?: string;
  year?: number;
  children: ReactNode;
}) {
  const value = useMemo(() => ({ language, home, year }), [language, home, year]);
  return <SiteLanguageContext.Provider value={value}>{children}</SiteLanguageContext.Provider>;
}

export function useSiteLanguage() {
  const { language, home } = useContext(SiteLanguageContext);
  const english = language === "en";
  return {
    language,
    home,
    contact: english ? "/en/contact" : "/kontakt",
    /** Text for visitors in the language of the page. */
    say: (german: string, inEnglish: string) => (english ? inEnglish : german),
  };
}

/** The entry of a navigation that leads to the contact page, in German or English. */
export const isContactPage = (href: string) => /kontakt|\/contact(?:$|[/?#])/.test(href);

const never = () => () => {};
const currentYear = () => new Date().getFullYear();

/**
 * Copyright line of the footers. Published pages are prerendered, possibly last year: hydration starts with the year
 * in the HTML, then the browser shows the current one.
 */
export function Copyright({ site }: { site: SiteConfig }) {
  const { year } = useContext(SiteLanguageContext);
  const shown = useSyncExternalStore(never, currentYear, () => year ?? currentYear());
  return <>{copyrightText(site, shown)}</>;
}
