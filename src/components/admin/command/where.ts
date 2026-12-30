import type { AdminLanguage, AdminMessageValues } from "@/lib/admin-i18n/locale";
import { sectionKind } from "@/lib/section-kinds";
import { hasBilingualHomepage, publishedPagePath } from "@/lib/site-languages";
import type { PageContent, WebsiteContent } from "@/lib/types";

/**
 * Where visitors read a detail like the telephone number. The answer comes from the published pages themselves, so it
 * is right for every design; when nothing is found, nothing is said.
 */
export type Places = {
  /** In the head of every page, or in the menu that opens from it. */
  head: boolean;
  menu: boolean;
  foot: boolean;
  /** Sections that show the detail on their own: they change with it. */
  sections: { pageId: string; title: string; sectionId: string }[];
  /** Pages where somebody has written it into a text; these stay as they are. */
  texts: string[];
};
type PublishedPage = {
  page: PageContent;
  head: string;
  menu: string;
  foot: string;
  sections: { id: string; text: string }[];
};

const PAGES = 12;
/** Lines, columns and links may split a value; without blanks it is found all the same. */
const plain = (text: string | null | undefined) => (text ?? "").replace(/\s+/g, "");
const textOf = (root: ParentNode, selector: string) =>
  [...root.querySelectorAll(selector)].map(element => plain(element.textContent)).join(" ");
/** Parts of the head that are closed until somebody opens the menu. */
const CLOSED = ["[inert]", "[hidden]", "dialog", "[popover]"].map(part => "body header " + part).join(", ");

/** The innermost element that shows the value. */
export function findOnPage(root: Element, value: string): Element | undefined {
  const wanted = plain(value);
  if (wanted.length < 4) return;
  let found: Element | undefined;
  for (const element of root.querySelectorAll("*")) {
    if (found && !found.contains(element)) break;
    if (plain(element.textContent).includes(wanted)) found = element;
  }
  return found;
}

let known: { at: string; pages: Promise<PublishedPage[]> } | undefined;
function publishedPages(content: WebsiteContent, at: string): Promise<PublishedPage[]> {
  if (known?.at === at) return known.pages;
  const bilingual = hasBilingualHomepage(content.pages);
  const likely = (page: PageContent) =>
    page.slug === "" ? 0 : page.sections.some(section => sectionKind(section.type) === "Kontakt") ? 1 : 2;
  const pages = Promise.all(
    [...content.pages]
      .sort((a, b) => likely(a) - likely(b))
      .slice(0, PAGES)
      .map(async (page): Promise<PublishedPage[]> => {
        try {
          const response = await fetch(publishedPagePath(page.slug, bilingual), { credentials: "omit" });
          if (!response.ok) return [];
          const root = new DOMParser().parseFromString(await response.text(), "text/html");
          const menu = textOf(root, CLOSED);
          for (const closed of root.querySelectorAll(CLOSED)) closed.remove();
          return [
            {
              page,
              menu,
              head: textOf(root, "body header"),
              foot: textOf(root, "body footer"),
              sections: [...root.querySelectorAll<HTMLElement>("main [data-section-id]")].map(element => ({
                id: element.dataset.sectionId ?? "",
                text: plain(element.textContent),
              })),
            },
          ];
        } catch {
          return [];
        }
      }),
  ).then(found => found.flat());
  known = { at, pages };
  return pages;
}

export async function placesOf(value: string, content: WebsiteContent, at: string): Promise<Places | undefined> {
  const wanted = plain(value);
  if (wanted.length < 4) return;
  const pages = await publishedPages(content, at);
  const places: Places = { head: false, menu: false, foot: false, sections: [], texts: [] };
  for (const { page, head, menu, foot, sections } of pages) {
    if (page.slug === "") {
      places.head = head.includes(wanted);
      places.menu = menu.includes(wanted);
      places.foot = foot.includes(wanted);
    }
    const shown = sections.filter(section => section.text.includes(wanted));
    const own = (id: string) => plain(JSON.stringify(page.sections.find(section => section.id === id) ?? ""));
    const written = plain(JSON.stringify(value)).slice(1, -1);
    const derived = shown.find(section => !own(section.id).includes(written));
    if (derived) places.sections.push({ pageId: page.id, title: page.title, sectionId: derived.id });
    if (shown.some(section => own(section.id).includes(written))) places.texts.push(page.title);
  }
  const { head, menu, foot, sections, texts } = places;
  return head || menu || foot || sections.length || texts.length ? places : undefined;
}

/** "Steht im Fuß jeder Seite und auf „Kontakt“." */
export function placesText(
  places: Places,
  language: AdminLanguage,
  t: (message: string, values?: AdminMessageValues) => string,
): string {
  const list = (names: string[]) =>
    new Intl.ListFormat(language === "en" ? "en-GB" : "de-DE", { type: "conjunction" }).format(names);
  const pages = (titles: string[]) =>
    titles.length > 3
      ? t("„{p1}“ und {p2} weiteren Seiten", { p1: titles[0], p2: titles.length - 1 })
      : list(titles.map(title => t("„{p1}“", { p1: title })));
  const shown = [
    places.menu && !places.head && t("im Menü"),
    places.head && places.foot
      ? t("im Kopf und im Fuß jeder Seite")
      : places.head
        ? t("im Kopf jeder Seite")
        : places.foot && t("im Fuß jeder Seite"),
    places.sections.length > 0 && t("auf {p1}", { p1: pages(places.sections.map(section => section.title)) }),
  ].filter(part => typeof part === "string");
  return [
    shown.length > 0 && t("Steht {p1}.", { p1: list(shown) }),
    places.texts.length > 0 &&
      t(
        places.texts.length > 1
          ? "Die Texte auf {p1} ändern sich nicht mit."
          : "Der Text auf {p1} ändert sich nicht mit.",
        { p1: pages(places.texts) },
      ),
  ]
    .filter(Boolean)
    .join(" ");
}
