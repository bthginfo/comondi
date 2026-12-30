"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { CSSProperties, ReactNode } from "react";
import { languageForSlug } from "@/lib/site-languages";
import { DESIGN_FACES } from "@/lib/design-typefaces";
import type { SystemLook, SystemSite } from "@/lib/system-look";
import { DocumentLanguage } from "./document-language";
import styles from "./system-page.module.css";

/** Colours and type for a page that knows nothing about its website (first start, broken database). */
const plain: SystemLook = { design: 1, ground: "#ffffff", text: "#141416", mark: "#141416", small: "#141416" };

/** The language comes from the address, not from request headers, so the pages stay static. */
export const useAddressLanguage = () => languageForSlug((usePathname() ?? "").slice(1));

/**
 * Pages without content of their own: "not found" and "could not be loaded". They stand on the colours, typefaces and
 * the first picture of the website and end in a way forward instead of a code. The browser loads this file with every
 * page (Next.js keeps the not-found page ready), so the colours are worked out on the server.
 */
function SystemPage({
  look = plain,
  name,
  logo,
  email,
  picture,
  title,
  home = "/",
  children,
}: Partial<Omit<SystemSite, "links">> & { title: string; home?: string; children: ReactNode }) {
  const language = useAddressLanguage();
  const colours = {
    "--ground": look.ground,
    "--text": look.text,
    "--mark": look.mark,
    "--small": look.small,
    ...(look.body ? { "--face": look.body } : {}),
    ...(look.display ? { "--display": look.display } : {}),
  } as CSSProperties;
  return (
    <div
      className={styles.page}
      data-design={look.design}
      data-picture={picture ? (picture.cutout ? "cutout" : "photo") : undefined}
      lang={language}
      style={colours}
    >
      {language === "en" && <DocumentLanguage lang="en" />}
      {DESIGN_FACES[look.design] && <style>{DESIGN_FACES[look.design]}</style>}
      <header className={styles.bar}>
        {name && (
          <Link href={home} className={styles.brand}>
            {logo && <img src={logo} alt="" />}
            <span>{name}</span>
          </Link>
        )}
        {email && (
          <a href={`mailto:${email}`} className={styles.mail}>
            {email}
          </a>
        )}
      </header>
      <main className={styles.words}>
        <h1 className={styles.title}>{title}</h1>
        {children}
      </main>
      {picture && (
        <img
          className={styles.picture}
          src={picture.src}
          srcSet={picture.srcSet}
          sizes="(max-width: 800px) 100vw, 50vw"
          width={picture.width}
          height={picture.height}
          alt=""
          style={{ objectPosition: picture.position }}
        />
      )}
    </div>
  );
}

export function NotFoundPage({ site }: { site?: SystemSite }) {
  const language = useAddressLanguage();
  const english = language === "en";
  // Only a website with English texts has an English home page to go to.
  const home = english && site?.links.en ? "/en" : "/";
  const links = [
    { label: english ? "Home page" : "Startseite", href: home },
    ...((english ? (site?.links.en ?? site?.links.de) : site?.links.de) ?? []),
  ];
  return (
    <SystemPage
      {...site}
      home={home}
      title={english ? "This page doesn’t exist. These do." : "Diese Seite gibt es nicht, diese schon."}
    >
      <nav className={styles.list} aria-label={english ? "Pages of this website" : "Seiten dieser Website"}>
        <ul>
          {links.map(link => (
            <li key={link.href}>
              <Link href={link.href}>{link.label}</Link>
            </li>
          ))}
        </ul>
      </nav>
    </SystemPage>
  );
}

/**
 * The page that failed is still in the document while its replacement is drawn: its colours, typefaces and name carry
 * over. A page that already failed on the server leaves nothing to read; then the plain look stands in.
 */
export function lookOfFailedPage(): Pick<SystemSite, "look" | "name"> | undefined {
  const page = typeof document === "undefined" ? null : document.querySelector<HTMLElement>("[data-design-version]");
  if (!page) return undefined;
  const drawn = getComputedStyle(page);
  const value = (name: string) => drawn.getPropertyValue(name).trim();
  const { backgroundColor, color } = drawn;
  return {
    name: page.dataset.siteName ?? "",
    look: {
      design: Number(page.dataset.designVersion) as SystemLook["design"],
      ground: /rgba\(.*, 0\)|transparent/.test(backgroundColor) ? value("--ws-paper") : backgroundColor,
      text: color,
      mark: color,
      small: color,
      body: value("--font-body") || undefined,
      display: value("--ws-display") || undefined,
    },
  };
}

export function FailedPage({ site, onRetry }: { site?: Pick<SystemSite, "look" | "name">; onRetry: () => void }) {
  const english = useAddressLanguage() === "en";
  return (
    <SystemPage {...site} title={english ? "This page isn’t loading right now." : "Diese Seite lädt gerade nicht."}>
      <div className={styles.actions}>
        <button type="button" onClick={onRetry}>
          {english ? "Load again" : "Noch einmal laden"}
        </button>
        <Link href="/">{english ? "Home page" : "Zur Startseite"}</Link>
      </div>
    </SystemPage>
  );
}
