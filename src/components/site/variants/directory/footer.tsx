"use client";

import { ArrowUpRight } from "lucide-react";
import type { CSSProperties } from "react";
import { footerConfig } from "@/lib/site-config";
import type { PageContent, SiteConfig } from "@/lib/types";
import { ContentLink } from "../../editable";
import { useSiteLanguage } from "../../site-language";
import { FooterColumns, FooterEnd } from "../kit/chrome";
import { reach, samePath } from "../kit/contact";
import { narrowWidth } from "./fit";
import styles from "./directory.module.css";

/** The last entry of the directory: the address to write to, as large as the page is wide. Below it the register. */
export function DirectoryFooter({ site, page, editable }: { site: SiteConfig; page: PageContent; editable?: boolean }) {
  const footer = footerConfig(site);
  const { say } = useSiteLanguage();
  const ways = reach(site);
  const big = (footer.showContact && (ways.email ?? ways.phone)) || {
    label: footer.ctaLabel || say("Anfrage senden", "Send an enquiry"),
    href: footer.ctaHref,
  };
  const isMail = big === ways.email;
  // On phones an address breaks before the @, nowhere else.
  const parts = isMail ? big.label.split(/(?=@)/) : [big.label];
  const size = {
    "--em": narrowWidth(big.label).toFixed(2),
    "--em-s": Math.max(...parts.map(narrowWidth)).toFixed(2),
  } as CSSProperties;
  return (
    <footer className={styles.footer} data-theme="dark">
      <div className={styles.footerCall}>
        <p className={styles.lead}>
          {isMail ? say("Schreiben Sie uns.", "Write to us.") : say("Rufen Sie uns an.", "Give us a call.")}
        </p>
        <ContentLink href={big.href} editable={editable} className={styles.footerBig}>
          <span style={size}>
            {parts.map((part, index) => (
              <span key={index}>{part}</span>
            ))}
          </span>
        </ContentLink>
        <div className={styles.footerNext}>
          {footer.ctaLabel && big.href !== footer.ctaHref && !samePath(footer.ctaHref, page.slug) && (
            <ContentLink
              href={footer.ctaHref}
              editable={editable}
              className="ws-button ws-button-primary"
              transitionTypes={["forward"]}
            >
              {footer.ctaLabel}
              <ArrowUpRight size={20} aria-hidden="true" />
            </ContentLink>
          )}
          {footer.showContact && isMail && ways.phone && (
            <ContentLink href={ways.phone.href} editable={editable} className="ws-text-button">
              {ways.phone.label}
            </ContentLink>
          )}
        </div>
      </div>
      <div className={styles.register}>
        <div>
          <h2>{(footer.showAddress && footer.addressHeading) || footer.brandText || site.name}</h2>
          {footer.showAddress && (
            <address>
              {site.legalName || site.name}
              <br />
              {site.address}
              <br />
              {site.postalCode} {site.city}
            </address>
          )}
          {footer.showAddress && ways.route && (
            <ContentLink href={ways.route.href} editable={editable} target="_blank" className="ws-text-button">
              {say("Weg planen", "Plan the route")}
            </ContentLink>
          )}
        </div>
        <div className={styles.registerColumns}>
          {footer.showHours && site.openingHours.length > 0 && (
            <div>
              <h2>{footer.contactHeading || say("Öffnungszeiten", "Opening hours")}</h2>
              <dl>
                {site.openingHours.map((entry, index) => (
                  <div key={index}>
                    <dt>{entry.day}</dt>
                    <dd>{entry.hours}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          <FooterColumns site={site} editable={editable} />
        </div>
      </div>
      {site.footerText && <p className={styles.footerNote}>{site.footerText}</p>}
      <FooterEnd site={site} editable={editable} className={styles.footerEnd} />
    </footer>
  );
}
