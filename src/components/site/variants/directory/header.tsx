"use client";

import { useId, useMemo, useRef, useState } from "react";
import type { PageContent, SiteConfig } from "@/lib/types";
import { ContentLink } from "../../editable";
import { OpeningStatus } from "../../opening-status";
import { useSiteLanguage } from "../../site-language";
import { useSiteMenu } from "../../site-menu";
import { useSmartHeader } from "../../smart-header";
import { reach, samePath } from "../kit/contact";
import { fitMenu, narrowWidth } from "./fit";
import styles from "./directory.module.css";

/** One line on the grid of the page: the name on the left edge, the pages from the middle axis on. */
export function DirectoryHeader({ site, page, editable }: { site: SiteConfig; page: PageContent; editable?: boolean }) {
  const { home, say } = useSiteLanguage();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const smart = useSmartHeader({ open, disabled: editable });
  useSiteMenu({ open, setOpen, editable, dialog, toggle });
  const ways = reach(site);
  const logo = site.theme.logo;
  // Long menus get their own page at once instead of squeezing the name.
  const letters = site.navigation.reduce((sum, item) => sum + item.label.length + 3, 0);
  const labels = site.navigation.map(item => item.label).join("\n");
  const menu = useMemo(() => fitMenu(labels.split("\n")), [labels]);
  const long = narrowWidth(site.name) > 11 || undefined;
  const brand = (
    <>
      {logo?.url && (
        <img className={styles.logo} src={logo.url} alt={logo.showName === false ? logo.alt || site.name : ""} />
      )}
      {!(logo?.url && logo.showName === false) && (
        <span className={styles.name} data-long={long}>
          {site.name}
        </span>
      )}
    </>
  );
  return (
    <header
      {...smart}
      className={styles.header}
      data-ws-header=""
      data-nav={letters > 92 ? "menu" : letters > 58 ? "dense" : undefined}
    >
      <ContentLink href={home} editable={editable} className={styles.brand}>
        {brand}
      </ContentLink>
      <nav className={styles.nav} aria-label={say("Hauptnavigation", "Main navigation")}>
        {site.navigation.map((item, index) => (
          <ContentLink
            key={`${item.href}-${index}`}
            href={item.href}
            editable={editable}
            current={samePath(item.href, page.slug) ? "page" : undefined}
            className={item === ways.page ? styles.navContact : undefined}
            transitionTypes={["forward"]}
          >
            {item.label}
          </ContentLink>
        ))}
      </nav>
      <button
        ref={toggle}
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        {say("Menü", "Menu")}
      </button>
      <dialog
        ref={dialog}
        id={id}
        data-site-menu=""
        className={styles.menu}
        aria-label={say("Hauptmenü", "Main menu")}
        onCancel={() => setOpen(false)}
        onClick={event => {
          if (event.target === event.currentTarget) setOpen(false);
        }}
      >
        <div className={styles.menuTop}>
          <span className={styles.name} data-long={long}>
            {site.name}
          </span>
          <button type="button" className={styles.toggle} onClick={() => setOpen(false)}>
            {say("Schließen", "Close")}
          </button>
        </div>
        <nav aria-label={say("Mobile Hauptnavigation", "Mobile main navigation")} style={menu.list}>
          {site.navigation.map((item, index) => (
            <ContentLink
              key={`${item.href}-${index}`}
              href={item.href}
              editable={editable}
              current={samePath(item.href, page.slug) ? "page" : undefined}
              transitionTypes={["forward"]}
            >
              <span style={menu.page(index)}>{item.label}</span>
            </ContentLink>
          ))}
        </nav>
        <div className={styles.menuFoot}>
          <OpeningStatus rows={site.openingHours} language={page.locale === "en" ? "en" : "de"} editable={editable} />
          {ways.phone && <a href={ways.phone.href}>{ways.phone.label}</a>}
          {ways.email && <a href={ways.email.href}>{ways.email.label}</a>}
        </div>
      </dialog>
    </header>
  );
}
