"use client";

import { ArrowUp } from "lucide-react";
import { footerConfig } from "@/lib/site-config";
import type { SiteConfig } from "@/lib/types";
import { consentEvent } from "../../consent-event";
import { ContentLink } from "../../editable";
import { FooterLegalLinks } from "../../footer-navigation";
import { Copyright, useSiteLanguage } from "../../site-language";

/** The columns of links in the footer, each with its own name. */
export function FooterColumns({ site, editable }: { site: SiteConfig; editable?: boolean }) {
  const footer = footerConfig(site);
  const { say } = useSiteLanguage();
  return (
    <>
      {footer.columns.map(column => (
        <nav
          key={column.id}
          aria-label={column.title || footer.navigationHeading || say("Weitere Seiten", "More pages")}
        >
          {(column.title || footer.navigationHeading) && <h2>{column.title || footer.navigationHeading}</h2>}
          <ul>
            {column.links.map((link, index) => (
              <li key={`${link.href}-${index}`}>
                <ContentLink href={link.href} editable={editable} transitionTypes={["forward"]}>
                  {link.label}
                </ContentLink>
              </li>
            ))}
          </ul>
        </nav>
      ))}
    </>
  );
}

/** Copyright, legal links, the one way back to the privacy settings and the way to the top. */
export function FooterEnd({ site, editable, className }: { site: SiteConfig; editable?: boolean; className: string }) {
  const footer = footerConfig(site);
  const { say } = useSiteLanguage();
  return (
    <div className={className}>
      <span>
        <Copyright site={site} />
      </span>
      <div>
        <FooterLegalLinks site={site} editable={editable} />
        {site.consent.enabled && footer.showCookieSettings && (
          <button
            type="button"
            onClick={() => {
              if (!editable) window.dispatchEvent(new Event(consentEvent));
            }}
          >
            {say("Cookie-Einstellungen", "Cookie settings")}
          </button>
        )}
      </div>
      {footer.showBackToTop && (
        <a href="#hauptinhalt" data-back-to-top="" aria-label={say("Zum Seitenanfang", "Back to top")}>
          <ArrowUp size={20} aria-hidden="true" />
        </a>
      )}
    </div>
  );
}
