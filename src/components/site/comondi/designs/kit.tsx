"use client";

import { useEffect, useId, useMemo, useRef, useState, type MouseEvent, type ReactNode, type RefObject } from "react";
import type { ContentItem, SectionContent, SiteConfig } from "@/lib/types";
import { factLines, magazineTopics, questionsHref } from "@/lib/comondi-sections";
import { ContentLink, EditableImage, EditableText } from "../../editable";
import { derivedFrom } from "../../derived";
import type { DesignPage, DesignSectionProps } from "./contract";

type Tag = "h1" | "h2" | "h3" | "h4" | "p" | "span" | "div";
export type TextKey = "heading" | "subheading" | "text" | "caption" | "quote" | "attribution";
export type ItemKey = "title" | "text" | "label" | "meta" | "email" | "phone";
export const pad = (value: number) => String(value).padStart(2, "0");

/**
 * The opening of the older designs shows a planet. A design with a scene of its own shows that scene instead, and any
 * other picture chosen in the CMS. The small pictures of the CMS ask for it through the image service, so its address
 * can stand encoded inside another one.
 */
export const ownPicture = <Picture extends { src: string }>(picture: Picture | undefined) =>
  picture?.src && !/(\/|%2F)comondi\1planet/i.test(picture.src) ? picture : undefined;

/**
 * Content of a section as editable parts, without any class of its own: the design decides markup and look. Every text,
 * picture and link goes through these helpers, so it can be changed on the canvas and in the fields of the CMS.
 */
export function useKit({
  section,
  editable,
  level,
  onChange,
}: Pick<DesignSectionProps, "section" | "editable" | "level" | "onChange">) {
  const c = section.content;
  const items = c.items || [];
  /** Heading levels below the section heading. */
  const sub: Tag = level === "h1" ? "h2" : "h3";
  const minor: Tag = level === "h1" ? "h3" : "h4";
  const update = <K extends keyof SectionContent>(key: K, value: SectionContent[K]) =>
    onChange?.({ ...section, content: { ...c, [key]: value } });
  const updateItem = <K extends keyof ContentItem>(index: number, key: K, value: ContentItem[K]) =>
    update(
      "items",
      items.map((entry, i) => (i === index ? { ...entry, [key]: value } : entry)),
    );
  /** Is there something to show? The canvas shows empty fields too, so they can be filled in. */
  const has = (key: keyof SectionContent) => editable || Boolean(c[key]);
  const text = (key: TextKey, as: Tag = "p", className = "") => (
    <EditableText
      value={c[key]}
      as={key === "heading" ? level : as}
      editable={editable}
      onChange={value => update(key, value)}
      className={className}
    />
  );
  const itemText = (entry: ContentItem, index: number, key: ItemKey, as: Tag = "p", className = "") => (
    <EditableText
      value={entry[key]}
      as={as}
      editable={editable}
      onChange={value => updateItem(index, key, value)}
      className={className}
    />
  );
  /** One line of details or tags. */
  const line = (
    entry: ContentItem,
    index: number,
    field: "details" | "tags",
    position: number,
    as: Tag = "span",
    className = "",
  ) => (
    <EditableText
      value={(entry[field] || [])[position]}
      as={as}
      editable={editable}
      className={className}
      onChange={value =>
        updateItem(
          index,
          field,
          (entry[field] || []).map((old, i) => (i === position ? value : old)),
        )
      }
    />
  );
  const list = (
    entry: ContentItem,
    index: number,
    className: string,
    field: "details" | "tags" = "details",
    mark?: ReactNode,
  ) =>
    entry[field]?.length ? (
      <ul className={className}>
        {entry[field].map((_, position) => (
          <li key={position}>
            {mark}
            {line(entry, index, field, position)}
          </li>
        ))}
      </ul>
    ) : null;
  const action = (kind: "primary" | "secondary", className: string, icon?: ReactNode, href?: string) => {
    const label = kind === "primary" ? "primaryLabel" : "secondaryLabel";
    const target = kind === "primary" ? "primaryHref" : "secondaryHref";
    if (!c[label] && !editable) return null;
    return (
      <ContentLink
        href={href ?? c[target]}
        editable={editable}
        editField={target}
        className={`${className} ${kind === "primary" ? "ws-button-primary" : "ws-text-button"}`}
      >
        <EditableText value={c[label]} as="span" editable={editable} onChange={value => update(label, value)} />
        {icon}
      </ContentLink>
    );
  };
  /** Link of an entry around any content. A card that is a link as a whole uses it for its title (::after covers it). */
  const itemLink = (entry: ContentItem, className: string, children: ReactNode) =>
    entry.href || editable ? (
      <ContentLink href={entry.href} editable={editable} editField="href" editItemId={entry.id} className={className}>
        {children}
      </ContentLink>
    ) : (
      <span className={className}>{children}</span>
    );
  const initials = (entry: ContentItem) => (
    <span aria-hidden="true" data-initials="">
      {entry.title
        .split(/\s+/)
        .slice(0, 2)
        .map(name => name[0])
        .join("")}
    </span>
  );
  /** Portrait or picture of an entry. Without one the website shows `fallback` (default: the initials). */
  const photo = (
    entry: ContentItem,
    index: number,
    className: string,
    sizes: string,
    fallback: ReactNode = initials(entry),
  ) =>
    entry.image || editable ? (
      <EditableImage
        image={entry.image}
        editable={editable}
        className={className}
        sizes={sizes}
        onChange={value => updateItem(index, "image", value)}
        fallback={editable ? fallback : undefined}
      />
    ) : fallback ? (
      <div className={className}>{fallback}</div>
    ) : null;
  const image = (className: string, sizes: string, priority = false, fallback?: ReactNode) =>
    c.image || editable ? (
      <EditableImage
        image={c.image}
        editable={editable}
        className={className}
        sizes={sizes}
        priority={priority}
        onChange={value => update("image", value)}
        fallback={editable ? fallback : undefined}
      />
    ) : (
      (fallback ?? null)
    );
  const mail = (entry: ContentItem, index: number, className: string, icon?: ReactNode) =>
    entry.email || editable ? (
      <ContentLink editable={editable} href={`mailto:${entry.email || ""}`} className={className}>
        {icon}
        {itemText(entry, index, "email", "span")}
      </ContentLink>
    ) : null;
  const phone = (entry: ContentItem, index: number, className: string, icon?: ReactNode) =>
    entry.phone || editable ? (
      <ContentLink editable={editable} href={`tel:${entry.phone?.replace(/[^+\d]/g, "") || ""}`} className={className}>
        {icon}
        {itemText(entry, index, "phone", "span")}
      </ContentLink>
    ) : null;
  return {
    c,
    items,
    sub,
    minor,
    has,
    update,
    updateItem,
    text,
    itemText,
    line,
    list,
    action,
    itemLink,
    photo,
    image,
    mail,
    phone,
  };
}
export type Kit = ReturnType<typeof useKit>;

/* ------------------------------------------------------------------ behaviour of single sections, without markup */

/** comondi-questions: marked questions travel into the message of the contact form. */
export function useQuestions({ section, editable }: DesignSectionProps) {
  const items = section.content.items || [];
  const [chosen, setChosen] = useState<string[]>([]);
  const selected = items.filter(entry => chosen.includes(entry.id)).map(entry => entry.title);
  return {
    isChosen: (id: string) => chosen.includes(id),
    toggle: (id: string) => setChosen(now => (now.includes(id) ? now.filter(entry => entry !== id) : [...now, id])),
    count: selected.length,
    href: editable ? section.content.primaryHref : questionsHref(section.content.primaryHref, selected),
    status: selected.length
      ? `${selected.length} ${selected.length === 1 ? "Frage" : "Fragen"} markiert – sie stehen gleich in eurer Nachricht.`
      : "",
  };
}

/** comondi-terms: entries with the same extra line form a column; renaming the column renames it for all of them. */
export function useTerms(kit: Kit) {
  const groups = useMemo(() => {
    const map = new Map<string, { entry: ContentItem; index: number }[]>();
    kit.items.forEach((entry, index) => {
      const name = entry.meta?.trim() || "";
      map.set(name, [...(map.get(name) || []), { entry, index }]);
    });
    return [...map.entries()].map(([name, entries]) => ({ name, entries }));
  }, [kit.items]);
  const rename = (from: string) => (to: string) =>
    kit.update(
      "items",
      kit.items.map(entry => ((entry.meta?.trim() || "") === from ? { ...entry, meta: to } : entry)),
    );
  return { groups, rename };
}

/** comondi-magazine: topic filter. */
export function useMagazine({ section, editable }: DesignSectionProps) {
  const items = section.content.items || [];
  const topics = magazineTopics(items);
  const [topic, setTopic] = useState<string>();
  const entries = items.map((entry, index) => ({ entry, index }));
  const visible = editable || !topic ? entries : entries.filter(({ entry }) => entry.meta?.trim() === topic);
  return {
    topics,
    topic,
    setTopic,
    visible,
    status: topic && !editable ? `${visible.length} ${visible.length === 1 ? "Beitrag" : "Beiträge"}: ${topic}` : "",
    /** Marks the filter on the canvas: its entries come from the articles. */
    source: derivedFrom(editable, "Themenfilter: Die Themen entstehen aus der Zeile über dem Titel der Beiträge."),
  };
}

/** comondi-article: facts, chapter anchors, current chapter and reading progress (written to --read on `root`). */
export function useArticle({ section, editable }: DesignSectionProps, root: RefObject<HTMLElement | null>) {
  const items = section.content.items || [];
  const prefix = section.anchor || section.id;
  const [active, setActive] = useState(0);
  useEffect(() => {
    const element = root.current;
    if (editable || !element) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const box = element.getBoundingClientRect();
      const total = Math.max(1, box.height - innerHeight * 0.55);
      element.style.setProperty("--read", Math.min(1, Math.max(0, -box.top / total)).toFixed(4));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    addEventListener("scroll", schedule, { passive: true });
    addEventListener("resize", schedule);
    const chapters = [...element.querySelectorAll<HTMLElement>("[data-chapter]")];
    const observer = new IntersectionObserver(
      entries => {
        const visible = entries
          .filter(entry => entry.isIntersecting)
          .map(entry => Number((entry.target as HTMLElement).dataset.chapter));
        if (visible.length) setActive(Math.min(...visible));
      },
      { rootMargin: "-25% 0px -60% 0px" },
    );
    chapters.forEach(chapter => observer.observe(chapter));
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", schedule);
      removeEventListener("resize", schedule);
      observer.disconnect();
    };
  }, [editable, items.length, root]);
  return {
    facts: factLines(section.content.quote),
    chapterId: (index: number) => `${prefix}-kapitel-${index + 1}`,
    active,
    tocSource: derivedFrom(editable, "Kapitelübersicht: Sie entsteht aus den Kapitelüberschriften dieses Beitrags."),
  };
}

/** comondi-faq: one open answer at a time; the canvas shows all of them. */
export function useFaq(editable: boolean) {
  const id = useId();
  const [open, setOpen] = useState<string>();
  return {
    isOpen: (entry: ContentItem) => editable || entry.id === open,
    toggle: (entry: ContentItem) => setOpen(now => (now === entry.id ? undefined : entry.id)),
    panelId: (index: number) => `${id}-faq-${index}`,
  };
}

/* ------------------------------------------------------------------ page frame, without markup */

export const contactSource = "E-Mail-Adresse und Anschrift kommen aus den Einstellungen „Kontakt & Öffnungszeiten“.";

/**
 * Phone menu as a dialog. The website opens it as a modal; in the CMS canvas a modal would cover the whole CMS, so
 * there it opens in place and closes with Escape or a tap beside it.
 */
export function useMenu(editable: boolean, desktopFrom: number) {
  const dialog = useRef<HTMLDialogElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const id = useId();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const menu = dialog.current;
    if (editable) {
      const closeOutside = (event: PointerEvent) => {
        const target = event.target as Node;
        if (!menu?.contains(target) && !toggle.current?.contains(target)) menu?.close();
      };
      const closeOnEscape = (event: KeyboardEvent) => {
        if (event.key === "Escape") menu?.close();
      };
      const layout = new ResizeObserver(() => {
        if (!toggle.current?.offsetWidth) menu?.close();
      });
      if (toggle.current) layout.observe(toggle.current);
      document.addEventListener("pointerdown", closeOutside, true);
      document.addEventListener("keydown", closeOnEscape);
      return () => {
        layout.disconnect();
        document.removeEventListener("pointerdown", closeOutside, true);
        document.removeEventListener("keydown", closeOnEscape);
      };
    }
    const viewport = matchMedia(`(min-width: ${desktopFrom}px)`);
    const closeOnDesktop = () => {
      if (viewport.matches) menu?.close();
    };
    const style = document.documentElement.style;
    const overflow = style.overflow;
    style.overflow = "hidden";
    viewport.addEventListener("change", closeOnDesktop);
    return () => {
      viewport.removeEventListener("change", closeOnDesktop);
      style.overflow = overflow;
    };
  }, [open, editable, desktopFrom]);
  const show = () => {
    const menu = dialog.current;
    if (!menu) return;
    if (menu.open) {
      if (editable) menu.close();
      return;
    }
    if (editable) menu.show();
    else menu.showModal();
    setOpen(true);
  };
  return {
    open,
    show,
    close: () => dialog.current?.close(),
    toggleProps: {
      ref: toggle,
      type: "button" as const,
      onClick: show,
      "aria-expanded": open,
      "aria-controls": id,
      "aria-haspopup": "dialog" as const,
      "aria-label": "Menü öffnen",
    },
    dialogProps: {
      ref: dialog,
      id,
      "aria-label": "Menü",
      onClose: () => setOpen(false),
      onClick: (event: MouseEvent<HTMLDialogElement>) => {
        const target = event.target as Element;
        const plain = event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
        if (target === event.currentTarget || (plain && target.closest("a[href]"))) event.currentTarget.close();
      },
    },
  };
}

/** Menu entries with their state for this page. */
export function menuLinks(site: SiteConfig, page: Pick<DesignPage, "slug">) {
  const path = `/${page.slug}`;
  return site.navigation.map(link => ({
    ...link,
    current: link.href === path ? ("page" as const) : undefined,
    parent: link.href !== "/" && path.startsWith(`${link.href}/`),
  }));
}
export function contactAction(site: SiteConfig) {
  return { href: site.footer?.ctaHref || "/kontakt", label: site.footer?.ctaLabel || "Kontakt" };
}

/** Everything the footer shows, from the settings „Navigation & Fußbereich“ and „Kontakt“. */
export function footerContent(site: SiteConfig, editable: boolean) {
  const footer = site.footer;
  return {
    brandText: footer?.brandText || site.tagline,
    links: footer?.columns.length ? footer.columns.flatMap(column => column.links) : site.navigation,
    legalLinks: footer?.legalLinks || [
      { label: "Impressum", href: "/impressum" },
      { label: "Datenschutz", href: "/datenschutz" },
    ],
    copyright: (footer?.copyright || "© {year} {name}")
      .replaceAll("{year}", String(new Date().getFullYear()))
      .replaceAll("{name}", site.legalName),
    showContact: footer?.showContact !== false,
    showAddress: footer?.showAddress !== false,
    showBackToTop: footer?.showBackToTop !== false,
    showConsent: !editable && site.consent.enabled && footer?.showCookieSettings !== false,
    note: site.footerText,
  };
}

/** Logo chosen in the CMS design area, or undefined for the drawn co:mondi mark of the design. */
export const customLogo = (site: SiteConfig) => (site.theme.logo?.url ? site.theme.logo : undefined);
