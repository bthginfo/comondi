"use client";

import { useEffect, useRef } from "react";
import { ContentLink } from "../../../editable";
import { derivedFrom } from "../../../derived";
import { consentEvent } from "../../../consent-event";
import type { DesignShellProps } from "../contract";
import { contactAction, footerContent, menuLinks, useMenu } from "../kit";
import { BrandLogo } from "../brand-logo";
import { useReducedMotion } from "../motion";
import { loadSheet } from "./marble";
import { startRun } from "./run";
import { openingGround } from "./section";
import { fonts } from "./type";
import s from "./base.module.css";
import r from "./run.module.css";

export function Shell(props: DesignShellProps) {
  const { site, page, editable, motion, onToggleMotion, rootProps, mainProps, Main, children } = props;
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const roll = motion.scenes && !reduced;
  useEffect(() => {
    const page = root.current,
      layer = stage.current;
    if (editable || !page || !layer) return;
    let stop: (() => void) | undefined,
      gone = false;
    const start = (sheet?: Uint8ClampedArray) => {
      if (gone) return;
      stop?.();
      stop = startRun(page, layer, { live: Boolean(sheet), sheet });
    };
    // the pipes are there at once; the marbles start as soon as their picture is loaded
    start();
    if (roll) loadSheet().then(start, () => undefined);
    return () => {
      gone = true;
      stop?.();
    };
  }, [editable, roll, page.id]);

  const links = menuLinks(site, page);
  const contact = contactAction(site);
  const menu = useMenu(editable, 961);
  const foot = footerContent(site, editable);
  const ground = openingGround(page);
  const motionButton = !editable && motion.settings.enabled && (
    <button type="button" data-motion-control="" onClick={onToggleMotion}>
      {motion.paused ? "Bewegung fortsetzen" : "Bewegung pausieren"}
    </button>
  );
  const navigation = (inMenu: boolean) =>
    links.map((link, index) => {
      const Tag = inMenu ? "li" : "span";
      return (
        <Tag key={`${link.href}-${index}`} data-here={link.current || link.parent ? "" : undefined}>
          <ContentLink href={link.href} editable={editable} current={link.current}>
            {link.label}
          </ContentLink>
        </Tag>
      );
    });

  return (
    <div {...rootProps} ref={root} className={`${s.site} ${fonts}`}>
      <header className={`${s.header} ${s[ground]}`}>
        <div className={s.bar}>
          <ContentLink href="/" editable={editable} className={s.brand}>
            <BrandLogo site={site} className={s.logo} />
          </ContentLink>
          <nav className={s.nav} aria-label="Hauptnavigation">
            {navigation(false)}
            <ContentLink href={contact.href} editable={editable} className={s.navButton}>
              {contact.label}
            </ContentLink>
          </nav>
          <button {...menu.toggleProps} className={s.menuButton}>
            Menü
            <i aria-hidden="true" />
          </button>
        </div>
        <dialog {...menu.dialogProps} className={s.menu}>
          <div className={s.menuTop}>
            <ContentLink href="/" editable={editable} className={s.brand}>
              <BrandLogo site={site} className={s.logo} />
            </ContentLink>
            <button type="button" className={s.close} onClick={menu.close}>
              Schließen
            </button>
          </div>
          <nav aria-label="Menü">
            <ul className={s.menuList}>{navigation(true)}</ul>
          </nav>
          <div className={`${s.menuFoot} ${s.wine}`} style={{ color: "inherit" }}>
            <ContentLink href={contact.href} editable={editable} className={s.button}>
              <span>{contact.label}</span>
            </ContentLink>
            {foot.showContact && (
              <a href={`mailto:${site.email}`} className={s.link}>
                {site.email}
              </a>
            )}
            <span className={s.menuMotion}>{motionButton}</span>
          </div>
        </dialog>
      </header>
      <Main {...mainProps} className={s.main}>
        {page.parent && (
          <nav
            aria-label="Übergeordnete Seite"
            className={`${s.back} ${s[ground]}`}
            {...derivedFrom(
              editable,
              "Link zur übergeordneten Seite: Er folgt dem Menüpunkt in den Einstellungen „Navigation & Fußbereich“.",
              { settings: "navigation" },
            )}
          >
            <ContentLink href={page.parent.href} editable={editable} className={s.link}>
              <span aria-hidden="true">←</span> {page.parent.label}
            </ContentLink>
          </nav>
        )}
        {children}
      </Main>
      <footer className={s.footer} data-kb-ground="wine">
        <div className={s.hold}>
          <div className={s.footTop}>
            <div>
              <ContentLink href="/" editable={editable} className={s.brand}>
                <BrandLogo site={site} className={s.logo} />
              </ContentLink>
              {foot.brandText && <p>{foot.brandText}</p>}
            </div>
            <nav className={s.footLinks} aria-label="Seiten">
              {foot.links.map((link, index) => (
                <ContentLink key={`${link.href}-${index}`} href={link.href} editable={editable}>
                  {link.label}
                </ContentLink>
              ))}
            </nav>
            <div className={s.footContact}>
              {foot.showContact && (
                <ContentLink href={`mailto:${site.email}`} editable={editable} className={s.link}>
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
              {foot.note && <span>{foot.note}</span>}
            </div>
          </div>
          <div className={s.footBottom}>
            <span>{foot.copyright}</span>
            <div>
              {foot.legalLinks.map(link => (
                <ContentLink key={link.href} href={link.href} editable={editable}>
                  {link.label}
                </ContentLink>
              ))}
              {foot.showConsent && (
                <button type="button" onClick={() => window.dispatchEvent(new CustomEvent(consentEvent))}>
                  Datenschutzeinstellungen
                </button>
              )}
              {motionButton}
            </div>
            {foot.showBackToTop && (
              <ContentLink href="#seitenanfang" editable={editable}>
                Nach oben ↑
              </ContentLink>
            )}
          </div>
        </div>
      </footer>
      {!editable && (
        <div ref={stage} className={r.stage} aria-hidden="true">
          <div className={`${r.layer} ${r.shades}`} data-kb-shades="" />
          <div className={`${r.layer} ${r.back}`} data-kb-back="" />
          <div className={`${r.layer} ${r.balls}`} data-kb-balls="" />
          <div className={`${r.layer} ${r.front}`} data-kb-front="" />
        </div>
      )}
    </div>
  );
}
