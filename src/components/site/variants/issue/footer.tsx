"use client";

import { ArrowUpRight } from "lucide-react";
import { footerConfig } from "@/lib/site-config";
import type { PageContent, SiteConfig } from "@/lib/types";
import { ContentLink } from "../../editable";
import { useSiteLanguage } from "../../site-language";
import { FooterColumns, FooterEnd } from "../kit/chrome";
import { reach, samePath } from "../kit/contact";
import { fitClosing } from "./fit";
import { sheet } from "./paper";
import styles from "./issue.module.css";

/** The last sheet of the pile. Its largest words are what somebody can do next, not the name of the website. */
export function IssueFooter({
  site,
  page,
  editable,
  tone,
}: {
  site: SiteConfig;
  page: PageContent;
  editable?: boolean;
  tone: number;
}) {
  const footer = footerConfig(site);
  const { say } = useSiteLanguage();
  const ways = reach(site);
  // On the page the call leads to, the way to write or to phone takes its place.
  const there = samePath(footer.ctaHref, page.slug);
  const direct = ways.email ?? ways.phone;
  const call =
    footer.ctaLabel && !(there && direct)
      ? { label: footer.ctaLabel, href: footer.ctaHref }
      : (direct ?? { label: say("Kontakt aufnehmen", "Get in touch"), href: footer.ctaHref });
  const words = call.label.trim().split(/\s+/);
  const last = words.pop();
  return (
    <footer className={styles.footer} style={sheet(tone)}>
      <div className={styles.closing} style={fitClosing(call.label.trim())}>
        <ContentLink href={call.href} editable={editable} className={styles.closingCall} transitionTypes={["forward"]}>
          {words.length > 0 && `${words.join(" ")} `}
          <span className={styles.closingEnd}>
            {last}
            <ArrowUpRight strokeWidth={2.6} aria-hidden="true" />
          </span>
        </ContentLink>
      </div>
      <div className={styles.imprint}>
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
          {footer.showContact && (
            <p>
              {ways.phone && <a href={ways.phone.href}>{ways.phone.label}</a>}
              {ways.email && <a href={ways.email.href}>{ways.email.label}</a>}
            </p>
          )}
        </div>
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
      {site.footerText && <p className={styles.footerNote}>{site.footerText}</p>}
      <FooterEnd site={site} editable={editable} className={styles.footerEnd} />
    </footer>
  );
}
