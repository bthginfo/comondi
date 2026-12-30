import { copyrightText, footerConfig } from "@/lib/site-config";
import type { SiteConfig, SiteLanguage } from "@/lib/types";

/** The two ends every page of the website has. */
export type FramePart = "menu" | "footer";

/** A field of the settings and what it says on the website; `loose` texts stand inside a longer one. */
export interface Place {
  field: string;
  texts: string[];
  loose?: boolean;
  selector?: string;
}

export const menuField = (index: number) => `menu-${index}`;
export const columnField = (group: number, link?: number) =>
  link === undefined ? `column-${group}` : `column-${group}-${link}`;
export const legalField = (index: number) => `legal-${index}`;
/** Fields of the settings that stand on the website's ends but belong to another subject. */
export const elsewhere: Record<string, readonly ["general", string]> = {
  "site-name": ["general", "name"],
  "site-tagline": ["general", "tagline"],
  "site-legal-name": ["general", "legal-name"],
};

/** Everything at one end of the website that can be set, in the order it is looked for. */
export function framePlaces(site: SiteConfig, part: FramePart, language: SiteLanguage): Place[] {
  if (part === "menu")
    return [
      ...site.navigation.map((link, index) => ({ field: menuField(index), texts: [link.label] })),
      { field: "site-name", texts: [site.name] },
      { field: language === "en" ? "footer-tagline" : "site-tagline", texts: [site.tagline] },
    ];
  const footer = footerConfig(site);
  return [
    { field: "footer-copyright", texts: [copyrightText(site)] },
    { field: "footer-brand", texts: [footer.brandText] },
    { field: "footer-cta", texts: [footer.ctaLabel] },
    { field: "footer-text", texts: [site.footerText] },
    { field: "site-legal-name", texts: [site.legalName] },
    { field: language === "en" ? "footer-tagline" : "site-tagline", texts: [site.tagline] },
    { field: "footer-address", texts: [footer.addressHeading] },
    { field: "footer-address", texts: [site.address, site.city], loose: true },
    { field: "footer-contact", texts: [footer.contactHeading, site.phone, site.email] },
    { field: "footer-hours", texts: site.openingHours.flatMap(entry => [entry.day, entry.hours]) },
    { field: "footer-columns", texts: [footer.navigationHeading] },
    ...footer.columns.flatMap((column, group) => [
      { field: columnField(group), texts: [column.title] },
      ...column.links.map((link, index) => ({ field: columnField(group, index), texts: [link.label] })),
    ]),
    ...footer.legalLinks.map((link, index) => ({ field: legalField(index), texts: [link.label] })),
    { field: "footer-cookies", texts: ["Cookie-Einstellungen", "Cookie settings"] },
    { field: "footer-top", texts: [], selector: '[href="#hauptinhalt"], [href="#top"]' },
  ];
}

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}
const normal = (text: string | null) =>
  (text ?? "")
    .replace(/\u00ad/g, "")
    .replace(/\s+/g, " ")
    .trim();
const shown = (element: Element) => {
  const { width, height } = element.getBoundingClientRect();
  return width > 0 && height > 0 && element.checkVisibility({ visibilityProperty: true });
};

/**
 * Finds the places in the picture of a page by what they say: the designs build their header and footer differently,
 * the words are the same. Each element belongs to one field, equal words to the fields in their order.
 */
export function locatePlaces(root: Element, places: readonly Place[]): { field: string; box: Box }[] {
  const elements = [...root.querySelectorAll<HTMLElement>("*")].filter(
    element => element instanceof HTMLElement && shown(element),
  );
  const said = new Map(elements.map(element => [element, normal(element.textContent)]));
  const taken = new Set<HTMLElement>();
  const boxes = new Map<string, Box>();
  const add = (field: string, element: Element) => {
    const { left, top, width, height } = element.getBoundingClientRect();
    const known = boxes.get(field);
    if (!known) return void boxes.set(field, { left, top, width, height });
    const right = Math.max(known.left + known.width, left + width);
    const bottom = Math.max(known.top + known.height, top + height);
    known.left = Math.min(known.left, left);
    known.top = Math.min(known.top, top);
    known.width = right - known.left;
    known.height = bottom - known.top;
  };
  for (const { field, texts, loose, selector } of places) {
    for (const text of texts) {
      const wanted = normal(text);
      if (!wanted) continue;
      const fitting = elements.filter(
        element => !taken.has(element) && (loose ? said.get(element)!.includes(wanted) : said.get(element) === wanted),
      );
      // The innermost of the elements that say it, but the whole link when it says nothing else.
      const inner = fitting.find(element => !fitting.some(other => other !== element && element.contains(other)));
      if (!inner) continue;
      taken.add(inner);
      const link = inner.closest<HTMLElement>("[data-content-link], a, button");
      add(field, link && root.contains(link) && said.get(link) === wanted ? link : inner);
    }
    const element = selector && root.querySelector(selector);
    if (element && shown(element)) add(field, element);
  }
  return [...boxes].map(([field, box]) => ({ field, box }));
}

/** The place under a point: the smallest one, with a little room around it for small pictures. */
export function placeAt(places: readonly { field: string; box: Box }[], x: number, y: number, room = 4) {
  return places
    .filter(
      ({ box }) =>
        x >= box.left - room &&
        x <= box.left + box.width + room &&
        y >= box.top - room &&
        y <= box.top + box.height + room,
    )
    .sort((a, b) => a.box.width * a.box.height - b.box.width * b.box.height)[0];
}
