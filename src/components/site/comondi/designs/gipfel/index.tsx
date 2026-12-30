"use client";

import { useRef } from "react";
import { ArrowUp, Menu, X } from "lucide-react";
import { ContentLink } from "../../../editable";
import { derivedFrom } from "../../../derived";
import { consentEvent } from "../../../consent-event";
import type { DesignSectionProps, DesignShellProps } from "../contract";
import { BrandLogo } from "../brand-logo";
import { contactAction, contactSource, footerContent, menuLinks, useKit, useMenu } from "../kit";
import { useReveal } from "../motion";
import { mountainSans, mountainSansExtended } from "./fonts";
import { Contours, cx, sectionProps, Seam, type View } from "./parts";
import { Culture, Cta, Hero, Intro, Proof, Team, Worlds } from "./home";
import { Ride } from "./ride";
import { Formats, Next, Overview, Pairs } from "./services";
import { PlaceHero, Questions, Work } from "./place";
import { Faq, Route, Terms } from "./route";
import { After, Constellation, Contact, Places, Portraits, Values } from "./people";
import { Article, Articles, Inner, Legal, Magazine, Related } from "./reading";
import base from "./gipfel.module.css";

const views: Partial<Record<string, (props: View) => React.ReactNode>> = {
  "comondi-hero": Hero,
  "comondi-proof": Proof,
  "comondi-worlds": Worlds,
  "comondi-intro": Intro,
  "comondi-process": Ride,
  "comondi-team": Team,
  "comondi-culture": Culture,
  "comondi-cta": Cta,
  "comondi-map": Overview,
  "comondi-pairs": Pairs,
  "comondi-formats": Formats,
  "comondi-next": Next,
  "comondi-planet-hero": PlaceHero,
  "comondi-questions": Questions,
  "comondi-service-work": Work,
  "comondi-route": Route,
  "comondi-terms": Terms,
  "comondi-faq": Faq,
  "comondi-portraits": Portraits,
  "comondi-values": Values,
  "comondi-constellation": Constellation,
  "comondi-places": Places,
  "comondi-contact": Contact,
  "comondi-after": After,
  "comondi-magazine": Magazine,
  "comondi-article": Article,
  "comondi-articles": Articles,
  "comondi-related": Related,
  "comondi-inner": Inner,
  "comondi-legal": Legal,
};

export function Section(props: DesignSectionProps) {
  const kit = useKit(props);
  const Part = views[props.section.type] ?? Plain;
  return <Part {...props} kit={kit} />;
}

/** A co:mondi section type this design does not know yet: its texts stay readable. */
function Plain(props: View) {
  const { kit } = props;
  return (
    <section {...sectionProps(props, "", "snow")}>
      {props.anchors}
      <div className={base.wrap}>
        {kit.text("heading")}
        {kit.text("text", "p", base.lead)}
      </div>
    </section>
  );
}

export function Shell({
  site,
  page,
  editable,
  motion,
  onToggleMotion,
  rootProps,
  mainProps,
  Main,
  children,
}: DesignShellProps) {
  const root = useRef<HTMLDivElement>(null);
  const menu = useMenu(editable, 1000);
  const links = menuLinks(site, page);
  const contact = contactAction(site);
  const foot = footerContent(site, editable);
  useReveal(root, motion.scenes, `${page.id}-${page.sections.length}`);
  const pause = !editable && motion.settings.enabled && (
    <button type="button" data-motion-control="" onClick={onToggleMotion}>
      {motion.paused ? "Bewegung fortsetzen" : "Bewegung pausieren"}
    </button>
  );
  return (
    <div
      {...rootProps}
      ref={root}
      className={cx(mountainSans.variable, mountainSansExtended.variable, base.vars, base.root)}
    >
      <header className={base.header}>
        <div className={base.bar}>
          <ContentLink editable={editable} href="/" className={base.brand}>
            <BrandLogo site={site} className={base.logo} nameClassName={base.logoName} />
          </ContentLink>
          <nav className={base.nav} aria-label="Hauptnavigation">
            {links.map(link => (
              <ContentLink
                key={link.href}
                editable={editable}
                href={link.href}
                current={link.current}
                className={link.parent ? base.within : undefined}
              >
                {link.label}
              </ContentLink>
            ))}
          </nav>
          <ContentLink editable={editable} href={contact.href} className={cx(base.sign, base.headerSign)}>
            <span>{contact.label}</span>
          </ContentLink>
          <button className={base.menuToggle} {...menu.toggleProps}>
            <Menu size={24} aria-hidden="true" />
          </button>
        </div>
      </header>
      <dialog className={base.menu} {...menu.dialogProps}>
        <div className={base.menuTop}>
          <BrandLogo site={site} className={base.logo} nameClassName={base.logoName} />
          <button type="button" onClick={menu.close} aria-label="Menü schließen">
            <X size={26} aria-hidden="true" />
          </button>
        </div>
        <nav aria-label="Menü">
          {links.map(link => (
            <ContentLink key={link.href} editable={editable} href={link.href} current={link.current}>
              {link.label}
            </ContentLink>
          ))}
        </nav>
        <ContentLink editable={editable} href={contact.href} className={base.sign}>
          <span>{contact.label}</span>
        </ContentLink>
        <div className={base.menuFoot}>
          <ContentLink
            editable={editable}
            href={`mailto:${site.email}`}
            source={derivedFrom(editable, contactSource, { settings: "contact" })}
          >
            {site.email}
          </ContentLink>
          {pause}
        </div>
      </dialog>
      <Main {...mainProps} className={base.main}>
        {children}
      </Main>
      <footer className={base.footer} data-ground="fir">
        <Seam kind={1} />
        <Contours className={base.footerLines} />
        <div className={cx(base.wrap, base.footerTop)}>
          <div className={base.footerBrand}>
            <ContentLink editable={editable} href="/" className={base.brand}>
              <BrandLogo site={site} className={base.logo} nameClassName={base.logoName} />
            </ContentLink>
            {foot.brandText && <p>{foot.brandText}</p>}
          </div>
          <nav className={base.footerLinks} aria-label="Fußbereich">
            {foot.links.map((link, index) => (
              <ContentLink key={`${link.href}-${index}`} editable={editable} href={link.href}>
                {link.label}
              </ContentLink>
            ))}
          </nav>
          <div className={base.footerContact}>
            {foot.showContact && (
              <ContentLink
                editable={editable}
                href={`mailto:${site.email}`}
                className={base.footerMail}
                source={derivedFrom(editable, contactSource, { settings: "contact" })}
              >
                {site.email}
              </ContentLink>
            )}
            {foot.showAddress && (
              <address>
                {site.address}
                <br />
                {site.postalCode} {site.city}
              </address>
            )}
            {foot.note && <p>{foot.note}</p>}
          </div>
        </div>
        <div className={cx(base.wrap, base.footerBottom)}>
          <span>{foot.copyright}</span>
          {foot.legalLinks.map(link => (
            <ContentLink key={link.href} editable={editable} href={link.href}>
              {link.label}
            </ContentLink>
          ))}
          {foot.showConsent && (
            <button type="button" onClick={() => window.dispatchEvent(new CustomEvent(consentEvent))}>
              Datenschutzeinstellungen
            </button>
          )}
          {pause}
          {foot.showBackToTop && (
            <ContentLink editable={editable} href="#seitenanfang" className={base.footerUp}>
              Nach oben <ArrowUp size={17} aria-hidden="true" />
            </ContentLink>
          )}
        </div>
      </footer>
    </div>
  );
}
