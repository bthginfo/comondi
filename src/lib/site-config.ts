import type { BlogConfig, FooterConfig, SiteConfig } from "./types";
export const defaultBlog: BlogConfig = {
  enabled: false,
  title: "Einblicke aus unserem Unternehmen.",
  description: "Hier finden Sie Neuigkeiten, Tipps und Einblicke in unsere Arbeit.",
  slug: "blog",
  layout: "cards",
  showInNavigation: false,
  navLabel: "Blog",
};
export function footerConfig(site: SiteConfig): FooterConfig {
  return (
    site.footer ?? {
      brandText: site.name,
      ctaLabel: "Kontakt aufnehmen",
      ctaHref: "/kontakt",
      addressHeading: "Besuchen Sie uns",
      contactHeading: "Wir sind erreichbar",
      navigationHeading: "Unser Unternehmen",
      copyright: "© {year} {name}",
      showAddress: true,
      showContact: true,
      showHours: true,
      showCookieSettings: true,
      showBackToTop: true,
      columns: [{ id: "unternehmen", title: "Unser Unternehmen", links: site.navigation }],
      legalLinks: [
        { label: "Impressum", href: "/impressum" },
        { label: "Datenschutz", href: "/datenschutz" },
      ],
    }
  );
}
export function copyrightText(site: SiteConfig, year = new Date().getFullYear()): string {
  return footerConfig(site).copyright.replaceAll("{year}", String(year)).replaceAll("{name}", site.name);
}
/** First letter or digit of the website's name, the large ornament of the Noir design. */
export function siteInitial(name: string): string {
  return name.match(/[\p{L}\p{N}]/u)?.[0].toLocaleUpperCase("de") ?? "&";
}
