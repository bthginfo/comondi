"use client";

import { useContext } from "react";
import type { SiteConfig } from "@/lib/types";
import { WITHDRAWAL_LABEL, WITHDRAWAL_LABEL_EN, WITHDRAWAL_PATH, withdrawalPath } from "@/lib/commerce/withdrawal";
import { footerConfig } from "@/lib/site-config";
import { ContentLink, SiteInteractionContext } from "./editable";
import { useSiteLanguage } from "./site-language";
import { consentEvent } from "./consent-event";
import { languageForSlug } from "@/lib/site-languages";
import { ArrowUpRight } from "lucide-react";

export function FooterNavigation({
  site,
  editable,
  className = "",
  arrows = false,
}: {
  site: SiteConfig;
  editable?: boolean;
  className?: string;
  arrows?: boolean;
}) {
  const footer = footerConfig(site);
  const { say } = useSiteLanguage();
  if (!footer.columns.length) return null;
  return (
    <div className={`ws-footer-navigation ${className}`} data-column-count={footer.columns.length}>
      {footer.navigationHeading && <h2>{footer.navigationHeading}</h2>}
      <div className="ws-footer-nav-columns">
        {footer.columns.map(column => (
          <nav
            key={column.id}
            aria-label={column.title || footer.navigationHeading || say("Weitere Seiten", "More pages")}
          >
            {column.title && column.title !== footer.navigationHeading && <h3>{column.title}</h3>}
            {column.links.map((link, index) => (
              <ContentLink key={`${link.href}-${index}`} href={link.href} editable={editable}>
                {link.label}
                {arrows && <ArrowUpRight size={16} />}
              </ContentLink>
            ))}
          </nav>
        ))}
      </div>
    </div>
  );
}

export function FooterLegalLinks({ site, editable }: { site: SiteConfig; editable?: boolean }) {
  const { isolated } = useContext(SiteInteractionContext);
  const { language, say } = useSiteLanguage();
  const withdrawal = !isolated && site.modules?.commerce?.consumerSales;
  const links = footerConfig(site).legalLinks.filter(
    link => !withdrawal || ![WITHDRAWAL_PATH, withdrawalPath(language)].includes(link.href),
  );
  return (
    <>
      {links.map((link, index) => (
        <ContentLink key={`${link.href}-${index}`} href={link.href} editable={editable}>
          {link.label}
        </ContentLink>
      ))}
      {withdrawal && (
        <ContentLink href={withdrawalPath(language)} editable={editable} className="ws-withdrawal-link">
          {say(WITHDRAWAL_LABEL, WITHDRAWAL_LABEL_EN)}
        </ContentLink>
      )}
    </>
  );
}

/** Reopens the privacy settings from a footer of its own (creator shells). The standard footers render the same
 * button; with it, the page needs no second entry below the footer. */
export function FooterCookieSettings({ site, slug, editable }: { site: SiteConfig; slug: string; editable?: boolean }) {
  if (!site.consent.enabled || !footerConfig(site).showCookieSettings) return null;
  return (
    <button
      type="button"
      onClick={() => {
        if (!editable) window.dispatchEvent(new Event(consentEvent));
      }}
    >
      {languageForSlug(slug) === "en" ? "Cookie settings" : "Cookie-Einstellungen"}
    </button>
  );
}
