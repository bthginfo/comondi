"use client";

import { useRef } from "react";
import { consentEvent } from "../../../consent-event";
import { derivedFrom } from "../../../derived";
import { ContentLink } from "../../../editable";
import { BrandLogo } from "../brand-logo";
import type { DesignShellProps } from "../contract";
import { contactAction, contactSource, footerContent, menuLinks, useMenu } from "../kit";
import { useReveal } from "../motion";
import { worldsDisplay, worldsText } from "./fonts";
import { Arrow, cx, Still } from "./lib";
import base from "./base.module.css";
import css from "./shell.module.css";

/** "miniwelten" is the scope of all stylesheets of this design: they have to win against the resets of the site. */
export const rootClass = cx("miniwelten", base.root, worldsDisplay.variable, worldsText.variable);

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
  const menu = useMenu(editable, 1001);
  const links = menuLinks(site, page);
  const action = contactAction(site);
  const footer = footerContent(site, editable);
  const here = `/${page.slug}`;
  useReveal(root, motion.scenes && motion.settings.textReveal, page.id);
  const brand = (
    <ContentLink href="/" editable={editable} className={css.brand} label={`${site.name} – Startseite`}>
      <BrandLogo site={site} className={css.logo} nameClassName={css.brandName} />
    </ContentLink>
  );
  const pause = motion.settings.enabled && !editable && (
    <button type="button" data-motion-control="" onClick={onToggleMotion}>
      {motion.paused ? "Bewegung fortsetzen" : "Bewegung pausieren"}
    </button>
  );
  const navigation = links.map((link, index) => (
    <span
      key={`${link.href}-${index}`}
      data-here={link.current ? "" : undefined}
      data-parent={link.parent ? "" : undefined}
    >
      <ContentLink href={link.href} current={link.current} editable={editable}>
        {link.label}
      </ContentLink>
    </span>
  ));
  return (
    <div {...rootProps} ref={root} className={cx(rootClass, base.site)}>
      <header className={css.header}>
        <div className={css.bar}>
          {brand}
          <nav className={css.nav} aria-label="Hauptnavigation">
            {navigation}
          </nav>
          <ContentLink
            href={action.href}
            current={action.href === here ? "page" : undefined}
            editable={editable}
            className={css.cta}
          >
            {action.label}
          </ContentLink>
          <button {...menu.toggleProps} className={css.toggle}>
            <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
              <path d="M4 10h24M4 22h24" />
            </svg>
          </button>
        </div>
        <dialog {...menu.dialogProps} className={css.menu}>
          <div className={css.sheet}>
            <div className={css.sheetTop}>
              {brand}
              <button type="button" className={css.close} aria-label="Menü schließen" onClick={menu.close}>
                <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
                  <path d="M7 7l18 18M25 7L7 25" />
                </svg>
              </button>
            </div>
            <nav className={css.menuLinks} aria-label="Menü">
              {navigation}
              {!links.some(link => link.href === action.href) && (
                <span data-here={action.href === here ? "" : undefined}>
                  <ContentLink
                    href={action.href}
                    current={action.href === here ? "page" : undefined}
                    editable={editable}
                  >
                    {action.label}
                  </ContentLink>
                </span>
              )}
            </nav>
            <Still name="train" className={css.menuTrain} />
            <div className={css.menuBottom}>{pause}</div>
          </div>
        </dialog>
      </header>
      {page.parent && (
        <nav
          aria-label="Übergeordnete Seite"
          className={css.back}
          data-article={page.type === "article" ? "" : undefined}
          style={{ color: page.sections[0]?.design.textColor }}
          {...derivedFrom(
            editable,
            "Link zur übergeordneten Seite: Er folgt dem Menüpunkt in den Einstellungen „Navigation & Fußbereich“.",
            { settings: "navigation" },
          )}
        >
          <ContentLink href={page.parent.href} editable={editable}>
            <Arrow /> {page.parent.label}
          </ContentLink>
        </nav>
      )}
      <Main {...mainProps}>{children}</Main>
      <footer className={css.footer}>
        <div className={cx(base.in, css.footerTop)}>
          <div>
            {brand}
            {footer.brandText && <p className={css.footerText}>{footer.brandText}</p>}
          </div>
          <nav className={css.footerLinks} aria-label="Fußbereich">
            {footer.links.map((link, index) => (
              <ContentLink key={`${link.href}-${index}`} editable={editable} href={link.href}>
                {link.label}
              </ContentLink>
            ))}
          </nav>
          <div className={css.footerContact} {...derivedFrom(editable, contactSource, { settings: "contact" })}>
            {footer.showContact && (
              <ContentLink editable={editable} href={`mailto:${site.email}`}>
                {site.email}
              </ContentLink>
            )}
            {footer.showAddress && (
              <address>
                {site.address}
                <br />
                {site.postalCode} {site.city}
              </address>
            )}
            {footer.note && <p>{footer.note}</p>}
          </div>
        </div>
        <div className={cx(base.in, css.footerBottom)}>
          <span>{footer.copyright}</span>
          {footer.legalLinks.map(link => (
            <ContentLink key={link.href} editable={editable} href={link.href}>
              {link.label}
            </ContentLink>
          ))}
          {footer.showConsent && (
            <button type="button" onClick={() => window.dispatchEvent(new CustomEvent(consentEvent))}>
              Datenschutzeinstellungen
            </button>
          )}
          {pause}
          {footer.showBackToTop && (
            <ContentLink editable={editable} href="#seitenanfang">
              Nach oben
            </ContentLink>
          )}
        </div>
      </footer>
    </div>
  );
}
