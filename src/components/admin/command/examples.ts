import type { WebsiteContent } from "@/lib/types";
import type { TalkTask } from "./talk-model";

type Translate = (text: string, values?: Record<string, string | number>) => string;

const legal = /^(?:impressum|datenschutz|agb|widerruf|barrierefreiheit|legal|privacy|imprint|terms)/;
/** Sections whose entries are what somebody offers. */
const offers = /service|cards|bento|case-deck|focus-finder|pricing|project/;
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

/** What the website offers, in its own words. */
function offerings({ pages }: Pick<WebsiteContent, "pages">): string[] {
  const names = pages
    .flatMap(page => page.sections)
    .filter(section => section.visible !== false && offers.test(section.type))
    .flatMap(section => section.content.items ?? [])
    .map(item => oneLine(item.title ?? ""))
    .filter(title => title.length > 2 && title.length <= 40 && !/[?!:]$/.test(title));
  return [...new Set(names)];
}

/**
 * What one can ask right away, in the words of this website: its pages, what it offers, its newest post. Only questions
 * that find something here; `areas` are the parts of the workspace the assistant may read.
 */
export function examplesFor(
  task: TalkTask,
  content: Pick<WebsiteContent, "pages" | "posts" | "config">,
  areas: ReadonlySet<string>,
  t: Translate,
): string[] {
  const pages = content.pages.filter(page => page.slug && !legal.test(page.slug));
  const fullest = [...pages].sort((a, b) => b.sections.length - a.sections.length)[0];
  const [first, second] = offerings(content);
  const post = (content.posts ?? [])
    .filter(entry => entry.status === "published")
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))[0];
  const all: Record<TalkTask, (string | false | undefined)[]> = {
    ask: [
      areas.has("inquiries") && t("Welche neuen Anfragen sind eingegangen?"),
      areas.has("invoices") && t("Welche Rechnungen sind offen?"),
      areas.has("orders") && t("Welche Bestellungen sind eingegangen?"),
      fullest && t("Was steht auf „{p1}“?", { p1: fullest.title }),
      areas.has("analytics") && t("Wie oft wurde die Website zuletzt besucht?"),
      Boolean(content.config.phone) && t("Wo steht unsere Telefonnummer?"),
    ],
    page: [
      first && t("Eine Seite nur über „{p1}“, mit Ablauf und häufigen Fragen", { p1: first }),
      second && t("Eine Seite nur über „{p1}“, mit Ablauf und häufigen Fragen", { p1: second }),
      !pages.some(page => /karriere|jobs|stellen|career/.test(page.slug)) &&
        t("Eine Seite für Bewerbungen: wen wir suchen und wie es abläuft"),
      fullest && t("Häufige Fragen zu „{p1}“ auf einer eigenen Seite", { p1: fullest.title }),
    ],
    social: [
      post && t("Ein Post zum Beitrag „{p1}“", { p1: oneLine(post.title) }),
      first && t("„{p1}“ in drei Sätzen vorstellen", { p1: first }),
      fullest && t("Eine Einladung auf die Seite „{p1}“", { p1: fullest.title }),
      content.config.openingHours?.some(row => row.hours) && t("Unsere Öffnungszeiten"),
    ],
    ideas: [
      first && t("Beiträge rund um „{p1}“", { p1: first }),
      (second ?? first) && t("Fragen, die vor „{p1}“ oft gestellt werden", { p1: (second ?? first)! }),
      fullest && t("Bilder, die zur Seite „{p1}“ passen", { p1: fullest.title }),
    ],
    rewrite: [
      t("Kürzer und klarer"),
      t("Einfacher, ohne Fachwörter"),
      t("Persönlicher, wie im Gespräch"),
      t("Mit einem klaren nächsten Schritt am Ende"),
    ],
  };
  return all[task].filter((text): text is string => Boolean(text)).slice(0, 4);
}
