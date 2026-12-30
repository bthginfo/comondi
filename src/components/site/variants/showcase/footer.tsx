"use client";

import type { CSSProperties } from "react";
import { ArrowUpRight, MapPin } from "lucide-react";
import { lineWidth } from "@/lib/display-fit";
import { footerConfig } from "@/lib/site-config";
import type { SiteConfig } from "@/lib/types";
import { ContentLink } from "../../editable";
import { OpeningStatus } from "../../opening-status";
import { useSiteLanguage } from "../../site-language";
import { FooterColumns, FooterEnd } from "../kit/chrome";
import { reach } from "../kit/contact";
import styles from "./showcase.module.css";

/** The end of the street: the number to call is the largest text, below it the way, the hours and the pages. */
export function ShowcaseFooter({ site, editable }: { site: SiteConfig; editable?: boolean }) {
  const footer = footerConfig(site);
  const { language, say } = useSiteLanguage();
  const ways = reach(site);
  const big = (footer.showContact && (ways.phone ?? ways.email)) || {
    label: footer.ctaLabel || say("Anfrage senden", "Send an enquiry"),
    href: footer.ctaHref,
  };
  const isCall = big === ways.phone;
  return (
    <footer className={styles.footer} data-theme="dark">
      <div className={styles.footerCall}>
        {footer.showHours && site.openingHours.length > 0 && (
          <div className={styles.sign}>
            <OpeningStatus rows={site.openingHours} language={language} editable={editable} />
          </div>
        )}
        <p>{isCall ? say("Rufen Sie uns an.", "Give us a call.") : say("Schreiben Sie uns.", "Write to us.")}</p>
        <ContentLink href={big.href} editable={editable} className={styles.footerBig}>
          <span style={{ "--em": Math.max(3, lineWidth(big.label, "showcase")).toFixed(2) } as CSSProperties}>
            {big.label}
          </span>
        </ContentLink>
        <div className={styles.footerNext}>
          {footer.ctaLabel && big.href !== footer.ctaHref && (
            <ContentLink href={footer.ctaHref} editable={editable} className="ws-button ws-button-primary">
              {footer.ctaLabel}
              <ArrowUpRight size={20} aria-hidden="true" />
            </ContentLink>
          )}
          {footer.showContact && isCall && ways.email && (
            <ContentLink href={ways.email.href} editable={editable} className="ws-text-button">
              {ways.email.label}
            </ContentLink>
          )}
        </div>
      </div>
      <div className={styles.footerGrid}>
        <div className={styles.footerAddress}>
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
              <MapPin size={18} aria-hidden="true" />
              {say("Weg planen", "Plan the route")}
            </ContentLink>
          )}
        </div>
        {footer.showHours && site.openingHours.length > 0 && (
          <div>
            <h2>{footer.contactHeading || say("Öffnungszeiten", "Opening hours")}</h2>
            <dl className={styles.footerHours}>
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
