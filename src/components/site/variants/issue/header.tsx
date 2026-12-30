"use client";

import { useId, useMemo, useRef, useState, type CSSProperties } from "react";
import type { PageContent, SiteConfig } from "@/lib/types";
import { ContentLink } from "../../editable";
import { OpeningStatus } from "../../opening-status";
import { useSiteLanguage } from "../../site-language";
import { useSiteMenu } from "../../site-menu";
import { useSmartHeader } from "../../smart-header";
import { reach, samePath } from "../kit/contact";
import { fitRows } from "./fit";
import { sheet } from "./paper";
import styles from "./issue.module.css";

/** The head of the magazine: name and pages in one line, always on the paper the page begins with. */
export function IssueHeader({
  site,
  page,
  editable,
  style,
}: {
  site: SiteConfig;
  page: PageContent;
  editable?: boolean;
  style: CSSProperties;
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
  const letters = site.navigation.reduce((sum, item) => sum + item.label.length + 3, 0) + site.name.length * 1.6;
  const labels = site.navigation.map(item => item.label).join("\n");
  const menu = useMemo(
    () =>
      ({
        "--em": fitRows(labels.split("\n"), 8).toFixed(2),
        "--count": Math.max(4, labels.split("\n").length),
      }) as CSSProperties,
    [labels],
  );
  const name = (
    <>
      {logo?.url && (
        <img className={styles.logo} src={logo.url} alt={logo.showName === false ? logo.alt || site.name : ""} />
      )}
      {!(logo?.url && logo.showName === false) && (
        <span className={styles.name} data-long={site.name.length > 18 || undefined}>
          {site.name}
        </span>
      )}
    </>
  );
  return (
    <header
      {...smart}
      className={styles.header}
      style={style}
      data-ws-header=""
      data-nav={letters > 118 ? "menu" : letters > 84 ? "dense" : undefined}
    >
      <ContentLink href={home} editable={editable} className={styles.brand}>
        {name}
      </ContentLink>
      <nav className={styles.nav} aria-label={say("Hauptnavigation", "Main navigation")}>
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
      {/* The menu is the pile itself: every page is a sheet in its own colour. */}
      <dialog
        ref={dialog}
        id={id}
        data-site-menu=""
        className={styles.menu}
        aria-label={say("Hauptmenü", "Main menu")}
        onCancel={() => setOpen(false)}
      >
        <div className={styles.menuTop}>
          <span className={styles.name} data-long={site.name.length > 18 || undefined}>
            {site.name}
          </span>
          <button type="button" className={styles.toggle} onClick={() => setOpen(false)}>
            {say("Schließen", "Close")}
          </button>
        </div>
        <nav aria-label={say("Mobile Hauptnavigation", "Mobile main navigation")} style={menu}>
          {site.navigation.map((item, index) => (
            <div key={`${item.href}-${index}`} style={{ ...sheet(index + 1), "--i": index } as CSSProperties}>
              <ContentLink
                href={item.href}
                editable={editable}
                current={samePath(item.href, page.slug) ? "page" : undefined}
                transitionTypes={["forward"]}
              >
                {item.label}
              </ContentLink>
            </div>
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
