import type { DerivedSettings } from "@/components/site/derived";
import { equal } from "@/lib/publication-changes";
import { sectionKind } from "@/lib/section-kinds";
import type { ContentItem, PageContent, Section } from "@/lib/types";
import type { AdminTranslator } from "@/lib/admin-i18n/locale";

/**
 * What can be selected on the page, and where it stands. The page itself says what a place is (data-section-id,
 * data-item-id, the editable fields); a field is found again by its place among the fields of its section, so the same
 * address leads to the same field in the picture of the computer and of the phone.
 */
export type LinkField = "primaryHref" | "secondaryHref" | "href";
export type TextRole = "heading" | "body" | "label";
export type FieldTarget = {
  kind: "text" | "image" | "icon";
  sectionId: string;
  itemId?: string;
  index: number;
  role?: TextRole;
  /** The text is the label of a link or button. */
  link?: { field: LinkField; itemId?: string };
};
export type ItemTarget = { kind: "item"; sectionId: string; itemId: string; index: number };
export type SectionTarget = { kind: "section"; sectionId: string };
/** Header and footer come from the settings, some parts of sections are derived from other content. */
export type ChromeTarget = { kind: "header" } | { kind: "footer" };
export type SourceTarget = {
  kind: "source";
  sectionId?: string;
  index: number;
  label: string;
  source?: string;
  settings?: DerivedSettings;
};
export type CanvasTarget = FieldTarget | ItemTarget | SectionTarget | ChromeTarget | SourceTarget;

export const sectionOf = (target?: CanvasTarget) => (target && "sectionId" in target ? target.sectionId : undefined);
export const itemOf = (target?: CanvasTarget) => (target && "itemId" in target ? target.itemId : undefined);

const FIELDS: Record<FieldTarget["kind"], string> = {
  text: '[contenteditable="true"]',
  image: "[data-canvas-image]",
  icon: "[data-icon-item-id][data-icon-section-id]",
};
const SOURCE = "[data-cms-source]";
const HEADER = "header, nav, dialog[data-site-menu]";

/** Lists of posts and entrances have entries of their own rules: they are edited in the settings, not moved here. */
const FEEDS = new Set(["blog-cards", "blog-editorial", "blog-list"]);
const ENTRANCES = new Set(["hero", "editorial-hero", "cinematic-hero", "noir-hero", "navy-hero"]);
export const hasOwnEntries = (section: Section) => !FEEDS.has(section.type) && !ENTRANCES.has(section.type);

export const sectionElement = (page: ParentNode, id: string) =>
  page.querySelector<HTMLElement>(`[data-section-id="${CSS.escape(id)}"]`);

const visible = (element: HTMLElement) => element.offsetWidth > 0 || element.offsetHeight > 0;
const fieldsIn = (section: Element, kind: FieldTarget["kind"]) => [
  ...section.querySelectorAll<HTMLElement>(FIELDS[kind]),
];
const entriesIn = (section: Element, id: string) => [
  ...section.querySelectorAll<HTMLElement>(`[data-item-id="${CSS.escape(id)}"]`),
];

export function targetElement(page: HTMLElement, target: CanvasTarget): HTMLElement | null {
  if (target.kind === "header" || target.kind === "footer") {
    const site = page.querySelector(".ws-site");
    const parts = [...(site?.querySelectorAll<HTMLElement>(target.kind === "footer" ? "footer" : "header") ?? [])];
    return parts.find(part => !part.closest("[data-section-id]") && visible(part)) ?? null;
  }
  const scope = target.sectionId ? sectionElement(page, target.sectionId) : page;
  if (!scope) return null;
  if (target.kind === "section") return scope as HTMLElement;
  if (target.kind === "source") return scope.querySelectorAll<HTMLElement>(SOURCE)[target.index] ?? null;
  if (target.kind === "item") {
    const entries = entriesIn(scope, target.itemId);
    const chosen = entries[target.index];
    return chosen && visible(chosen)
      ? chosen
      : (entries.find(entry => !(entry instanceof HTMLButtonElement) && visible(entry)) ?? entries[0] ?? null);
  }
  return fieldsIn(scope, target.kind)[target.index] ?? null;
}

const itemIdOf = (element: Element, section: Section) => {
  const id =
    element.closest<HTMLElement>("[data-item-id]")?.dataset.itemId ??
    element.closest<HTMLElement>("[data-canvas-link-item]")?.dataset.canvasLinkItem;
  return section.content.items?.some(item => item.id === id) ? id : undefined;
};

const covers = (element: Element) => {
  const { backgroundColor, visibility } = getComputedStyle(element);
  const alpha = /^rgba?\(.*[,/]\s*([\d.]+)\s*\)$/.exec(backgroundColor)?.[1];
  if (visibility === "hidden" || backgroundColor === "transparent") return false;
  return backgroundColor.startsWith("rgba") || backgroundColor.includes("/") ? Number(alpha) > 0.6 : true;
};

/** A picture that lies below text or a soft gradient is meant as well when someone points at a free spot of it. */
function pictureBelow(section: HTMLElement, point?: { x: number; y: number }) {
  if (!point) return null;
  for (const element of section.ownerDocument.elementsFromPoint(point.x, point.y)) {
    if (!section.contains(element) || element === section) return null;
    const picture = element.closest<HTMLElement>(FIELDS.image);
    if (picture) return picture;
    if (covers(element)) return null;
  }
  return null;
}

/** The most specific thing at a place of the page: a text, picture or symbol, then an entry, then the section. */
export function targetAt(
  page: HTMLElement,
  element: Element,
  sections: readonly Section[],
  point?: { x: number; y: number },
): CanvasTarget | undefined {
  const holder = element.closest<HTMLElement>("[data-section-id]");
  const section =
    holder && page.contains(holder) ? sections.find(entry => entry.id === holder.dataset.sectionId) : null;
  if (!holder || !section) {
    const source = element.closest<HTMLElement>(SOURCE);
    if (source) return sourceTarget(page, source);
    if (element.closest(".ws-site footer")) return { kind: "footer" };
    if (element.closest(".ws-site")?.contains(element.closest(HEADER))) return { kind: "header" };
    return undefined;
  }
  const sectionId = section.id;
  const field = (kind: FieldTarget["kind"], found: HTMLElement): FieldTarget => {
    const target: FieldTarget = { kind, sectionId, index: fieldsIn(holder, kind).indexOf(found) };
    const itemId = kind === "icon" ? found.dataset.iconItemId : itemIdOf(found, section);
    if (itemId) target.itemId = itemId;
    if (kind !== "text") return target;
    const link = found.closest<HTMLElement>("[data-canvas-link]");
    if (link && holder.contains(link)) {
      target.role = "label";
      target.link = { field: link.dataset.canvasLink as LinkField, itemId: link.dataset.canvasLinkItem ?? itemId };
    } else if (found.matches('h1, h2, h3, h4, [data-cms-role="heading"]')) target.role = "heading";
    else target.role = "body";
    return target;
  };
  for (const kind of ["text", "icon", "image"] as const) {
    const found = element.closest<HTMLElement>(FIELDS[kind]);
    if (found && holder.contains(found)) return field(kind, found);
  }
  // The padding of a button belongs to the button.
  const label = element.closest<HTMLElement>("[data-canvas-link]")?.querySelector<HTMLElement>(FIELDS.text);
  if (label) return field("text", label);
  const source = element.closest<HTMLElement>(SOURCE);
  if (source && holder.contains(source)) return sourceTarget(holder, source, sectionId);
  const below = pictureBelow(holder, point);
  if (below) return field("image", below);
  const itemId = itemIdOf(element, section);
  if (itemId && hasOwnEntries(section)) {
    const entry = element.closest<HTMLElement>("[data-item-id]");
    return {
      kind: "item",
      sectionId,
      itemId,
      index: entry ? Math.max(0, entriesIn(holder, itemId).indexOf(entry)) : 0,
    };
  }
  return { kind: "section", sectionId };
}

function sourceTarget(scope: Element, element: HTMLElement, sectionId?: string): SourceTarget {
  const settings = element.dataset.cmsSourceSettings;
  return {
    kind: "source",
    sectionId,
    index: [...scope.querySelectorAll(SOURCE)].indexOf(element),
    label: element.dataset.cmsSource ?? "",
    source: element.dataset.cmsSourceSection,
    settings: settings === "contact" || settings === "navigation" ? settings : undefined,
  };
}

export const sameTarget = (a?: CanvasTarget, b?: CanvasTarget) => equal(a, b);

/** One level up: text → entry → section → nothing. */
export function parentTarget(target: CanvasTarget | undefined, section?: Section): CanvasTarget | undefined {
  if (!target || !("sectionId" in target) || !target.sectionId || target.kind === "section") return undefined;
  const itemId = itemOf(target);
  if (itemId && target.kind !== "item" && section && hasOwnEntries(section))
    return { kind: "item", sectionId: target.sectionId, itemId, index: 0 };
  return { kind: "section", sectionId: target.sectionId };
}

/** A target survives a change of the content only while its section and entry are still there. */
export function targetOnPage(target: CanvasTarget | undefined, page: PageContent | undefined) {
  if (!target) return undefined;
  if (target.kind === "header" || target.kind === "footer" || (target.kind === "source" && !target.sectionId))
    return target;
  const section = page?.sections.find(entry => entry.id === sectionOf(target));
  if (!section) return undefined;
  const itemId = itemOf(target);
  if (itemId && !section.content.items?.some(item => item.id === itemId))
    return { kind: "section", sectionId: section.id } satisfies CanvasTarget;
  return target;
}

export const entryName = (item: ContentItem | undefined, t: AdminTranslator) =>
  item?.title?.trim() || item?.text?.trim().slice(0, 40) || t("Eintrag");

export function targetName(target: CanvasTarget, section: Section | undefined, t: AdminTranslator): string {
  switch (target.kind) {
    case "header":
      return t("Kopfbereich");
    case "footer":
      return t("Fußbereich");
    case "source":
      return t("Automatischer Inhalt");
    case "section":
      return t(section ? sectionKind(section.type) : "Abschnitt");
    case "item":
      return entryName(
        section?.content.items?.find(item => item.id === target.itemId),
        t,
      );
    case "image":
      return t("Bild");
    case "icon":
      return t("Symbol");
    default:
      return target.role === "heading"
        ? t("Überschrift")
        : target.role === "label"
          ? target.link?.field === "primaryHref"
            ? t("Knopf")
            : t("Link")
          : t("Text");
  }
}
