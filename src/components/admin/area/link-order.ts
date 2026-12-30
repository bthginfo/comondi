import type { FooterColumn, NavItem } from "@/lib/types";
import type { LinkSources } from "../link-sources";

/**
 * Links as one list to put in order: the menu, the legal links, or the columns at the lower end of the website, whose
 * headings stand in the same list as their links. Every link belongs to the heading above it.
 */
export type LinkGroup = FooterColumn;
export interface LinkRow {
  key: string;
  group: number;
  /** Position within its group; a heading has none. */
  link?: number;
}
export interface LinkShape {
  /** Whether the groups have headings of their own in the list. */
  headings?: boolean;
  /** Groups whose links are folded away. */
  closed?: ReadonlySet<string>;
}

export function linkRows(
  groups: readonly LinkGroup[],
  keyOf: (link: NavItem) => string,
  { headings, closed }: LinkShape = {},
): LinkRow[] {
  return groups.flatMap((group, index) => [
    ...(headings ? [{ key: group.id, group: index }] : []),
    ...(headings && closed?.has(group.id)
      ? []
      : group.links.map((link, position) => ({ key: keyOf(link), group: index, link: position }))),
  ]);
}

const without = <Entry>(list: readonly Entry[], index: number) => list.filter((_, position) => position !== index);
export const insertedAt = <Entry>(list: readonly Entry[], index: number, entry: Entry) => [
  ...list.slice(0, index),
  entry,
  ...list.slice(index),
];

/**
 * The groups after a row went to another place of the visible list. `to` counts without the row itself. A link joins
 * the heading it lands below; a heading takes its links along and passes whole groups. `step` is the direction of a
 * single step by key or menu, which a heading takes over all links of its neighbour at once.
 */
export function movedLinks(
  groups: readonly LinkGroup[],
  rows: readonly LinkRow[],
  key: string,
  to: number,
  { headings, closed }: LinkShape = {},
  step?: 1 | -1,
): LinkGroup[] {
  const row = rows.find(entry => entry.key === key);
  if (!row) return [...groups];
  const above = rows.filter(entry => entry.key !== key).slice(0, Math.max(0, to));
  if (row.link === undefined) {
    const place = step ? row.group + step : above.filter(entry => entry.link === undefined).length;
    if (place < 0 || place >= groups.length) return [...groups];
    return insertedAt(without(groups, row.group), place, groups[row.group]);
  }
  const link = groups[row.group].links[row.link];
  const heading = above.findLast(entry => entry.link === undefined);
  const target = headings ? (heading?.group ?? 0) : row.group;
  const position = closed?.has(groups[target].id)
    ? groups[target].links.length
    : above.filter(entry => entry.link !== undefined && entry.group === target).length;
  return groups.map((group, index) => {
    const links = index === row.group ? without(group.links, row.link!) : group.links;
    if (index === target) return { ...group, links: insertedAt(links, position, link) };
    return links === group.links ? group : { ...group, links };
  });
}

/* ---------- Where a link leads, in words ---------- */

type Translate = (text: string, values?: Record<string, string | number>) => string;
const plain = (path: string) => path.replace(/\/$/, "");
const decoded = (text: string) => {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
};
const clean = (text: string) => text.replace(/\u00ad/g, "").trim();

/** "Seite Leistungen", "Abschnitt Preise", "anna@…", "beispiel.de/karte"; nothing for a link without a target. */
export function linkTarget(
  href: string,
  { pages }: Pick<LinkSources, "pages">,
  t: Translate,
): { text: string; warning?: string } | undefined {
  if (!href || href === "#") return;
  if (href.startsWith("mailto:")) return { text: t("E-Mail an {p1}", { p1: decoded(href.slice(7).split("?")[0]) }) };
  if (href.startsWith("tel:")) return { text: t("Anruf {p1}", { p1: href.slice(4) }) };
  const [path, anchor = ""] = href.split("#", 2);
  const page = path ? pages.find(entry => plain(entry.href) === plain(path)) : undefined;
  if (anchor) {
    const sections = page ? page.sections : pages.flatMap(entry => entry.sections);
    const section = sections.find(entry => (entry.anchor || entry.id) === anchor);
    const name = section ? clean(section.content.heading) || section.name : decoded(anchor);
    return { text: t("Abschnitt {p1}", { p1: name }), warning: page?.warning };
  }
  if (page) return { text: t("Seite {p1}", { p1: clean(page.title) }), warning: page.warning };
  try {
    const url = new URL(href);
    return { text: url.host + decoded(plain(url.pathname)) };
  } catch {
    return { text: decoded(href) };
  }
}

/** The name a new link gets from its target: the title of the page, the heading of the section, the address. */
export function linkName(href: string, { pages }: Pick<LinkSources, "pages">) {
  const [path, anchor = ""] = href.split("#", 2);
  const page = path.startsWith("/") ? pages.find(entry => plain(entry.href) === plain(path)) : undefined;
  if (anchor) {
    const section = (page ? page.sections : pages.flatMap(entry => entry.sections)).find(
      entry => (entry.anchor || entry.id) === anchor,
    );
    return section ? clean(section.content.heading) || section.name : "";
  }
  if (page) return clean(page.title);
  if (href.startsWith("mailto:")) return decoded(href.slice(7).split("?")[0]);
  if (href.startsWith("tel:")) return href.slice(4);
  try {
    return new URL(href).host.replace(/^www\./, "");
  } catch {
    return "";
  }
}
