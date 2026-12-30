"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import type { ContentItem, ImageValue } from "@/lib/types";
import { ContentLink } from "../../editable";
import { useGalleryLightbox } from "../../gallery-lightbox";
import { useSiteLanguage } from "../../site-language";
import { useBindings } from "../kit/bindings";
import { MorphSource } from "../kit/morph";
import { SectionShell } from "../kit/shell";
import type { VariantSectionProps } from "../types";
import { fitRows } from "./fit";
import { surface } from "./surface";
import styles from "./directory.module.css";

const ratioOf = (image?: ImageValue) =>
  image?.width && image.height ? Math.min(2.2, Math.max(0.6, image.width / image.height)) : 1.5;

/**
 * The directory: one giant line per entry, the picture stands still in the middle of the screen. The line that passes
 * the middle becomes the active one: it turns to the brand colour, grows wide and cuts across the picture. A mouse, a
 * tap and the keyboard choose a line as well. The first picture is part of the page from the start; without a script
 * all pictures stand in a grid above the lines, with reduced motion lines and pictures change without moving.
 */
export function DirectoryList(props: VariantSectionProps) {
  const { section, editable } = props;
  const b = useBindings(props);
  const { say } = useSiteLanguage();
  const kinds = useMemo(
    () => [...new Set(b.items.map(item => item.meta?.trim()).filter((kind): kind is string => Boolean(kind)))],
    [b.items],
  );
  const [picked, setPicked] = useState<string>();
  /** The filterable index offers its kinds of work; the CMS always shows every entry. */
  const filters = section.type === "project-index" && !editable && kinds.length > 1 && b.items.length > 4;
  const kind = filters && picked && kinds.includes(picked) ? picked : undefined;
  const items = kind ? b.items.filter(item => item.meta?.trim() === kind) : b.items;
  const list = useRef<HTMLDivElement>(null);
  const plate = useRef<HTMLDivElement>(null);
  /** Who chose the active line. The mouse gives it back as soon as the page scrolls, the keyboard when it moves on. */
  const held = useRef<"mouse" | "focus" | null>(null);
  const [active, setActive] = useState(0);
  const chosen = Math.min(active, Math.max(0, items.length - 1));
  const titles = items.map(item => item.title).join("\n\n");
  const fit = useMemo(() => fitRows(titles.split("\n\n")), [titles]);
  const pictures = items.some(item => item.image?.src) || Boolean(editable);
  // Entries without a page of their own open their picture in the gallery.
  const gallery = items.flatMap(item => (item.image?.src && !item.href ? [item.image] : []));
  const { openImage, lightbox } = useGalleryLightbox(gallery);
  const heads = useCallback(() => [...(list.current?.querySelectorAll<HTMLElement>("[data-row-title]") ?? [])], []);
  /** Where the active line belongs: on the middle of the picture, on phones on its lower edge. */
  const place = useCallback(() => {
    const stage = plate.current;
    if (!stage) return window.innerHeight / 2;
    const box = stage.getBoundingClientRect();
    return box.top + box.height * (Number(getComputedStyle(stage).getPropertyValue("--focus")) || 0.5);
  }, []);
  const nearest = useCallback(() => {
    const line = place();
    let best = 0;
    let distance = Infinity;
    heads().forEach((head, index) => {
      const box = head.getBoundingClientRect();
      const away = Math.abs(box.top + box.height / 2 - line);
      if (away < distance) [best, distance] = [index, away];
    });
    return best;
  }, [heads, place]);
  /** The directory comes close: from now on its pictures are fetched, those next to the active line first. */
  const [close, setClose] = useState(false);
  useEffect(() => {
    // A browser waits with lazy pictures that a clip hides. The next lines need theirs before they become active.
    if (!close) return;
    const frames = plate.current?.children ?? [];
    for (let index = Math.max(0, chosen - 1); index <= Math.min(frames.length - 1, chosen + 3); index++)
      for (const picture of frames[index].querySelectorAll("img")) picture.loading = "eager";
  }, [close, chosen]);
  useEffect(() => {
    const root = list.current;
    if (!root) return;
    let frame = 0;
    let near = false;
    const update = () => {
      frame = 0;
      if (near && held.current === null) setActive(nearest());
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const scrolled = () => {
      if (held.current === "mouse") held.current = null;
      request();
    };
    const release = () => {
      held.current = null;
    };
    const visible = new IntersectionObserver(([entry]) => {
      near = entry.isIntersecting;
      request();
    });
    visible.observe(root);
    const ahead = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setClose(true);
      },
      { rootMargin: "90% 0px" },
    );
    ahead.observe(root);
    // Capture: the CMS canvas scrolls inside its own element, and scroll events do not bubble.
    document.addEventListener("scroll", scrolled, { capture: true, passive: true });
    window.addEventListener("wheel", release, { passive: true });
    window.addEventListener("touchmove", release, { passive: true });
    return () => {
      if (frame) cancelAnimationFrame(frame);
      visible.disconnect();
      ahead.disconnect();
      document.removeEventListener("scroll", scrolled, { capture: true });
      window.removeEventListener("wheel", release);
      window.removeEventListener("touchmove", release);
    };
  }, [nearest]);
  const hold = (index: number, by: "mouse" | "focus") => {
    held.current = by;
    setActive(index);
  };
  /** The mouse left the directory: the line in the middle counts again. */
  const leave = (event: PointerEvent) => {
    if (event.pointerType !== "mouse" || held.current !== "mouse") return;
    held.current = null;
    setActive(nearest());
  };
  /** Keyboard: the focused line moves to its place on the picture. */
  const bring = (index: number) => {
    const head = heads()[index];
    const stage = plate.current;
    if (!head) return;
    const box = head.getBoundingClientRect();
    const style = stage && getComputedStyle(stage);
    const line = style
      ? (parseFloat(style.top) || 0) + stage.offsetHeight * (Number(style.getPropertyValue("--focus")) || 0.5)
      : window.innerHeight / 2;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollBy({ top: box.top + box.height / 2 - line, behavior: still ? "instant" : "smooth" });
  };
  const onFocus = (index: number) => (event: FocusEvent<HTMLElement>) => {
    if (editable || !event.target.matches(":focus-visible")) return;
    hold(index, "focus");
    bring(index);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    if (editable || event.altKey || event.ctrlKey || event.metaKey) return;
    const rows = [...event.currentTarget.querySelectorAll<HTMLElement>("[data-row] > div > button, [data-row] > a")];
    const at = rows.findIndex(row => row === document.activeElement);
    const to = {
      ArrowDown: at + 1,
      ArrowRight: at + 1,
      ArrowUp: at - 1,
      ArrowLeft: at - 1,
      Home: 0,
      End: rows.length - 1,
    }[event.key];
    if (at < 0 || to === undefined) return;
    event.preventDefault();
    rows[Math.max(0, Math.min(rows.length - 1, to))]?.focus({ preventScroll: true });
  };
  /** A click on the picture opens the active line. */
  const open = () => {
    const rows = list.current?.querySelectorAll("[data-row]");
    rows?.item(chosen)?.querySelector<HTMLElement>("a, button")?.click();
  };
  const pointer = (index: number) =>
    editable
      ? { onClick: () => hold(index, "mouse"), onFocusCapture: () => hold(index, "mouse") }
      : {
          // Only a hand on the mouse chooses. A page that scrolls below a resting pointer reports no movement.
          onPointerMove: (event: PointerEvent) => {
            if (event.pointerType === "mouse" && (event.movementX || event.movementY)) hold(index, "mouse");
          },
          // A tap shows the picture of the line, its page then opens out of it.
          onClickCapture: () => hold(index, "mouse"),
        };
  const row = (item: ContentItem, index: number, children: ReactNode) => {
    if (item.href || editable)
      return (
        <ContentLink
          href={item.href}
          editField="href"
          editItemId={item.id}
          editable={editable}
          className={styles.row}
          transitionTypes={["forward"]}
        >
          {children}
        </ContentLink>
      );
    const at = item.image?.src ? gallery.indexOf(item.image) : -1;
    return (
      <div className={styles.row}>
        {children}
        {at >= 0 && (
          <button
            type="button"
            className={styles.cover}
            aria-label={say("Bild groß ansehen: ", "View picture: ") + item.title}
            onClick={event => openImage(at, event.currentTarget)}
          />
        )}
      </div>
    );
  };
  return (
    <SectionShell {...props} className={styles.section} style={surface(section.design)}>
      {(b.c.heading || b.c.text || filters || editable) && (
        <div className={styles.head}>
          {b.heading(styles.heading)}
          {(b.c.subheading || b.c.text) && (
            <div>
              {b.text("subheading", "p", styles.lead)}
              {b.text("text", "p", styles.words)}
            </div>
          )}
          {filters && (
            <div
              className={styles.filter}
              role="group"
              aria-label={say("Nach Art der Arbeit filtern", "Filter by kind")}
            >
              {[undefined, ...kinds].map(entry => (
                <button
                  key={entry ?? ""}
                  type="button"
                  aria-pressed={entry === kind}
                  onClick={() => {
                    setPicked(entry);
                    setActive(0);
                  }}
                >
                  {entry ?? say("Alle", "All")}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <div
        ref={list}
        className={styles.list}
        data-plain={pictures ? undefined : ""}
        style={fit.list}
        onPointerLeave={editable ? undefined : leave}
      >
        {pictures && (
          <div className={styles.track}>
            <div ref={plate} className={styles.plate} onClick={editable ? undefined : open}>
              {items.map((item, index) => (
                <div
                  key={item.id}
                  className={styles.frame}
                  data-item-id={item.id}
                  data-active={index === chosen || undefined}
                  data-empty={item.image?.src ? undefined : ""}
                  style={{ "--ratio": ratioOf(item.image).toFixed(3) } as CSSProperties}
                >
                  <MorphSource href={item.href} itemId={item.id}>
                    {b.itemImage(item, index, styles.fill, { sizes: "(max-width: 700px) 100vw, 54vw" })}
                  </MorphSource>
                </div>
              ))}
            </div>
          </div>
        )}
        <ul onKeyDown={onKeyDown}>
          {items.map((item, index) => (
            <li
              key={item.id}
              data-item-id={item.id}
              data-active={index === chosen || undefined}
              data-row=""
              {...fit.row(index)}
              onFocus={onFocus(index)}
              {...pointer(index)}
            >
              {row(
                item,
                index,
                <>
                  <div className={styles.titleBox} data-row-title="">
                    {b.itemText(item, index, "title", "h3", styles.title)}
                  </div>
                  <div className={styles.note}>
                    {b.itemText(item, index, "meta", "p", styles.meta)}
                    {b.itemText(item, index, "text", "p", styles.noteText)}
                    {item.href && item.label && b.itemText(item, index, "label", "span", styles.open)}
                  </div>
                </>,
              )}
              {b.details(item, index, styles.details)}
            </li>
          ))}
        </ul>
      </div>
      {(b.c.primaryLabel || b.c.secondaryLabel) && <div className={styles.foot}>{b.actions()}</div>}
      {!editable && lightbox}
    </SectionShell>
  );
}
