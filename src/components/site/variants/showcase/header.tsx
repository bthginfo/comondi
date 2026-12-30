"use client";

import { useId, useRef, useState, type CSSProperties } from "react";
import { Mail, MapPin, Menu, MessageSquareText, Phone, X } from "lucide-react";
import type { PageContent, SiteConfig } from "@/lib/types";
import { ContentLink, safeHref } from "../../editable";
import { OpeningStatus } from "../../opening-status";
import { useSiteLanguage } from "../../site-language";
import { useSiteMenu } from "../../site-menu";
import { useSmartHeader } from "../../smart-header";
import { reach, samePath } from "../kit/contact";
import { fitName } from "./name";
import styles from "./showcase.module.css";

/** The small name in the header, in the same two parts as the large one in the opening. */
function BrandName({ name }: { name: string }) {
  const { parts, stretch, step } = fitName(name);
  return (
    <span className={styles.brandName} style={{ fontStretch: `${stretch}%`, "--step": step } as CSSProperties}>
      {parts.map((part, index) => (
        <span key={index}>
          {index > 0 && " "}
          <span data-brand-part={index}>{part}</span>
        </span>
      ))}
    </span>
  );
}

export function ShowcaseHeader({
  site,
  page,
  editable,
  opening,
}: {
  site: SiteConfig;
  page: PageContent;
  editable?: boolean;
  /** The page opens with the large name, which becomes the small one in the header. */
  opening: boolean;
}) {
  const { home, say } = useSiteLanguage();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const smart = useSmartHeader({ open, disabled: editable });
  useSiteMenu({ open, setOpen, editable, dialog, toggle });
  const ways = reach(site);
  const logo = site.theme.logo;
  const links = site.navigation.filter(item => item !== ways.page);
  return (
    <header {...smart} className={styles.header} data-ws-header="" data-opening={opening || undefined}>
      <ContentLink href={home} editable={editable} className={styles.brand}>
        {logo?.url && (
          <img className={styles.logo} src={logo.url} alt={logo.showName === false ? logo.alt || site.name : ""} />
        )}
        {!(logo?.url && logo.showName === false) && <BrandName name={site.name} />}
      </ContentLink>
      <div className={styles.bar}>
        <nav aria-label={say("Hauptnavigation", "Main navigation")}>
          {links.map((item, index) => (
            <ContentLink
              key={`${item.href}-${index}`}
              href={item.href}
              editable={editable}
              current={samePath(item.href, page.slug) ? "page" : undefined}
              transitionTypes={["forward"]}
            >
              {item.label}
            </ContentLink>
          ))}
        </nav>
        {ways.phone && (
          <ContentLink href={ways.phone.href} editable={editable} className={styles.barPhone}>
            <Phone size={18} aria-hidden="true" />
            {ways.phone.label}
          </ContentLink>
        )}
        {ways.page && (
          <ContentLink
            href={ways.page.href}
            editable={editable}
            className={styles.barContact}
            transitionTypes={["forward"]}
          >
            {ways.page.label}
          </ContentLink>
        )}
        <button
          ref={toggle}
          type="button"
          className={styles.toggle}
          aria-label={say("Menü öffnen", "Open menu")}
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
        >
          <Menu size={26} aria-hidden="true" />
        </button>
      </div>
      {/* The menu comes down like the shutter in front of a shop window; every page is painted on one of its slats. */}
      <dialog
        ref={dialog}
        id={id}
        data-site-menu=""
        className={styles.shutter}
        aria-label={say("Hauptmenü", "Main menu")}
        onCancel={() => setOpen(false)}
        onClick={event => {
          if (event.target === event.currentTarget) setOpen(false);
        }}
      >
        <div className={styles.shutterTop}>
          <span className={styles.shutterName}>{site.name}</span>
          <button type="button" aria-label={say("Menü schließen", "Close menu")} onClick={() => setOpen(false)}>
            <X size={28} aria-hidden="true" />
          </button>
        </div>
        <nav
          aria-label={say("Mobile Hauptnavigation", "Mobile main navigation")}
          style={{ "--slats": site.navigation.length } as CSSProperties}
        >
          {site.navigation.map((item, index) => (
            <ContentLink
              key={`${item.href}-${index}`}
              href={item.href}
              editable={editable}
              current={samePath(item.href, page.slug) ? "page" : undefined}
              transitionTypes={["forward"]}
            >
              {item.label}
            </ContentLink>
          ))}
        </nav>
        <div className={styles.shutterFoot}>
          <OpeningStatus rows={site.openingHours} language={page.locale === "en" ? "en" : "de"} editable={editable} />
          <div>
            {ways.phone && (
              <a href={ways.phone.href}>
                <Phone size={20} aria-hidden="true" />
                {ways.phone.label}
              </a>
            )}
            {ways.email && (
              <a href={ways.email.href}>
                <Mail size={20} aria-hidden="true" />
                {ways.email.label}
              </a>
            )}
          </div>
        </div>
      </dialog>
    </header>
  );
}

/** Phones: call, find the way, write. Only what the settings contain; leaves the screen while somebody reads on. */
export function ShowcaseThumbs({ site, editable }: { site: SiteConfig; editable?: boolean }) {
  const { say } = useSiteLanguage();
  const ways = reach(site);
  const entries = [
    ways.phone && { key: "call", href: ways.phone.href, label: say("Anrufen", "Call"), icon: Phone },
    ways.route && { key: "way", href: ways.route.href, label: say("Weg", "Directions"), icon: MapPin, blank: true },
    ways.page && { key: "ask", href: ways.page.href, label: say("Anfragen", "Enquire"), icon: MessageSquareText },
  ].filter(entry => entry !== undefined);
  if (entries.length < 2) return null;
  return (
    <nav className={styles.thumbs} data-ws-thumbs="" aria-label={say("Schnell erreichen", "Quick contact")}>
      {entries.map(({ key, href, label, icon: Icon, blank }) => (
        <a
          key={key}
          href={safeHref(href)}
          data-way={key}
          target={blank ? "_blank" : undefined}
          rel={blank ? "noopener noreferrer" : undefined}
          onClick={editable ? event => event.preventDefault() : undefined}
        >
          <Icon size={22} aria-hidden="true" />
          {label}
        </a>
      ))}
    </nav>
  );
}
